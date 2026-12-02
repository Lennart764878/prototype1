import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.interactive.form.PDAcroForm;
import org.apache.pdfbox.pdmodel.interactive.form.PDField;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Reads one filled-in master order list PDF (made by the client's js/pdf.js).
 *
 * The PDF has the form fields "fullName", "phone", "email", "amount_1", "amount_2", ...
 * and a hidden field "template" = "<masterlistId>|<version>". The version says which
 * products the PDF lists, in order: amount_1 belongs to product 1, and so on.
 */
class OrderPdfReader {

    /** A file that cannot be used; the message is shown to the user after the file name. */
    static class OrderFileException extends Exception {
        OrderFileException(String message) { super(message); }
    }

    private static final Pattern AMOUNT_FIELD = Pattern.compile("amount_(\\d+)");
    private static final Pattern KEYWORDS = Pattern.compile("masterlist:(\\S+\\|\\S+)");

    /**
     * @param pdfBytes     the uploaded file
     * @param masterlistId the master list (cycle) the upload is for
     * @param versions     {"<version>": [product, ...]} for that master list
     * @return {"fullName", "phone", "email", "items": [...]} with only the products that have an amount
     */
    static JSONObject read(byte[] pdfBytes, String masterlistId, JSONObject versions) throws OrderFileException {
        try (PDDocument doc = Loader.loadPDF(pdfBytes)) {
            PDAcroForm form = doc.getDocumentCatalog().getAcroForm();
            if (form == null) {
                throw new OrderFileException("this is not an order list made by this system.");
            }

            // Which master list and which version of it (field first, then the PDF keywords)
            String template = value(form, "template");
            if (template.isEmpty()) {
                String keywords = doc.getDocumentInformation().getKeywords();
                Matcher m = KEYWORDS.matcher(keywords == null ? "" : keywords);
                if (m.find()) template = m.group(1);
            }
            String[] parts = template.split("\\|", 2);
            if (parts.length < 2 || parts[0].isEmpty()) {
                throw new OrderFileException("this is not an order list made by this system.");
            }
            if (!parts[0].equals(masterlistId)) {
                throw new OrderFileException("this order list belongs to another cycle.");
            }
            JSONArray products = versions.optJSONArray(parts[1]);
            if (products == null) {
                throw new OrderFileException("the products in this file are unknown. Was the master list deleted or changed?");
            }

            String fullName = value(form, "fullName");
            if (fullName.isEmpty()) {
                throw new OrderFileException("the client did not fill in a name.");
            }

            // Amounts: whole numbers only; empty or 0 means "not ordered"
            JSONArray items = new JSONArray();
            List<String> notWholeNumbers = new ArrayList<>();
            for (PDField field : form.getFieldTree()) {
                Matcher m = AMOUNT_FIELD.matcher(field.getFullyQualifiedName());
                if (!m.matches()) continue;
                int index = Integer.parseInt(m.group(1)) - 1;
                JSONObject product = products.optJSONObject(index);
                if (product == null) continue;

                String raw = field.getValueAsString().trim().replaceAll("\\s", "");
                if (raw.isEmpty()) continue;
                if (!raw.matches("\\d{1,9}")) {
                    notWholeNumbers.add(product.optString("name") + " (\"" + raw + "\")");
                    continue;
                }
                long amount = Long.parseLong(raw);
                if (amount == 0) continue;

                items.put(new JSONObject()
                    .put("productName", product.optString("name"))
                    .put("category", product.optString("category"))
                    .put("producer", product.optString("farmerName"))
                    .put("farmerId", product.optString("farmerId"))
                    .put("unit", product.optString("unit"))
                    .put("price", product.opt("price") == null ? "" : product.opt("price"))
                    .put("amount", amount));
            }
            if (!notWholeNumbers.isEmpty()) {
                throw new OrderFileException("these amounts are not whole numbers: " + String.join(", ", notWholeNumbers) + ".");
            }
            if (items.isEmpty()) {
                throw new OrderFileException("no amounts were filled in.");
            }

            return new JSONObject()
                .put("fullName", fullName)
                .put("phone", value(form, "phone"))
                .put("email", value(form, "email"))
                .put("items", items);
        } catch (IOException e) {
            throw new OrderFileException("this file could not be read as a PDF.");
        }
    }

    /** The text in a form field, trimmed; "" when the field does not exist. */
    private static String value(PDAcroForm form, String name) {
        PDField field = form.getField(name);
        return field == null ? "" : field.getValueAsString().trim();
    }
}
