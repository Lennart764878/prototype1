// Adds demo data to the REAL Firestore database (seed.html). Only runs when the button is pressed.
import { addClient, addFarmer, addCategory, addOrder, listCategories } from "./firestoreData.js";
import { CLIENTS, FARMERS, CATEGORIES, demoOrders } from "./demoData.js";

const log = (msg) => { document.getElementById("log").textContent += msg + "\n"; };

async function seed() {
  const btn = document.getElementById("seed");
  btn.disabled = true;
  try {
    const clientIds = [];
    for (const c of CLIENTS) { clientIds.push(await addClient(c)); log(`Client: ${c.fullName}`); }
    for (const f of FARMERS) { await addFarmer(f); log(`Farmer: ${f.company}`); }

    const existing = new Set((await listCategories()).map((c) => c.name.toLowerCase()));
    for (const name of CATEGORIES) {
      if (existing.has(name.toLowerCase())) continue;
      await addCategory(name);
      log(`Category: ${name}`);
    }

    const orders = demoOrders(clientIds);
    for (const o of orders) await addOrder(o);
    log(`${orders.length} orders added.\nDone.`);
  } catch (err) {
    console.error(err);
    log(`Failed: ${err.code || ""} ${err.message}`);
    btn.disabled = false;
  }
}

document.getElementById("seed").addEventListener("click", seed);
