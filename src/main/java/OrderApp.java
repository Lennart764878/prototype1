import static spark.Spark.*;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.servlet.MultipartConfigElement;
import javax.servlet.http.Part;
import org.json.JSONArray;
import org.json.JSONObject;
import spark.Response;

/**
 * Server for the order list system. Serves the client files and provides REST
 * endpoints for the PDF work of Incoming (spec 3.3):
 *
 *   POST /api/orders/upload    reads the filled-in order PDFs that clients sent back
 *   POST /api/merge            merges the orders of one cycle into one list per farmer
 *   GET  /api/merge/:id/:index returns one merged farmer list as a PDF file
 *
 * Contacts, master lists and saved orders stay in Firebase, which the client
 * talks to directly. The server keeps merge results in memory only, so they
 * are lost when the server stops (the client can simply merge again).
 */
public class OrderApp {
    /** Largest single upload file and largest whole upload request. */
    private static final long MAX_FILE_BYTES = 20L * 1024 * 1024;
    private static final long MAX_REQUEST_BYTES = 100L * 1024 * 1024;
    /** How many merge results are kept; older ones are dropped first. */
    private static final int MAX_MERGES = 50;

    // Merge results by id. Spark handles requests on several threads, so every
    // access to merges (and nextMergeId) happens inside synchronized (merges).
    private static final Map<Integer, Merge> merges = new LinkedHashMap<>();
    private static int nextMergeId = 1;

