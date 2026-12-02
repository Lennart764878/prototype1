import java.text.Collator;
import java.time.Month;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The orders of one cycle, merged into one list per farmer (Incoming 3.3,
 * "create farmer specific lists"). Built from the body of POST /api/merge.
 */
class Merge {
    int id;
    final int month;
    final int year;
    final List<FarmerList> farmers;

    /** Everything one farmer has to prepare: per client, the products they ordered. */
    static class FarmerList {
        final String farmerName;
        final List<ClientOrder> clients = new ArrayList<>();
        FarmerList(String farmerName) { this.farmerName = farmerName; }
    }

    static class ClientOrder {
        final String name, phone, email;
        final List<Item> items = new ArrayList<>();
        ClientOrder(String name, String phone, String email) {
            this.name = name; this.phone = phone; this.email = email;
        }
    }

    record Item(String productName, String unit, long amount) {}

    private Merge(int month, int year, List<FarmerList> farmers) {
        this.month = month;
        this.year = year;
        this.farmers = farmers;
    }

    /**
     * Checks the request body and merges the orders per farmer.
     * Throws IllegalArgumentException with a message for the client when the body is not valid.
     */
    static Merge fromJson(JSONObject body) {
        Object month = body.opt("month");
        Object year = body.opt("year");
        if (!(month instanceof Integer) || (Integer) month < 1 || (Integer) month > 12) {
            throw new IllegalArgumentException("month must be a whole number from 1 to 12");
        }
        if (!(year instanceof Integer)) {
            throw new IllegalArgumentException("year must be a whole number");
        }
        if (!(body.opt("orders") instanceof JSONArray orders) || orders.isEmpty()) {
            throw new IllegalArgumentException("orders must be a list with at least one order");
        }

        // Farmers are told apart by farmerId, or by name when an item has no id
        Map<String, FarmerList> byFarmer = new LinkedHashMap<>();
        for (int i = 0; i < orders.length(); i++) {
            if (!(orders.opt(i) instanceof JSONObject order)) {
                throw new IllegalArgumentException("order " + (i + 1) + " must be a JSON object");
            }
            String clientName = text(order, "clientName");
            if (clientName.isEmpty()) {
                throw new IllegalArgumentException("order " + (i + 1) + " has no clientName");
            }
            if (!(order.opt("items") instanceof JSONArray items)) {
                throw new IllegalArgumentException("order " + (i + 1) + " must have an items list");
            }

            // One ClientOrder per farmer this client ordered from
            Map<String, ClientOrder> clientPerFarmer = new LinkedHashMap<>();
            for (int j = 0; j < items.length(); j++) {
                if (!(items.opt(j) instanceof JSONObject item)) {
                    throw new IllegalArgumentException("item " + (j + 1) + " of " + clientName + " must be a JSON object");
                }
                String productName = text(item, "productName");
                String producer = text(item, "producer");
                long amount = wholeNumber(item.opt("amount"));
                if (productName.isEmpty()) {
                    throw new IllegalArgumentException("item " + (j + 1) + " of " + clientName + " has no productName");
                }
                if (amount < 1) {
                    throw new IllegalArgumentException("the amount of " + productName + " for " + clientName
                        + " must be a whole number of 1 or more");
                }

                String farmerId = text(item, "farmerId");
                String key = !farmerId.isEmpty() ? "id:" + farmerId : "name:" + producer.toLowerCase(Locale.ROOT);
                FarmerList farmer = byFarmer.computeIfAbsent(key,
                    k -> new FarmerList(producer.isEmpty() ? "Unknown farmer" : producer));
                ClientOrder client = clientPerFarmer.computeIfAbsent(key, k -> {
                    ClientOrder c = new ClientOrder(clientName, text(order, "phone"), text(order, "email"));
                    farmer.clients.add(c);
                    return c;
                });
                client.items.add(new Item(productName, text(item, "unit"), amount));
            }
        }

        // Farmers and clients in alphabetical (Danish) order
        Collator danish = Collator.getInstance(Locale.forLanguageTag("da-DK"));
        List<FarmerList> farmers = new ArrayList<>(byFarmer.values());
        farmers.sort((a, b) -> danish.compare(a.farmerName, b.farmerName));
        for (FarmerList f : farmers) {
            f.clients.sort((a, b) -> danish.compare(a.name, b.name));
        }
        return new Merge((Integer) month, (Integer) year, farmers);
    }

    /** The answer to POST /api/merge. */
    JSONObject toJson() {
        JSONArray list = new JSONArray();
        for (int i = 0; i < farmers.size(); i++) {
            FarmerList f = farmers.get(i);
            list.put(new JSONObject()
                .put("index", i)
                .put("farmerName", f.farmerName)
                .put("clients", f.clients.size())
                .put("fileName", fileName(f))
                .put("url", "/api/merge/" + id + "/" + i));
        }
        return new JSONObject().put("id", id).put("month", month).put("year", year).put("farmers", list);
    }

    /** "FarmerName_Cyclemonth_CycleYear.pdf" (spec 3.3), without characters Windows forbids in file names. */
    String fileName(FarmerList farmer) {
        String name = farmer.farmerName.replaceAll("[\\\\/:*?\"<>|]", "").trim();
        if (name.isEmpty()) name = "Farmer";
        return name + "_" + monthName(month) + "_" + year + ".pdf";
    }

    static String monthName(int month) {
        return Month.of(month).getDisplayName(TextStyle.FULL, Locale.ENGLISH);
    }

    /** A text field of a JSON object, trimmed; "" when it is missing or not text. */
    private static String text(JSONObject o, String key) {
        Object v = o.opt(key);
        return v instanceof String s ? s.trim() : "";
    }

    /** A whole number given as a number or as text such as "2"; -1 when it is not one. */
    private static long wholeNumber(Object v) {
        if (v instanceof Integer || v instanceof Long) return ((Number) v).longValue();
        if (v instanceof Number n) {
            double d = n.doubleValue();
            return d == Math.floor(d) && !Double.isInfinite(d) ? (long) d : -1;
        }
        if (v instanceof String s && s.trim().matches("\\d{1,9}")) return Long.parseLong(s.trim());
        return -1;
    }
}
