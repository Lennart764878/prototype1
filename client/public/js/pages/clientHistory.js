// Client history 3.22 – all orders from one client, with editable notes.
// Reached from Clients 2.1 (History button) or All orders 3.2; the back arrow
// returns to whichever screen the user came from.
import { getClient, listOrdersForClient, updateOrderNotes } from "../data.js";
import { h, button, notice, toast, monthName, timestampMillis } from "../ui.js";

export default async function clientHistory({ id }, { navigate }) {
  const [client, orders] = await Promise.all([getClient(id), listOrdersForClient(id)]);
  const base = { title: "Client history", section: "contacts", parent: "#/clients" };
  if (!client) return { ...base, body: notice("This client no longer exists.") };

  orders.sort((a, b) => (b.year - a.year) || (b.month - a.month) || timestampMillis(b.createdAt) - timestampMillis(a.createdAt));

  const infoBar = h("div", { class: "info-bar" },
    h("div", { class: "info-cell wide" }, h("span", { class: "info-label" }, "Full name"), client.fullName || ""),
    h("div", { class: "info-cell" }, h("span", { class: "info-label" }, "Phone"), client.phone || "–"),
    h("div", { class: "info-cell wide" }, h("span", { class: "info-label" }, "E-mail"), client.email || "–"));

  const header = h("div", { class: "row head", role: "row" },
    ["Month", "Year", "Notes"].map((t) => h("span", { class: "cell", role: "columnheader" }, t)),
    h("span", { class: "cell actions", role: "columnheader" }, h("span", { class: "sr-only" }, "Actions")));

  const rows = orders.map((o) => {
    const notes = h("textarea", { class: "input notes", rows: "1", "aria-label": `Notes for ${monthName(o.month)} ${o.year}`, placeholder: "Write a note…" });
    notes.value = o.notes || "";
    let saved = notes.value;
    notes.addEventListener("blur", async () => {
      if (notes.value === saved) return;
      try {
        await updateOrderNotes(o.id, notes.value);
        saved = notes.value;
        toast("Note saved");
      } catch (err) {
        console.error(err);
        toast("Could not save the note");
      }
    });
    return h("div", { class: "row", role: "row" },
      h("span", { class: "cell", role: "cell" }, monthName(o.month)),
      h("span", { class: "cell", role: "cell" }, String(o.year)),
      h("span", { class: "cell", role: "cell" }, notes),
      h("span", { class: "cell actions" }, button("Open", () => navigate(`#/orders/${o.id}`), { iconName: "arrowRight" })));
  });

  return {
    ...base,
    body: h("div", { class: "list-page" }, infoBar,
      h("h2", { class: "section-title" }, "Orders from this client"),
      h("div", { class: "table", role: "table", style: "--cols: 1fr 0.6fr 2.4fr auto" }, header,
        rows.length ? rows : h("div", { class: "row empty" }, h("span", { class: "cell" }, "This client has no orders yet."))))
  };
}