    public static void main(String[] args) {
        String portValue = System.getenv("PORT");
        port(portValue == null ? 8080 : Integer.parseInt(portValue));

        staticFiles.externalLocation("client/public/");
        Path indexPath = Path.of("client/index.html");

        // The page is read on every request, so changes show without a restart.
        get("/", (req, res) -> {
            try {
                res.type("text/html; charset=utf-8");
                return Files.readString(indexPath);
            } catch (Exception e) {
                System.out.println(e);
                res.status(500);
                return "client/index.html could not be read. Start the server from the project folder.";
            }
        });

        /**
         * Upload handler: reads one or more filled-in master order list PDFs.
         *
         * Request: multipart/form-data with
         *   "files"      one or more PDF files
         *   "masterlist" JSON {"id": "<masterlistId>", "versions": {"<version>": [product, ...]}}
         *                where product = {"name", "category", "unit", "price", "farmerId", "farmerName"}
         *                (the products of each downloaded PDF version, as stored in Firebase)
         *
         * Response 200: {"orders": [order, ...], "problems": [{"fileName", "error"}, ...]}
         *   order = {"fileName", "fullName", "phone", "email",
         *            "items": [{"productName", "category", "producer", "farmerId", "unit", "price", "amount"}]}
         * A file that cannot be used ends up in "problems"; the other files are still read.
         * Errors: 400 when the request itself is wrong, 413 when it is too large.
         */
        post("/api/orders/upload", (req, res) -> {
            res.type("application/json");

            String contentType = req.contentType();
            if (contentType == null || !contentType.startsWith("multipart/form-data")) {
                return error(res, 400, "request must be multipart/form-data");
            }
            req.attribute("org.eclipse.jetty.multipartConfig", new MultipartConfigElement(
                System.getProperty("java.io.tmpdir"), MAX_FILE_BYTES, MAX_REQUEST_BYTES, 1024 * 1024));

            Collection<Part> parts;
            try {
                parts = req.raw().getParts();
            } catch (IllegalStateException e) {
                return error(res, 413, "the files are too large (at most 20 MB each, 100 MB in total)");
            }

            JSONObject masterlist = null;
            List<Part> files = new ArrayList<>();
            for (Part part : parts) {
                if (part.getName().equals("masterlist")) {
                    masterlist = parseBody(new String(part.getInputStream().readAllBytes(), StandardCharsets.UTF_8));
                } else if (part.getName().equals("files") && part.getSubmittedFileName() != null) {
                    files.add(part);
                }
            }

            if (masterlist == null || !(masterlist.opt("id") instanceof String)
                    || !(masterlist.opt("versions") instanceof JSONObject)) {
                return error(res, 400, "masterlist must be a JSON object with \"id\" and \"versions\"");
            }
            if (files.isEmpty()) {
                return error(res, 400, "no files were uploaded");
            }

            JSONArray orders = new JSONArray();
            JSONArray problems = new JSONArray();
            for (Part file : files) {
                String fileName = file.getSubmittedFileName();
                try {
                    JSONObject order = OrderPdfReader.read(file.getInputStream().readAllBytes(),
                        masterlist.getString("id"), masterlist.getJSONObject("versions"));
                    order.put("fileName", fileName);
                    orders.put(order);
                } catch (OrderPdfReader.OrderFileException e) {
                    problems.put(new JSONObject().put("fileName", fileName).put("error", e.getMessage()));
                }
            }

            res.status(200);
            return new JSONObject().put("orders", orders).put("problems", problems).toString();
        });

        /**
         * Merge handler: merges the orders of one cycle into one list per farmer.
         *
         * Request: {"month": 1-12, "year": 2026, "orders": [order, ...]}
         *   order = {"clientName", "phone", "email",
         *            "items": [{"productName", "producer", "farmerId", "unit", "amount"}]}
         *   "amount" must be a whole number of 1 or more.
         *
         * Response 201: {"id": 3, "month": 12, "year": 2026, "farmers": [
         *     {"index": 0, "farmerName": "...", "clients": 2,
         *      "fileName": "Farmer_December_2026.pdf", "url": "/api/merge/3/0"}, ...]}
         * Errors: 400 with {"error": "..."} when the body is not valid; nothing is stored then.
         */
        post("/api/merge", (req, res) -> {
            res.type("application/json");

            // Always read the body as UTF-8, so Danish letters arrive correctly
            JSONObject body = parseBody(new String(req.bodyAsBytes(), StandardCharsets.UTF_8));
            if (body == null) {
                return error(res, 400, "request body must be a JSON object");
            }

            Merge merge;
            try {
                merge = Merge.fromJson(body);
            } catch (IllegalArgumentException e) {
                return error(res, 400, e.getMessage());
            }

            synchronized (merges) {
                merge.id = nextMergeId++;
                merges.put(merge.id, merge);
                // Keep only the newest results
                while (merges.size() > MAX_MERGES) {
                    merges.remove(merges.keySet().iterator().next());
                }
            }

            res.status(201);
            return merge.toJson().toString();
        });

        /**
         * Merged file handler: returns one farmer's merged list as a PDF file.
         * Response 200: application/pdf, named "FarmerName_Month_Year.pdf".
         * Errors: 400 when :id or :index is not a number, 404 when it does not exist.
         */
        get("/api/merge/:id/:index", (req, res) -> {
            Integer id = parseInt(req.params(":id"));
            Integer index = parseInt(req.params(":index"));
            if (id == null || index == null) {
                res.type("application/json");
                return error(res, 400, "id and index must be numbers");
            }

            Merge merge;
            synchronized (merges) {
                merge = merges.get(id);
            }
            if (merge == null || index < 0 || index >= merge.farmers.size()) {
                res.type("application/json");
                return error(res, 404, "merged file not found");
            }

            Merge.FarmerList farmer = merge.farmers.get(index);
            byte[] pdf = FarmerPdf.build(farmer, merge.month, merge.year);
            String fileName = merge.fileName(farmer);

            res.status(200);
            res.type("application/pdf");
            res.header("Content-Disposition", "attachment; filename=\"" + asciiFileName(fileName)
                + "\"; filename*=UTF-8''" + URLEncoder.encode(fileName, StandardCharsets.UTF_8).replace("+", "%20"));
            return pdf;
        });

        // Unknown API paths answer with JSON like the other errors
        notFound((req, res) -> {
            if (req.pathInfo().startsWith("/api/")) {
                res.type("application/json");
                return new JSONObject().put("error", "not found").toString();
            }
            res.type("text/html");
            return "<h1>404 – page not found</h1><p><a href=\"/\">Go to the app</a></p>";
        });

        // Anything unexpected: log it and answer with a JSON error instead of an HTML page
        exception(Exception.class, (e, req, res) -> {
            e.printStackTrace();
            res.status(500);
            res.type("application/json");
            res.body(new JSONObject().put("error", "something went wrong on the server").toString());
        });
    }

    /** Sets the status and returns an error body of the form {"error": "<message>"}. */
    static String error(Response res, int status, String message) {
        res.status(status);
        return new JSONObject().put("error", message).toString();
    }

    /** Parses a request body as a JSON object, or returns null if it is not one. */
    static JSONObject parseBody(String body) {
        try {
            return new JSONObject(body);
        } catch (Exception e) {
            return null;
        }
    }

    /** Parses a path parameter as a number, or returns null if it is not one. */
    private static Integer parseInt(String param) {
        try {
            return Integer.parseInt(param);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** File name for old browsers that do not read filename*: non-ASCII letters become "_". */
    private static String asciiFileName(String name) {
        return name.replaceAll("[^\\x20-\\x7E]", "_").replace("\"", "");
    }
}
