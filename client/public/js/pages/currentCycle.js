// "Outgoing" and "Incoming" in the Orderlist menu (3.0) open the page of the
// current cycle (this month and year).
import { findMasterlistForCycle, createMasterlist } from "../data.js";
import { h, button, notice, monthYear } from "../ui.js";

const now = () => { const d = new Date(); return { month: d.getMonth() + 1, year: d.getFullYear() }; };

// Outgoing 3.1: opens this cycle's master list, and creates it if there is none yet.
export async function outgoingCurrent(_params, { replace }) {
  const { month, year } = now();
  const ml = await findMasterlistForCycle(month, year);
  const id = ml ? ml.id : await createMasterlist({ month, year });
  replace(`#/masterlists/${id}`);
  return null;
}

// Incoming 3.3: needs a master list to read the orders against.
export async function incomingCurrent(_params, { replace, navigate }) {
  const { month, year } = now();
  const ml = await findMasterlistForCycle(month, year);
  if (ml) {
    replace(`#/masterlists/${ml.id}/incoming`);
    return null;
  }
  return {
    title: "Incoming",
    section: "orders",
    parent: "#/orderlists",
    body: h("div", { class: "list-page" },
      notice(`There is no outgoing list for ${monthYear(month, year)} yet, so there is nothing to receive orders for.`),
      h("div", { class: "button-row" },
        button("Make the outgoing list", () => navigate("#/outgoing"), { iconName: "arrowRight" }),
        button("Cycle overview", () => navigate("#/history"), { iconName: "history" })))
  };
}
