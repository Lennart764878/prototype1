// MasterListHistory 3.12 (titled "Cycle overview") – one entry per cycle, with buttons to its Outgoing (3.1) and Incoming (3.3) page.
import { listMasterlists, deleteMasterlist, createMasterlist } from "../data.js";
import { h, iconButton, button, confirmButton, monthName, toast } from "../ui.js";

const cycleKey = (m) => (m.year || 0) * 12 + ((m.month || 1) - 1);

export default async function masterlists(_params, { navigate }) {
  const lists = await listMasterlists();
  lists.sort((a, b) => cycleKey(b) - cycleKey(a) || (b.number || 0) - (a.number || 0));

  // "+": start a new cycle. That is the current month if it has no list yet,
  // otherwise the month after the newest cycle. Opens its Outgoing page (3.1).
  let creating = false;
  const newCycle = async () => {
    if (creating) return;
    creating = true;
    try {
      const now = new Date();
      const nowKey = now.getFullYear() * 12 + now.getMonth();
      const keys = new Set(lists.map(cycleKey));
      let key = nowKey;
      if (keys.has(nowKey)) key = Math.max(...keys) + 1;
      const id = await createMasterlist({ month: (key % 12) + 1, year: Math.floor(key / 12) });
      navigate(`#/masterlists/${id}`);
    } catch (err) {
      console.error(err);
      toast("Could not create a new cycle");
      creating = false;
    }
  };

  const header = h("div", { class: "row head", role: "row" },
    ["Month", "Year", "Outgoing", "Incoming"].map((t) => h("span", { class: "cell", role: "columnheader" }, t)),
    h("span", { class: "cell actions", role: "columnheader" }, h("span", { class: "sr-only" }, "Actions")));

  const rows = lists.map((m) => {
    const row = h("div", { class: "row", role: "row" },
      h("span", { class: "cell", role: "cell" }, monthName(m.month)),
      h("span", { class: "cell", role: "cell" }, String(m.year)),
      h("span", { class: "cell", role: "cell" },
        button("Outgoing", () => navigate(`#/masterlists/${m.id}`), { iconName: "arrowRight" })),          // -> 3.1
      h("span", { class: "cell", role: "cell" },
        button("Incoming", () => navigate(`#/masterlists/${m.id}/incoming`), { iconName: "upload" })),     // -> 3.3
      h("span", { class: "cell actions" },
        confirmButton("Delete", "Sure?", async () => {
          await deleteMasterlist(m.id);
          row.remove();
          toast(`Cycle ${monthName(m.month)} ${m.year} deleted`);
        }, { iconName: "trash", extraClass: "danger" })));
    return row;
  });

  return {
    title: "Cycle overview",
    section: "orders",
    parent: "#/orderlists",
    backTo: "#/orderlists",   // back always goes to the Orderlist menu (spec 3.1)
    // "+" next to the title
    headerExtra: iconButton("plus", "New cycle", newCycle, { round: true, size: 30, extraClass: "title-plus" }),
    body: h("div", { class: "list-page" },
      h("div", { class: "table", role: "table", style: "--cols: 1fr 0.7fr auto auto auto" }, header,
        rows.length ? rows : h("div", { class: "row empty" }, h("span", { class: "cell" }, "No cycles yet. Press + to start one."))))
  };
}
