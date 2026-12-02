// Outgoing 3.1 – one cycle's master list: farmer lists on the left, merged master list on the right.
import {
  getMasterlist, updateMasterlist,
  listFarmers, listCategories, addCategory, deleteCategory,
  listUnits, addUnit, deleteUnit
} from "../data.js";
import {
  h, iconButton, button, dropdown, notice, toast,
  MONTHS, FIXED_UNITS, formatPrice, formatPriceUnit, parsePrice, timestampMillis
} from "../ui.js";
import { downloadMasterlistPdf } from "../pdf.js";

const UNCATEGORISED = "Uncategorised";

export default async function masterlistOverview({ id }, { navigate }) {
  const [ml, farmers, categoriesInit, unitsInit] =
    await Promise.all([getMasterlist(id), listFarmers(), listCategories(), listUnits()]);
  const base = { section: "orders", parent: "#/orderlists" };
  if (!ml) return { ...base, title: "Outgoing list", body: notice("This master list no longer exists.") };

  // ---------- State ----------
  let categories = categoriesInit;                       // [{ id, name }]
  let units = unitsInit;                                 // extra units [{ id, name }]
  const state = {
    month: ml.month,
    year: ml.year,
    farmerLists: (ml.farmerLists && ml.farmerLists.length ? ml.farmerLists : [{ farmerId: "", farmerName: "", products: [] }])
      .map((fl) => ({ ...fl, products: (fl.products || []).map((p) => ({ ...p })) })),
    merged: ml.merged || [],
    mergedAt: ml.mergedAt || null,
    mergeVersion: ml.mergeVersion || "",
    pdfVersions: ml.pdfVersions || {}
  };
  const farmerById = new Map(farmers.map((f) => [f.id, f]));
  const farmerLabel = (f) => (f.company ? `${f.company} (${f.fullName})` : f.fullName);
  let changedSinceMerge = false;

  // ---------- Saving (debounced auto-save) ----------
  const saveStatus = h("span", { class: "save-status", role: "status", "aria-live": "polite" }, "Saved");
  let saveTimer = null;
  let saving = Promise.resolve();
  const persist = (extra = {}) => {
    clearTimeout(saveTimer);
    saveTimer = null;
    saveStatus.textContent = "Saving…";
    saving = saving.then(() => updateMasterlist(id, {
      month: state.month, year: state.year, farmerLists: state.farmerLists, ...extra
    })).then(() => { saveStatus.textContent = "Saved"; })
      .catch((err) => {
        console.error(err);
        saveStatus.textContent = "Not saved!";
        toast(err.code === "permission-denied" ? "Not allowed to save (permission denied)" : "Could not save – check your connection");
      });
    return saving;
  };
  const scheduleSave = () => {
    refreshSummaries();
    changedSinceMerge = true;
    mergeHint.hidden = !state.mergedAt;
    saveStatus.textContent = "Unsaved changes";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 700);
  };
  const flush = () => { if (saveTimer) persist(); };
  window.addEventListener("beforeunload", flush);

  // ---------- Header: month, year, history ----------
  const monthSelect = h("select", { class: "select", "aria-label": "Month" },
    MONTHS.map((name, i) => h("option", { value: String(i + 1), selected: i + 1 === state.month }, name)));
  const thisYear = new Date().getFullYear();
  const years = [];
  for (let y = Math.min(state.year, thisYear - 1); y <= Math.max(state.year, thisYear + 2); y++) years.push(y);
  const yearSelect = h("select", { class: "select", "aria-label": "Year" },
    years.map((y) => h("option", { value: String(y), selected: y === state.year }, String(y))));
  monthSelect.addEventListener("change", () => { state.month = Number(monthSelect.value); scheduleSave(); });
  yearSelect.addEventListener("change", () => { state.year = Number(yearSelect.value); scheduleSave(); });

  // History button -> Cycle overview (MasterListHistory 3.12)
  const historyBtn = iconButton("history", "Cycle overview", () => navigate("#/history"), { size: 30 });
  const headerExtra = h("div", { class: "info-box" }, monthSelect, yearSelect, saveStatus, historyBtn);

  // ---------- Category dropdown helpers ----------
  const categoryOptions = () => categories.map((c) => ({ value: c.name, label: c.name }));
  const onDeleteCategory = async (name) => {
    const cat = categories.find((c) => c.name === name);
    if (!cat) return;
    await deleteCategory(cat.id);
    categories = categories.filter((c) => c.id !== cat.id);
    toast(`Category "${name}" deleted`);
  };
  const onAddCategory = async (name) => {
    const existing = categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing.name;
    const newId = await addCategory(name);
    categories = [...categories, { id: newId, name }].sort((a, b) => a.name.localeCompare(b.name, "da"));
    toast(`Category "${name}" added`);
    return name;
  };

  // ---------- Unit dropdown helpers (p/kg and p/pc can not be removed) ----------
  const unitOptions = () => [
    ...FIXED_UNITS.map((u) => ({ value: u, label: u, deletable: false })),
    ...units.map((u) => ({ value: u.name, label: u.name }))
  ];
  const onDeleteUnit = async (name) => {
    const unit = units.find((u) => u.name === name);
    if (!unit) return;
    await deleteUnit(unit.id);
    units = units.filter((u) => u.id !== unit.id);
    toast(`Unit "${name}" deleted`);
  };
  const onAddUnit = async (name) => {
    const all = [...FIXED_UNITS, ...units.map((u) => u.name)];
    const existing = all.find((u) => u.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const newId = await addUnit(name);
    units = [...units, { id: newId, name }].sort((a, b) => a.name.localeCompare(b.name, "da"));
    toast(`Unit "${name}" added`);
    return name;
  };

  // ---------- Farmer column ----------
  // To keep the page calm (spec 3.1), the farmer lists work like an accordion:
  // only one farmer's products are open at a time; the others show one summary line.
  const farmerColumn = h("div", { class: "column farmer-column" });
  const widgetsWrap = h("div", { class: "widgets" });
  const widgetCtl = [];   // [{ fl, setOpen, refresh }]
  const productCount = (fl) => fl.products.filter((p) => (p.name || "").trim()).length;
  function refreshSummaries() { for (const w of widgetCtl) w.refresh(); }
  function openOnly(target) { for (const w of widgetCtl) w.setOpen(w === target); }

  function productRow(fl, product) {
    const nameInput = h("input", { type: "text", class: "input p-name", value: product.name || "", placeholder: "Product name", "aria-label": "Product name" });
    nameInput.addEventListener("input", () => { product.name = nameInput.value; scheduleSave(); });

    const catDd = dropdown({
      placeholder: "Category",
      value: product.category || "",
      label: product.category || "",
      getOptions: categoryOptions,
      onSelect: (v) => { product.category = v; scheduleSave(); },
      onDelete: onDeleteCategory,
      onAdd: onAddCategory,
      addPlaceholder: "New category + Enter"
    });
    catDd.classList.add("p-cat");

    const unitDd = dropdown({
      placeholder: "Unit",
      value: product.unit || "",
      label: product.unit || "",
      getOptions: unitOptions,
      onSelect: (v) => { product.unit = v; scheduleSave(); },
      onDelete: onDeleteUnit,
      onAdd: onAddUnit,
      addPlaceholder: "New unit + Enter"
    });
    unitDd.classList.add("p-unit");

    const priceInput = h("input", {
      type: "text", inputmode: "decimal", class: "input price", placeholder: "0,00",
      value: product.price === "" || product.price === undefined ? "" : Number(product.price).toFixed(2).replace(".", ","),
      "aria-label": "Price in Danish kroner"
    });
    priceInput.addEventListener("input", () => {
      const v = parsePrice(priceInput.value);
      priceInput.classList.toggle("invalid", priceInput.value.trim() !== "" && v === "");
      product.price = v;
      scheduleSave();
    });
    // Show the price in Danish format (e.g. "15,50") once the user leaves the box
    priceInput.addEventListener("blur", () => {
      if (product.price !== "") priceInput.value = product.price.toFixed(2).replace(".", ",");
    });

    const removeBtn = iconButton("trash", "Remove product", () => {
      fl.products.splice(fl.products.indexOf(product), 1);
      row.remove();
      scheduleSave();
    }, { size: 24, extraClass: "p-trash" });
    const row = h("div", { class: "product-row" },
      nameInput, catDd, unitDd,
      h("div", { class: "price-wrap p-price" }, priceInput, h("span", { class: "unit" }, "kr.")),
      removeBtn);
    return row;
  }

  function farmerWidget(fl) {
    const productsWrap = h("div", { class: "products" });
    const current = farmerById.get(fl.farmerId);
    const farmerDd = dropdown({
      placeholder: "Select farmer",
      value: fl.farmerId,
      label: current ? farmerLabel(current) : (fl.farmerName || ""),
      getOptions: () => farmers.map((f) => ({ value: f.id, label: farmerLabel(f) })),
      onSelect: (v) => {
        fl.farmerId = v;
        fl.farmerName = farmerById.get(v)?.company || farmerById.get(v)?.fullName || "";
        scheduleSave();
      }
    });

    const head = h("div", { class: "product-head" },
      h("span", {}, "Product"), h("span", {}, "Category"), h("span", {}, "Unit"), h("span", {}, "Price (DKK)"), h("span"));

    for (const p of fl.products) productsWrap.append(productRow(fl, p));

    const addProduct = button("Add product", () => {
      const p = { name: "", category: "", unit: "", price: "" };
      fl.products.push(p);
      const row = productRow(fl, p);
      productsWrap.append(row);
      row.querySelector("input").focus();
      scheduleSave();
    }, { iconName: "plus" });

    const removeWidget = iconButton("trash", "Remove this farmer list", () => {
      if (state.farmerLists.length <= 1) return toast("A master list needs at least one farmer list");
      state.farmerLists.splice(state.farmerLists.indexOf(fl), 1);
      widgetCtl.splice(widgetCtl.indexOf(ctl), 1);
      widget.remove();
      if (ctl.open && widgetCtl.length) openOnly(widgetCtl[0]);
      scheduleSave();
    }, { size: 26 });

    // Open / close this farmer's products
    const toggleBtn = iconButton("chevronDown", "Show products", () => (ctl.open ? ctl.setOpen(false) : openOnly(ctl)),
      { size: 26, extraClass: "widget-toggle" });
    const summary = h("button", { type: "button", class: "widget-summary", onclick: () => toggleBtn.click() });
    const body = h("div", { class: "widget-body" }, head, productsWrap, addProduct);

    const widget = h("div", { class: "farmer-widget" },
      h("div", { class: "widget-top" }, toggleBtn, farmerDd, summary, removeWidget),
      body);
    if (!farmers.length) widget.prepend(h("p", { class: "hint" }, "No farmers yet – add them under Contacts → Farmers."));

    const ctl = {
      fl, open: true,
      setOpen(open) {
        ctl.open = open;
        body.hidden = !open;
        widget.classList.toggle("collapsed", !open);
        toggleBtn.setAttribute("aria-expanded", String(open));
        toggleBtn.setAttribute("aria-label", open ? "Hide products" : "Show products");
        toggleBtn.title = toggleBtn.getAttribute("aria-label");
        ctl.refresh();
      },
      refresh() {
        const n = productCount(fl);
        summary.textContent = `${n} product${n === 1 ? "" : "s"}`;
        summary.hidden = ctl.open;
      }
    };
    widgetCtl.push(ctl);
    widget._ctl = ctl;
    return widget;
  }

  for (const fl of state.farmerLists) widgetsWrap.append(farmerWidget(fl));
  // Start with only the first farmer list open
  openOnly(widgetCtl[0]);

  const addWidgetBtn = iconButton("plus", "Add another farmer", () => {
    const fl = { farmerId: "", farmerName: "", products: [] };
    state.farmerLists.push(fl);
    const w = farmerWidget(fl);
    widgetsWrap.append(w);
    openOnly(w._ctl);
    w.querySelector(".dd-trigger").focus();
    scheduleSave();
  }, { round: true, size: 30, extraClass: "add-widget" });

  farmerColumn.append(h("h2", { class: "column-title" }, "Farmer lists"), widgetsWrap, h("div", { class: "center" }, addWidgetBtn));

  // ---------- Merge ----------
  function buildMerged() {
    const items = [];
    for (const fl of state.farmerLists) {
      if (!fl.farmerId) continue;
      const f = farmerById.get(fl.farmerId);
      const farmerName = f ? (f.company || f.fullName) : fl.farmerName;
      for (const p of fl.products) {
        if (!p.name || !p.name.trim()) continue;
        items.push({
          category: p.category || UNCATEGORISED,
          name: p.name.trim(),
          unit: p.unit || "",
          price: p.price === undefined ? "" : p.price,
          farmerId: fl.farmerId,
          farmerName
        });
      }
    }
    const catKey = (c) => (c === UNCATEGORISED ? "￿" : c.toLowerCase());
    items.sort((a, b) => catKey(a.category).localeCompare(catKey(b.category), "da") ||
      a.name.localeCompare(b.name, "da"));
    return items;
  }

  const mergeBtn = iconButton("arrowRight", "Merge farmer lists into the master list", async () => {
    const skipped = state.farmerLists.filter((fl) => !fl.farmerId && fl.products.some((p) => p.name)).length;
    state.merged = buildMerged();
    state.mergedAt = new Date();
    state.mergeVersion = `v${Date.now()}`;
    changedSinceMerge = false;
    renderViewer();
    await persist({ merged: state.merged, mergedAt: state.mergedAt, mergeVersion: state.mergeVersion });
    toast(skipped ? `Merged – ${skipped} list(s) without a farmer were skipped` : "Merged");
  }, { round: true, size: 34, extraClass: "merge-btn" });
  const mergeColumn = h("div", { class: "merge-column" }, mergeBtn, h("span", { class: "merge-label", "aria-hidden": "true" }, "merge"));

  // ---------- Master list viewer ----------
  const viewerTable = h("div", { class: "viewer-table", role: "table" });
  const mergeHint = h("p", { class: "hint", hidden: true }, "There are changes that are not merged yet. Press merge to update.");
  const mergedInfo = h("p", { class: "hint" });

  function renderViewer() {
    const headRow = h("div", { class: "vrow vhead", role: "row" },
      ["Category", "Product", "Price", "Farmer"].map((t) => h("span", { class: "vcell", role: "columnheader" }, t)));
    const rows = [];
    let lastCat = null;
    for (const item of state.merged) {
      const newGroup = item.category !== lastCat;
      rows.push(h("div", { class: `vrow ${newGroup && lastCat !== null ? "group-start" : ""}`, role: "row" },
        h("span", { class: "vcell cat", role: "cell" }, newGroup ? item.category : ""),
        h("span", { class: "vcell", role: "cell" }, item.name),
        // price with the unit on a small second line, so the table stays narrow and calm
        h("span", { class: "vcell num", role: "cell", "aria-label": formatPriceUnit(item.price, item.unit) },
          formatPrice(item.price), item.unit ? h("span", { class: "unit-sub" }, item.unit) : null),
        h("span", { class: "vcell", role: "cell" }, item.farmerName || "")));
      lastCat = item.category;
    }
    viewerTable.replaceChildren(headRow, ...(rows.length ? rows :
      [h("div", { class: "vrow empty" }, h("span", { class: "vcell" }, "Nothing merged yet. Fill in the farmer lists and press merge."))]));
    mergedInfo.textContent = state.mergedAt
      ? `Last merged: ${new Date(timestampMillis(state.mergedAt) || state.mergedAt).toLocaleString("da-DK")}` : "";
    mergeHint.hidden = !changedSinceMerge || !state.mergedAt;
  }
  renderViewer();

  const downloadBtn = iconButton("download", "Download master list as interactive PDF", async () => {
    if (!state.merged.length) return toast("Nothing to download yet – press merge first");
    try {
      // Remember exactly which products this PDF contains, so Incoming 3.3 can read
      // the filled-in copies back even after the list is merged again.
      if (!state.mergeVersion) state.mergeVersion = `v${Date.now()}`;
      if (!state.pdfVersions[state.mergeVersion]) {
        state.pdfVersions = { ...state.pdfVersions, [state.mergeVersion]: state.merged };
        await persist({ mergeVersion: state.mergeVersion, pdfVersions: state.pdfVersions });
      }
      await downloadMasterlistPdf({
        id, version: state.mergeVersion, month: state.month, year: state.year, items: state.merged
      });
    } catch (err) {
      console.error(err);
      toast("Could not create the PDF");
    }
  }, { round: true, size: 30, extraClass: "download-btn" });

  const viewerColumn = h("div", { class: "column viewer-column" },
    h("h2", { class: "column-title" }, "Master list"),
    mergeHint, viewerTable, mergedInfo,
    h("div", { class: "viewer-footer" }, downloadBtn));

  // Done (bottom right): finish editing and go to the cycle overview (3.12)
  const doneBtn = button("Done", async () => {
    flush();
    await saving;
    navigate("#/history");
  }, { iconName: "check", extraClass: "done-btn" });

  return {
    ...base,
    title: "Outgoing list overview",
    headerExtra,
    body: h("div", { class: "outgoing-page" },
      h("div", { class: "ml-grid" }, farmerColumn, mergeColumn, viewerColumn),
      h("div", { class: "page-footer" }, doneBtn)),
    cleanup: () => { flush(); window.removeEventListener("beforeunload", flush); }
  };
}
