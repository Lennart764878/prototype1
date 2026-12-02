// Incoming 3.3 – upload the interactive PDFs that clients filled in, then split
// the orders per farmer and download one PDF for each farmer.
//
// The Java server does the PDF work (js/api.js): it reads the uploaded files
// (POST /api/orders/upload) and merges the orders into one PDF per farmer
// (POST /api/merge, GET /api/merge/:id/:index).
//
// Every uploaded PDF is saved as an order in Firebase (so it also shows in All
// orders 3.2, Client history 3.22 and Cycle overview 3.23). Uploading a new file
// for the same client replaces that client's order for this cycle.
import {
  getMasterlist, listClients, addClient, listOrdersForMasterlist, addOrder, updateOrder, deleteOrder
} from "../data.js";
import { h, iconButton, button, confirmButton, dropdown, notice, toast, monthName } from "../ui.js";
import { savePdfAs } from "../pdf.js";
import { uploadOrderFiles, mergeOrders, fetchMergedFile } from "../api.js";

const norm = (s) => String(s || "").trim().toLowerCase();

export default async function incoming({ id }, { navigate }) {
  const [ml, clients, ordersInit] = await Promise.all([getMasterlist(id), listClients(), listOrdersForMasterlist(id)]);
  const base = { title: "Incoming", section: "orders", parent: "#/orderlists" };
  if (!ml) return { ...base, body: notice("This master list no longer exists.") };

  let orders = ordersInit.sort((a, b) => (a.clientName || "").localeCompare(b.clientName || "", "da"));

  // ---------- Header: month, year, history ----------
  const headerExtra = h("div", { class: "info-box" },
    h("span", {}, monthName(ml.month)),
    h("span", {}, String(ml.year)),
    iconButton("history", "Cycle overview", () => navigate("#/history"), { size: 30 }));   // -> 3.12

  // ---------- Upload ----------
  const fileInput = h("input", { type: "file", accept: "application/pdf,.pdf", multiple: true, hidden: true });
  const uploadBtn = button("Upload files", () => fileInput.click(), { iconName: "upload" });
  const problemsBox = h("div", { class: "problems", role: "alert", hidden: true });

  fileInput.addEventListener("change", async () => {
    const files = [...fileInput.files];
    fileInput.value = "";
    if (!files.length) return;
    uploadBtn.disabled = true;
    uploadBtn.querySelector("span:last-child").textContent = "Reading files…";
    const problems = [];
    let added = 0;
    let replaced = 0;
    try {
      // The server reads all files; files it cannot use come back as "problems"
      const result = await uploadOrderFiles(files, { id, versions: ml.pdfVersions || {} });
      for (const p of result.problems) problems.push(`${p.fileName}: ${p.error}`);
      for (const order of result.orders) {
        try {
          if (await saveOrder(order) === "added") added++;
          else replaced++;
        } catch (err) {
          console.error(err);
          problems.push(`${order.fileName}: could not be saved in the database.`);
        }
      }
    } catch (err) {
      console.error(err);
      problems.push(err.message);
    }
    uploadBtn.disabled = false;
    uploadBtn.querySelector("span:last-child").textContent = "Upload files";
    problemsBox.replaceChildren(h("strong", {}, "Some files were not uploaded:"), h("ul", {}, problems.map((p) => h("li", {}, p))));
    problemsBox.hidden = !problems.length;
    renderUploaded();
    clearSplit();
    const parts = [];
    if (added) parts.push(`${added} order${added === 1 ? "" : "s"} uploaded`);
    if (replaced) parts.push(`${replaced} replaced`);
    if (parts.length) toast(parts.join(", "));
  });

  // Saves one order the server read from a file: { fileName, fullName, phone, email, items }
  async function saveOrder(pdf) {
    // Link the order to a contact only when both name and e-mail match.
    // Otherwise the user picks the right contact (or adds one) in the list below.
    const client = fullMatch(pdf.fullName, pdf.email);
    const data = {
      clientId: client ? client.id : "",
      clientName: client ? client.fullName : pdf.fullName,
      pdfName: pdf.fullName,
      phone: pdf.phone, email: pdf.email,
      contactConfirmed: false,
      month: ml.month, year: ml.year, masterlistId: id,
      items: pdf.items, fileName: pdf.fileName
    };

    const existing = orders.find((o) =>
      (data.clientId && o.clientId === data.clientId) ||
      norm(o.pdfName || o.clientName) === norm(data.pdfName) ||
      norm(o.clientName) === norm(data.clientName));
    if (existing) {
      // Keep a contact the user already picked for this client
      if (!data.clientId && existing.contactConfirmed) {
        Object.assign(data, { clientId: existing.clientId, clientName: existing.clientName, contactConfirmed: true });
      }
      await updateOrder(existing.id, data);
      Object.assign(existing, data);
      return "replaced";
    }
    const newId = await addOrder({ ...data, notes: "" });
    orders.push({ id: newId, ...data, notes: "" });
    orders.sort((a, b) => (a.clientName || "").localeCompare(b.clientName || "", "da"));
    return "added";
  }

  // ---------- Left column: uploaded orders ----------
  const counter = h("span", { class: "counter", "aria-live": "polite" });
  const uploadedList = h("div", { class: "simple-list" });

  // ---------- Matching uploaded orders to contacts ----------
  function fullMatch(name, email) {
    return clients.find((c) => norm(c.fullName) === norm(name) && norm(c.email) === norm(email)) || null;
  }
  // "ok": linked to a contact whose name and e-mail match (or the user picked it)
  function matchStatus(o) {
    const c = o.clientId && clients.find((x) => x.id === o.clientId);
    if (!c) return "none";
    if (o.contactConfirmed) return "ok";
    return norm(c.fullName) === norm(o.pdfName || o.clientName) && norm(c.email) === norm(o.email) ? "ok" : "none";
  }
  async function linkContact(o, client) {
    const data = { clientId: client.id, clientName: client.fullName, contactConfirmed: true };
    await updateOrder(o.id, data);
    Object.assign(o, data);
    renderUploaded();
    toast(`Order linked to ${client.fullName}`);
  }
  function contactControl(o) {
    if (matchStatus(o) === "ok") {
      return h("span", { class: "match ok", title: "Name and e-mail match a contact" }, "✓ Contact");
    }
    const pdfName = o.pdfName || o.clientName;
    // Contacts with the same name or e-mail are shown first
    const options = () => {
      const similar = (c) => norm(c.fullName) === norm(pdfName) || (o.email && norm(c.email) === norm(o.email));
      return [...clients.filter(similar), ...clients.filter((c) => !similar(c))]
        .map((c) => ({ value: c.id, label: c.email ? `${c.fullName} (${c.email})` : c.fullName }));
    };
    const picker = dropdown({
      placeholder: "⚠ No matching contact – choose",
      getOptions: options,
      onSelect: async (value) => {
        const c = clients.find((x) => x.id === value);
        if (!c) return;
        try { await linkContact(o, c); } catch (err) { console.error(err); toast("Could not link the contact"); }
      }
    });
    picker.classList.add("match-picker");
    const addBtn = button("Add contact", async () => {
      addBtn.disabled = true;
      try {
        const client = { fullName: pdfName, phone: o.phone || "", email: o.email || "" };
        const newId = await addClient(client);
        clients.push({ id: newId, ...client });
        await linkContact(o, { id: newId, ...client });
      } catch (err) {
        console.error(err);
        toast("Could not add the contact");
        addBtn.disabled = false;
      }
    }, { iconName: "plus" });
    return h("div", { class: "match none" }, picker, addBtn);
  }

  function renderUploaded() {
    counter.textContent = `Total: ${orders.length}`;
    uploadedList.replaceChildren(...(orders.length ? orders.map((o) => {
      const pdfName = o.pdfName || o.clientName;
      const linkedOther = o.clientId && norm(o.clientName) !== norm(pdfName);
      const entry = h("div", { class: "simple-entry upload-entry" },
        h("div", { class: "grow" },
          h("div", { class: "entry-name" }, pdfName || "(no name)"),
          linkedOther ? h("div", { class: "entry-meta" }, `→ ${o.clientName}`) : null,
          o.email ? h("div", { class: "entry-meta" }, o.email) : null),
        contactControl(o),
        confirmButton("Remove", "Sure?", async () => {
          await deleteOrder(o.id);
          orders = orders.filter((x) => x !== o);
          renderUploaded();
          clearSplit();
          toast(`Order from ${o.clientName} removed`);
        }, { iconName: "trash", extraClass: "danger" }));
      return entry;
    }) : [h("p", { class: "hint" }, "No orders uploaded yet. Press “Upload files”.")]));
  }
  renderUploaded();

  const leftColumn = h("div", { class: "column" },
    h("div", { class: "column-head" }, h("h2", { class: "column-title" }, "Uploaded orders"), counter),
    uploadedList);

  // ---------- Split ----------
  const farmerList = h("div", { class: "simple-list" });
  const clearSplit = () => {
    farmerList.replaceChildren(h("p", { class: "hint" }, "Press the arrow to create the farmer specific lists."));
  };
  clearSplit();

  // The server merges the cycle's orders into one list (and PDF) per farmer
  let merging = false;
  const splitBtn = iconButton("arrowRight", "Create farmer specific lists", async () => {
    if (!orders.length) return toast("Upload the clients' order lists first");
    if (merging) return;
    merging = true;
    farmerList.replaceChildren(h("p", { class: "hint" }, "Creating the farmer lists…"));
    try {
      const merged = await mergeOrders({
        month: ml.month,
        year: ml.year,
        orders: orders.map((o) => ({
          clientName: o.clientName || o.pdfName || "",
          phone: o.phone || "",
          email: o.email || "",
          items: (o.items || []).map((it) => ({
            productName: it.productName, producer: it.producer || "", farmerId: it.farmerId || "",
            unit: it.unit || "", amount: it.amount
          }))
        }))
      });
      farmerList.replaceChildren(...merged.farmers.map((f) =>
        h("div", { class: "simple-entry" },
          h("span", { class: "grow" }, f.farmerName,
            h("span", { class: "entry-meta" }, ` · ${f.clients} client${f.clients === 1 ? "" : "s"}`)),
          iconButton("download", `Download ${f.fileName}`, async () => {
            try {
              await savePdfAs(() => fetchMergedFile(f.url), f.fileName);
            } catch (err) {
              console.error(err);
              toast(err.message || "Could not save the PDF");
            }
          }, { round: true, size: 26 }))));
      toast(`${merged.farmers.length} farmer list${merged.farmers.length === 1 ? "" : "s"} created`);
    } catch (err) {
      console.error(err);
      clearSplit();
      toast(err.message);
    } finally {
      merging = false;
    }
  }, { round: true, size: 34, extraClass: "merge-btn" });

  const middle = h("div", { class: "merge-column" }, splitBtn,
    h("span", { class: "merge-label", "aria-hidden": "true" }, "create farmer specific lists"));

  const rightColumn = h("div", { class: "column" },
    h("h2", { class: "column-title" }, "Farmer lists"), farmerList);

  return {
    ...base,
    headerExtra,
    body: h("div", { class: "list-page wide" },
      h("div", { class: "upload-row" }, uploadBtn, fileInput),
      problemsBox,
      h("div", { class: "ml-grid" }, leftColumn, middle, rightColumn))
  };
}
