// Cycle Overview 3.23 – one cycle (month + year) and everyone who ordered in it.
import { listOrdersForCycle } from "../data.js";
import { h, icon, notice, monthYear } from "../ui.js";

export default async function cycleOverview({ year, month }, { navigate }) {
  const y = Number(year);
  const m = Number(month);
  const base = { title: "Cycle overview", section: "orders", parent: "#/orders" };
  if (!y || !m || m < 1 || m > 12) return { ...base, body: notice("Unknown cycle.") };

  const orders = await listOrdersForCycle(y, m);
  orders.sort((a, b) => (a.clientName || "").localeCompare(b.clientName || "", "da"));

  // Each entry is one button: clicking it opens that order (3.21)
  const entries = orders.map((o) =>
    h("button", { type: "button", class: "entry-btn", onclick: () => navigate(`#/orders/${o.id}`) },
      h("span", {}, o.clientName || "(no name)"),
      h("span", { class: "entry-meta" }, `${(o.items || []).length} product${(o.items || []).length === 1 ? "" : "s"}`),
      icon("arrowRight", 26)));

  return {
    ...base,
    headerExtra: h("div", { class: "info-box" }, h("span", { class: "info-strong" }, monthYear(m, y))),
    body: h("div", { class: "list-page" },
      h("h2", { class: "section-title" }, `${orders.length} client${orders.length === 1 ? "" : "s"} ordered in this cycle`),
      orders.length ? h("div", { class: "entries" }, entries) : notice("Nobody has ordered in this cycle yet."))
  };
}
