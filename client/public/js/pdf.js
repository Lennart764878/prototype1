// The master order list PDF (spec 3.1 "Interactive PDF file"): same columns as the
// viewer plus a fifth "Amount" text box per product, and Full name / Phone / E-mail
// text boxes at the top for the client. A hidden "template" field holds
// "<masterlistId>|<version>" so the server can tell which master list – and which
// products – a filled-in file belongs to when it is uploaded on Incoming (3.3).
//
// Reading the filled-in files and building the farmer PDFs is done by the Java
// server (src/main/java/OrderPdfReader.java and FarmerPdf.java).
import { PDFDocument, PDFName, PDFHexString, StandardFonts, rgb } from "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.esm.min.js";
import { monthYear, monthName, formatPriceUnit } from "./ui.js";

const A4 = [595.28, 841.89];
const MARGIN = 40;
const BLACK = rgb(0, 0, 0);
const GRAY = rgb(0.45, 0.45, 0.45);
const LIGHT = rgb(0.85, 0.85, 0.85);
const GREEN = rgb(0x2c / 255, 0x69 / 255, 0x4d / 255);
const WHITE = rgb(1, 1, 1);

const COLS = [
  { key: "category", label: "Category", width: 85 },
  { key: "name", label: "Product", width: 150 },
  { key: "price", label: "Price", width: 100, align: "right" },
  { key: "farmerName", label: "Farmer", width: 110 },
  { key: "amount", label: "Amount", width: 70 }
];
const ROW_H = 22;
const FONT_SIZE = 10;

// Shorten text with "…" so it fits in a column.
function fit(font, text, size, width) {
  text = String(text ?? "");
  if (font.widthOfTextAtSize(text, size) <= width) return text;
  while (text.length && font.widthOfTextAtSize(text + "…", size) > width) text = text.slice(0, -1);
  return text + "…";
}

// Helvetica (WinAnsi) can draw Danish letters, but not every Unicode character.
const safe = (s) => String(s ?? "").replace(/[^\x20-\x7E\xA0-\xFF€–—‘’“”…]/g, "?");

function pageNumbers(pdf, font) {
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const t = `Page ${i + 1} of ${pages.length}`;
    p.drawText(t, { x: A4[0] - MARGIN - font.widthOfTextAtSize(t, 9), y: MARGIN / 2, size: 9, font, color: GRAY });
  });
}

// Amount boxes accept only whole numbers (spec 3.1). The form scripts run in Adobe
// Reader, Chrome/Edge and most PDF readers while the client types; Incoming 3.3
// checks the amounts again when the file is uploaded.
// The scripts are stored as hex strings: in a PDF literal string "(...)" a backslash
// is an escape character, so a "\d" in a pattern would reach the reader as plain "d".
function numbersOnly(pdf, field) {
  const js = (code) => pdf.context.obj({ Type: "Action", S: "JavaScript", JS: PDFHexString.fromText(code) });
  field.acroField.dict.set(PDFName.of("AA"), pdf.context.obj({
    // While typing: only the digits 0-9 can be entered (no comma, point or minus)
    K: js('if (!event.willCommit && !/^[0-9]*$/.test(event.change)) event.rc = false;'),
    // When leaving the box: the whole value must be a whole number
    V: js('var v = String(event.value); if (v !== "" && !/^[0-9]+$/.test(v)) { app.alert("Please type a whole number, e.g. 1, 2 or 3."); event.rc = false; }')
  }));
}

