import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;

/**
 * The merged farmer PDF (spec 3.3, "Farmer pdf"): the farmer's name and the cycle
 * at the top, then per client every product they ordered from this farmer.
 */
class FarmerPdf {
    private static final float W = PDRectangle.A4.getWidth();
    private static final float H = PDRectangle.A4.getHeight();
    private static final float MARGIN = 40;
    private static final float ROW_H = 22;
    private static final float TEXT = 11;
    private static final float AMOUNT_W = 140;

    private static final Color BLACK = Color.BLACK;
    private static final Color GRAY = new Color(115, 115, 115);
    private static final Color LIGHT = new Color(217, 217, 217);
    private static final Color GREEN = new Color(0x2c, 0x69, 0x4d);
    private static final Color WHITE = Color.WHITE;

    private final PDDocument doc = new PDDocument();
    private final PDFont font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
    private final PDFont bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
    private PDPageContentStream cs;
    private float y;

    static byte[] build(Merge.FarmerList farmer, int month, int year) throws IOException {
        return new FarmerPdf().write(farmer, month, year);
    }

    private byte[] write(Merge.FarmerList farmer, int month, int year) throws IOException {
        try (doc) {
            doc.getDocumentInformation().setTitle(farmer.farmerName + " – " + Merge.monthName(month) + " " + year);
            newPage();

            // Farmer name (top left) and the cycle (top right)
            text(fit(bold, farmer.farmerName, 22, W - 2 * MARGIN - 180), MARGIN, y - 22, bold, 22, BLACK);
            String cycle = safe(bold, Merge.monthName(month) + " " + year);
            text(cycle, W - MARGIN - width(bold, cycle, 18), y - 20, bold, 18, GREEN);
            y -= 40;
            int n = farmer.clients.size();
            text(n + " client" + (n == 1 ? "" : "s") + " ordered from you in this cycle.", MARGIN, y - 12, font, 11, GRAY);
            y -= 30;

            for (Merge.ClientOrder client : farmer.clients) {
                ensure(ROW_H * 3);
                // Client header bar
                rect(MARGIN, y - 24, W - 2 * MARGIN, 24, GREEN);
                text(fit(bold, client.name, 12, 260), MARGIN + 8, y - 17, bold, 12, WHITE);
                String contact = String.join("   ", java.util.stream.Stream.of(client.phone, client.email)
                    .filter(s -> !s.isEmpty()).toList());
                if (!contact.isEmpty()) {
                    String t = fit(font, contact, 10, W - 2 * MARGIN - 290);
                    text(t, W - MARGIN - 8 - width(font, t, 10), y - 16, font, 10, WHITE);
                }
                y -= 24;

                for (int i = 0; i < client.items.size(); i++) {
                    Merge.Item item = client.items.get(i);
                    ensure(ROW_H);
                    if (i > 0) line(y, 0.5f, LIGHT);
                    text(fit(font, item.productName(), TEXT, W - 2 * MARGIN - AMOUNT_W - 20), MARGIN + 8, y - 15, font, TEXT, BLACK);
                    String unit = item.unit().replaceFirst("(?i)^p/", "");   // "p/kg" -> "kg"
                    String amount = safe(bold, item.amount() + (unit.isEmpty() ? "" : " " + unit));
                    text(amount, W - MARGIN - 8 - width(bold, amount, TEXT), y - 15, bold, TEXT, BLACK);
                    y -= ROW_H;
                }
                line(y, 1.5f, BLACK);
                y -= 18;
            }
            cs.close();

            // Page numbers
            int pages = doc.getNumberOfPages();
            for (int i = 0; i < pages; i++) {
                try (PDPageContentStream footer = new PDPageContentStream(doc, doc.getPage(i),
                        PDPageContentStream.AppendMode.APPEND, true)) {
                    String t = "Page " + (i + 1) + " of " + pages;
                    footer.beginText();
                    footer.setFont(font, 9);
                    footer.setNonStrokingColor(GRAY);
                    footer.newLineAtOffset(W - MARGIN - width(font, t, 9), MARGIN / 2);
                    footer.showText(t);
                    footer.endText();
                }
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            doc.save(out);
            return out.toByteArray();
        }
    }

    // ---------- Drawing helpers ----------

    private void newPage() throws IOException {
        if (cs != null) cs.close();
        PDPage page = new PDPage(PDRectangle.A4);
        doc.addPage(page);
        cs = new PDPageContentStream(doc, page);
        y = H - MARGIN;
    }

    /** Starts a new page when less than `space` is left above the bottom margin. */
    private void ensure(float space) throws IOException {
        if (y - space < MARGIN + 20) newPage();
    }

    private void text(String s, float x, float baseline, PDFont f, float size, Color color) throws IOException {
        cs.beginText();
        cs.setFont(f, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(x, baseline);
        cs.showText(safe(f, s));
        cs.endText();
    }

    private void rect(float x, float yy, float w, float h, Color color) throws IOException {
        cs.setNonStrokingColor(color);
        cs.addRect(x, yy, w, h);
        cs.fill();
    }

    private void line(float yy, float thickness, Color color) throws IOException {
        cs.setStrokingColor(color);
        cs.setLineWidth(thickness);
        cs.moveTo(MARGIN, yy);
        cs.lineTo(W - MARGIN, yy);
        cs.stroke();
    }

    private static float width(PDFont f, String s, float size) throws IOException {
        return f.getStringWidth(safe(f, s)) / 1000 * size;
    }

    /** Shortens text with "…" so it fits in the given width. */
    private static String fit(PDFont f, String s, float size, float maxWidth) throws IOException {
        s = safe(f, s);
        if (width(f, s, size) <= maxWidth) return s;
        while (!s.isEmpty() && width(f, s + "...", size) > maxWidth) s = s.substring(0, s.length() - 1);
        return s + "...";
    }

    /** The standard PDF fonts cannot draw every character (they do Danish letters); others become "?". */
    private static String safe(PDFont f, String s) {
        StringBuilder out = new StringBuilder();
        s.codePoints().forEach(cp -> {
            String c = new String(Character.toChars(cp));
            try {
                f.encode(c);
                out.append(c);
            } catch (IOException | IllegalArgumentException e) {
                out.append('?');
            }
        });
        return out.toString();
    }
}
