// Demo-mode implementation of the data layer: same functions as firestoreData.js,
// but everything is stored in this browser's localStorage. Open the app with ?demo in the URL.
import { CLIENTS, FARMERS, CATEGORIES, demoOrders } from "./demoData.js";

const KEY = "interfaceDemoDb";
const COLLECTIONS = ["clients", "farmers", "categories", "units", "masterlists", "orders"];
const newId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
const clone = (v) => JSON.parse(JSON.stringify(v));

// Database "name" (or the old "fullName") <-> app "fullName", as in firestoreData.js
const person = (d) => {
  if (!d) return d;
  const { name, fullName, ...rest } = d;
  return { ...rest, fullName: name ?? fullName ?? "" };
};
const toDb = (data) => {
  const { fullName, ...rest } = data;
  return fullName === undefined ? rest : { ...rest, name: fullName };
};

function load() {
  let db = null;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* fresh database below */ }
  if (db) {
    for (const c of COLLECTIONS) db[c] ??= {};   // older demo databases had no "units"
    return db;
  }
  db = Object.fromEntries(COLLECTIONS.map((c) => [c, {}]));
  const now = Date.now();
  const clientIds = CLIENTS.map((c) => { const id = newId(); db.clients[id] = { ...toDb(c), createdAt: now }; return id; });
  for (const f of FARMERS) db.farmers[newId()] = { ...toDb(f), createdAt: now };
  for (const name of CATEGORIES) db.categories[newId()] = { name };
  for (const o of demoOrders(clientIds)) db.orders[newId()] = { ...o, createdAt: now };
  save(db);
  return db;
}
function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }

// Small delay so loading states behave like the real database.
const tick = () => new Promise((r) => setTimeout(r, 60));

async function list(name) {
  await tick();
  return Object.entries(load()[name]).map(([id, d]) => ({ id, ...clone(d) }));
}
async function get(name, id) {
  await tick();
  const d = load()[name][id];
  return d ? { id, ...clone(d) } : null;
}
async function add(name, data) {
  await tick();
  const db = load();
  const id = newId();
  db[name][id] = clone({ ...data, createdAt: Date.now() });
  save(db);
  return id;
}
async function update(name, id, data, removeKeys = []) {
  await tick();
  const db = load();
  if (!db[name][id]) throw Object.assign(new Error("Document not found"), { code: "not-found" });
  db[name][id] = { ...db[name][id], ...clone(data) };
  for (const k of removeKeys) delete db[name][id][k];
  save(db);
}
async function remove(name, id) {
  await tick();
  const db = load();
  delete db[name][id];
  save(db);
}

const byText = (key) => (a, b) => (a[key] || "").localeCompare(b[key] || "", "da", { sensitivity: "base" });

export const listClients = async () => (await list("clients")).map(person).sort(byText("fullName"));
export const getClient = async (id) => person(await get("clients", id));
export const addClient = (data) => add("clients", toDb(data));
export const updateClient = (id, data) => update("clients", id, toDb(data), ["fullName"]);
export const deleteClient = (id) => remove("clients", id);

export const listFarmers = async () => (await list("farmers")).map(person).sort(byText("company"));
export const getFarmer = async (id) => person(await get("farmers", id));
export const addFarmer = (data) => add("farmers", toDb(data));
export const updateFarmer = (id, data) => update("farmers", id, toDb(data), ["fullName"]);
export const deleteFarmer = (id) => remove("farmers", id);

export const listCategories = async () => (await list("categories")).sort(byText("name"));
export const addCategory = (name) => add("categories", { name });
export const deleteCategory = (id) => remove("categories", id);

export const listUnits = async () => (await list("units")).sort(byText("name"));
export const addUnit = (name) => add("units", { name });
export const deleteUnit = (id) => remove("units", id);

export const listMasterlists = async () =>
  (await list("masterlists")).sort((a, b) => (b.number || 0) - (a.number || 0));
export const getMasterlist = (id) => get("masterlists", id);
export async function createMasterlist({ month, year } = {}) {
  const all = await list("masterlists");
  const number = all.reduce((max, m) => Math.max(max, m.number || 0), 0) + 1;
  const now = new Date();
  return add("masterlists", {
    number, month: month || now.getMonth() + 1, year: year || now.getFullYear(),
    farmerLists: [{ farmerId: "", farmerName: "", products: [] }],
    merged: [], mergedAt: null, updatedAt: Date.now()
  });
}
export const updateMasterlist = (id, data) => update("masterlists", id, { ...data, updatedAt: Date.now() });
export const deleteMasterlist = (id) => remove("masterlists", id);

export const listOrders = () => list("orders");
export const getOrder = (id) => get("orders", id);
export const listOrdersForClient = async (clientId) =>
  (await list("orders")).filter((o) => o.clientId === clientId);
export const listOrdersForCycle = async (year, month) =>
  (await list("orders")).filter((o) => o.year === year && o.month === month);
export const listOrdersForMasterlist = async (masterlistId) =>
  (await list("orders")).filter((o) => o.masterlistId === masterlistId);
export const addOrder = (data) => add("orders", data);
export const updateOrder = (id, data) => update("orders", id, data);
export const updateOrderNotes = (id, notes) => update("orders", id, { notes });
export const deleteOrder = (id) => remove("orders", id);