// ---------------------------------------------------------------------------
// 1. Master order list
// ---------------------------------------------------------------------------
export async function buildMasterlistPdf({ id, version, month, year, items }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Master order list ${monthYear(month, year)}`);
  pdf.setKeywords([`masterlist:${id}|${version}`]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const form = pdf.getForm();

  let page = pdf.addPage(A4);
  const [W, H] = A4;
  let y = H - MARGIN;

  // Hidden, read-only field that identifies the master list and version
  const template = form.createTextField("template");
  template.setText(`${id}|${version}`);
  template.addToPage(page, { x: 0, y: 0, width: 1, height: 1, borderWidth: 0, font });
  template.enableReadOnly();

  // ---- Top left: client details to fill in ----
  const labels = [["Full Name:", "fullName"], ["Phone Number:", "phone"], ["E-mail address:", "email"]];
  const labelW = 95;
  const fieldW = 210;
  for (const [label, name] of labels) {
    page.drawText(label, { x: MARGIN, y: y - 14, size: 11, font: bold, color: BLACK });
    const field = form.createTextField(name);
    field.addToPage(page, {
      x: MARGIN + labelW, y: y - 19, width: fieldW, height: 20,
      borderColor: GRAY, borderWidth: 1, backgroundColor: WHITE, font
    });
    field.setFontSize(11);
    y -= 28;
  }

  // ---- Top right: the cycle (month and year) ----
  const cycle = safe(monthYear(month, year));
  const cycleSize = 20;
  page.drawText(cycle, {
    x: W - MARGIN - bold.widthOfTextAtSize(cycle, cycleSize), y: H - MARGIN - 20, size: cycleSize, font: bold, color: GREEN
  });
  // No master list number on the PDF (spec 3.1), only month and year
  const sub = "Master order list";
  page.drawText(sub, { x: W - MARGIN - font.widthOfTextAtSize(sub, 11), y: H - MARGIN - 40, size: 11, font, color: GRAY });

  y -= 16;

  // ---- Table ----
  const drawHeader = () => {
    let x = MARGIN;
    page.drawRectangle({ x: MARGIN, y: y - ROW_H, width: W - 2 * MARGIN, height: ROW_H, color: GREEN });
    for (const c of COLS) {
      const tx = c.align === "right" ? x + c.width - 6 - bold.widthOfTextAtSize(c.label, FONT_SIZE) : x + 6;
      page.drawText(c.label, { x: tx, y: y - 15, size: FONT_SIZE, font: bold, color: WHITE });
      x += c.width;
    }
    y -= ROW_H;
  };
  drawHeader();

  let lastCat = null;
  items.forEach((item, i) => {
    if (y - ROW_H < MARGIN + 20) {
      page = pdf.addPage(A4);
      y = H - MARGIN;
      drawHeader();
      lastCat = null; // repeat category name at the top of a new page
    }
    const newGroup = item.category !== lastCat;
    // Thick black line between categories
    if (newGroup && i > 0 && lastCat !== null) {
      page.drawLine({ start: { x: MARGIN, y }, end: { x: W - MARGIN, y }, thickness: 2.5, color: BLACK });
    } else if (i > 0) {
      page.drawLine({ start: { x: MARGIN, y }, end: { x: W - MARGIN, y }, thickness: 0.5, color: LIGHT });
    }

    let x = MARGIN;
    for (const c of COLS) {
      if (c.key === "amount") {
        const field = form.createTextField(`amount_${i + 1}`);
        field.addToPage(page, {
          x: x + 4, y: y - ROW_H + 3, width: c.width - 8, height: ROW_H - 6,
          borderColor: GRAY, borderWidth: 1, backgroundColor: WHITE, font
        });
        field.setFontSize(FONT_SIZE);
        field.setMaxLength(6);
        numbersOnly(pdf, field);
      } else {
        let text = c.key === "price" ? formatPriceUnit(item.price, item.unit) : item[c.key];
        if (c.key === "category" && !newGroup) text = "";
        const f = c.key === "category" ? bold : font;
        text = fit(f, safe(text), FONT_SIZE, c.width - 12);
        const tx = c.align === "right" ? x + c.width - 6 - f.widthOfTextAtSize(text, FONT_SIZE) : x + 6;
        page.drawText(text, { x: tx, y: y - 15, size: FONT_SIZE, font: f, color: BLACK });
      }
      x += c.width;
    }
    lastCat = item.category;
    y -= ROW_H;
  });

  pageNumbers(pdf, font);
  return pdf.save();
}

export async function downloadMasterlistPdf(masterlist) {
  const bytes = await buildMasterlistPdf(masterlist);
  const name = `Masterlist_${monthName(masterlist.month)}_${masterlist.year}.pdf`;
  downloadBytes(bytes, name);
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------
function downloadBytes(bytes, fileName) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Opens the "Save as" window so the user picks where the file goes (Chrome / Edge).
// Other browsers fall back to a normal download. Returns false when the user cancels.
export async function savePdfAs(makeBytes, fileName) {
  if (typeof window.showSaveFilePicker === "function") {
    let handle = null;
    try {
      handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: "PDF file", accept: { "application/pdf": [".pdf"] } }]
      });
    } catch (err) {
      if (err && err.name === "AbortError") return false;   // user pressed Cancel
    }
    if (handle) {
      const bytes = await makeBytes();
      const writable = await handle.createWritable();
      await writable.write(bytes);
      await writable.close();
      return true;
    }
  }
  downloadBytes(await makeBytes(), fileName);
  return true;
}
