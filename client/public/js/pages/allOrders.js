// All Orders 3.2 – every order, filterable by name and a time frame, sortable by name or date.
import { listOrders, deleteOrder } from "../data.js";
import { h, button, confirmButton, toast, MONTHS, monthYear, shortName, timestampMillis } from "../ui.js";

const cycleKey = (o) => (o.year || 0) * 12 + ((o.month || 1) - 1);

export default async function allOrders(_params, { navigate, setQuery, query }) {
  const orders = await listOrders();

  // ---------- State (restored from the URL so "back" keeps the search) ----------
  const state = {
    q: query.get("q") || "",
    from: query.get("from") || "",   // "YYYY-MM"
    to: query.get("to") || "",
    sort: query.get("sort") === "name" ? "name" : "date",
    dir: query.get("dir") || (query.get("sort") === "name" ? "asc" : "desc")
  };

  // ---------- Filter controls ----------
  const years = [...new Set(orders.map((o) => o.year).filter(Boolean))].sort();
  if (!years.length) years.push(new Date().getFullYear());

  const monthYearPicker = (label, value) => {
    const [vy, vm] = value ? value.split("-").map(Number) : [0, 0];
    const m = h("select", { class: "select", "aria-label": `${label} month` },
      h("option", { value: "" }, "Month"),
      MONTHS.map((name, i) => h("option", { value: String(i + 1), selected: vm === i + 1 }, name.slice(0, 3))));
    const y = h("select", { class: "select", "aria-label": `${label} year` },
      h("option", { value: "" }, "Year"),
      years.map((yr) => h("option", { value: String(yr), selected: vy === yr }, String(yr))));
    const read = () => {
      if (!y.value) return "";
      return `${y.value}-${String(m.value || (label === "From" ? 1 : 12)).padStart(2, "0")}`;
    };
    const reset = () => { m.value = ""; y.value = ""; };
    return { el: h("span", { class: "picker" }, h("span", { class: "picker-label" }, label), m, y), read, reset };
  };

  const searchInput = h("input", { type: "search", class: "input search", placeholder: "Name", value: state.q, "aria-label": "Search by name" });
  const fromPicker = monthYearPicker("From", state.from);
  const toPicker = monthYearPicker("To", state.to);

  const applySearch = () => {
    state.q = searchInput.value.trim();
    state.from = fromPicker.read();
    state.to = toPicker.read();
    update();
  };
  const resetSearch = () => {
    searchInput.value = "";
    fromPicker.reset();
    toPicker.reset();
    applySearch();
  };

  const searchForm = h("form", { class: "search-bar", role: "search" },
    searchInput, fromPicker.el, toPicker.el,
    button("Search", null, { iconName: "search", type: "submit" }),
    button("Reset", resetSearch, { iconName: "reset" }));
  searchForm.addEventListener("submit", (e) => { e.preventDefault(); applySearch(); closeFilter(); });

  // The filters sit in a drop-down menu in the top right corner of the list.
  const filterPanel = h("div", { class: "filter-panel", hidden: true }, searchForm);
  const filterBtn = button("Filter", () => (filterPanel.hidden ? openFilter() : closeFilter()), { iconName: "search" });
  filterBtn.setAttribute("aria-expanded", "false");
  const filterWrap = h("div", { class: "filter-wrap" }, filterBtn, filterPanel);
  const outside = (e) => { if (!filterWrap.contains(e.target)) closeFilter(); };
  function openFilter() {
    filterPanel.hidden = false;
    filterBtn.setAttribute("aria-expanded", "true");
    document.addEventListener("mousedown", outside, true);
    searchInput.focus();
  }
  function closeFilter() {
    filterPanel.hidden = true;
    filterBtn.setAttribute("aria-expanded", "false");
    document.removeEventListener("mousedown", outside, true);
  }
  filterWrap.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !filterPanel.hidden) { closeFilter(); filterBtn.focus(); }
  });

  // ---------- Table ----------
  const sortHeader = (key, label) => {
    const arrow = h("span", { class: "sort-arrow", "aria-hidden": "true" });
    const btn = h("button", { type: "button", class: "sort-btn" }, h("span", {}, label), arrow);
    btn.addEventListener("click", () => {
      if (state.sort === key) state.dir = state.dir === "asc" ? "desc" : "asc";
      else { state.sort = key; state.dir = key === "date" ? "desc" : "asc"; }
      update();
    });
    btn._arrow = arrow;
    btn._key = key;
    return btn;
  };
  const nameHead = sortHeader("name", "Name");
  const dateHead = sortHeader("date", "Date");

  const header = h("div", { class: "row head", role: "row" },
    h("span", { class: "cell", role: "columnheader" }, nameHead),
    h("span", { class: "cell", role: "columnheader" }, dateHead),
    h("span", { class: "cell actions", role: "columnheader" }, h("span", { class: "sr-only" }, "Actions")));
  const rowsWrap = h("div", { class: "rows" });
  const table = h("div", { class: "table", role: "table", style: "--cols: 1.3fr 1fr auto" }, header, rowsWrap);
  const historyShortcut = h("div", { class: "shortcut" });
  const countText = h("p", { class: "hint", role: "status" });

  function filtered() {
    const q = state.q.toLowerCase();
    const from = state.from ? cycleKey({ year: +state.from.slice(0, 4), month: +state.from.slice(5) }) : -Infinity;
    const to = state.to ? cycleKey({ year: +state.to.slice(0, 4), month: +state.to.slice(5) }) : Infinity;
    const list = orders.filter((o) => {
      const k = cycleKey(o);
      return (!q || (o.clientName || "").toLowerCase().includes(q)) && k >= Math.min(from, to) && k <= Math.max(from, to);
    });
    const dir = state.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (state.sort === "name") {
        return dir * (a.clientName || "").localeCompare(b.clientName || "", "da") || cycleKey(b) - cycleKey(a);
      }
      return dir * (cycleKey(a) - cycleKey(b) || timestampMillis(a.createdAt) - timestampMillis(b.createdAt));
    });
    return list;
  }

  function update() {
    // Show on the Filter button whether a filter is active
    filterBtn.querySelector("span:last-child").textContent =
      state.q || state.from || state.to ? "Filter (on)" : "Filter";
    setQuery(Object.fromEntries(Object.entries({
      q: state.q, from: state.from, to: state.to,
      sort: state.sort === "date" ? "" : state.sort,
      dir: (state.sort === "date" && state.dir === "desc") || (state.sort === "name" && state.dir === "asc") ? "" : state.dir
    }).filter(([, v]) => v)));

    for (const head of [nameHead, dateHead]) {
      const active = head._key === state.sort;
      head.classList.toggle("active", active);
      // Arrow tip: up = first letter / oldest date first, down = last letter / newest date first
      head._arrow.textContent = active ? (state.dir === "asc" ? "▲" : "▼") : "";
      head.setAttribute("aria-label", `Sort by ${head._key}` +
        (active ? (head._key === "date"
          ? (state.dir === "desc" ? ", newest first" : ", oldest first")
          : (state.dir === "asc" ? ", A to Z" : ", Z to A")) : ""));
    }

    const list = filtered();
    rowsWrap.replaceChildren(...(list.length ? list.map((o) =>
      h("div", { class: "row", role: "row" },
        h("span", { class: "cell", role: "cell", title: o.clientName }, shortName(o.clientName)),
        h("span", { class: "cell", role: "cell" }, monthYear(o.month, o.year)),
        h("span", { class: "cell actions" },
          button("Open", () => navigate(`#/orders/${o.id}`), { iconName: "arrowRight" }),                       // -> 3.21
          o.clientId ? button("History", () => navigate(`#/clients/${o.clientId}/history`), { iconName: "history" }) : null, // -> 3.22
          button("Cycle", () => navigate(`#/cycles/${o.year}/${o.month}`), { iconName: "grid" }),               // -> 3.23
          // Delete: removes this one order from the database, whatever cycle it belongs to
          confirmButton("Delete", "Sure?", async () => {
            try {
              await deleteOrder(o.id);
              orders.splice(orders.indexOf(o), 1);
              update();
              toast(`Order from ${o.clientName || "client"} deleted`);
            } catch (err) {
              console.error(err);
              toast("Could not delete the order");
            }
          }, { iconName: "trash", extraClass: "danger" }))))
      : [h("div", { class: "row empty" }, h("span", { class: "cell" }, orders.length ? "No orders match the search." : "No orders yet."))]));

    countText.textContent = `${list.length} of ${orders.length} order${orders.length === 1 ? "" : "s"} shown`;

    // When the name search matches one single client, offer a direct link to their history (3.22).
    const clientIds = [...new Set(list.map((o) => o.clientId).filter(Boolean))];
    historyShortcut.replaceChildren();
    if (state.q && clientIds.length === 1) {
      const name = list.find((o) => o.clientId === clientIds[0]).clientName;
      historyShortcut.append(button(`Show order history for ${name}`, () => navigate(`#/clients/${clientIds[0]}/history`), { iconName: "history" }));
    }
  }
  update();

  return {
    title: "All orders",
    section: "orders",
    parent: "#/orderlists",
    body: h("div", { class: "list-page" }, h("div", { class: "list-top" }, filterWrap), historyShortcut, table, countText),
    cleanup: () => document.removeEventListener("mousedown", outside, true)
  };
}
