// Order Overview 3.21 – the products one person ordered in one order.
import { getOrder } from "../data.js";
import { h, notice, monthName, unitShort, formatAmount } from "../ui.js";

export default async function orderOverview({ id }) {
  const order = await getOrder(id);
  const base = { title: "Order overview", section: "orders", parent: "#/orders" };
  if (!order) return { ...base, body: notice("This order no longer exists.") };

  const infoBar = h("div", { class: "info-bar" },
    h("div", { class: "info-cell" }, h("span", { class: "info-label" }, "Month"), monthName(order.month)),
    h("div", { class: "info-cell" }, h("span", { class: "info-label" }, "Year"), String(order.year)),
    h("div", { class: "info-cell wide" }, h("span", { class: "info-label" }, "Name"), order.clientName || ""));

  const items = order.items || [];
  const header = h("div", { class: "row head", role: "row" },
    ["Product name", "Producer", "Amount"].map((t) => h("span", { class: "cell", role: "columnheader" }, t)));
  const rows = items.map((it) => h("div", { class: "row", role: "row" },
    h("span", { class: "cell", role: "cell" }, it.productName || ""),
    h("span", { class: "cell", role: "cell" }, it.producer || ""),
    h("span", { class: "cell num", role: "cell" }, [formatAmount(it.amount), unitShort(it.unit)].filter((v) => v !== "").join(" "))));

  return {
    ...base,
    body: h("div", { class: "list-page" }, infoBar,
      h("div", { class: "table", role: "table", style: "--cols: 2fr 1.5fr 0.7fr" }, header,
        rows.length ? rows : h("div", { class: "row empty" }, h("span", { class: "cell" }, "This order has no products."))))
  };
}
