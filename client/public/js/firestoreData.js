// Firestore implementation of the data layer (see data.js).
//
// Collections (schema chosen by us, see README.md):
//   clients     { name, phone, email, createdAt }
//   farmers     { company, name, phone, email, createdAt }
//   categories  { name }
//   units       { name }            (p/kg and p/pc are built in and not stored)
//   masterlists { number, month (1-12), year,
//                 farmerLists: [{ farmerId, farmerName, products: [{ name, category, unit, price }] }],
//                 merged:      [{ category, name, unit, price, farmerId, farmerName }],
//                 mergedAt, mergeVersion,
//                 pdfVersions: { [version]: merged }   (what each downloaded PDF contained)
//                 createdAt, updatedAt }
//   orders      { clientId, clientName, phone, email, month (1-12), year, masterlistId, notes,
//                 items: [{ productName, category, producer, farmerId, unit, price, amount }], createdAt }
//
// Inside the app a person's name is called "fullName"; in the database it is stored once, as "name".
import { db } from "./firebase.js";
import {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, deleteField,
  query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const withId = (snap) => ({ id: snap.id, ...snap.data() });

async function list(name) {
  const snap = await getDocs(collection(db, name));
  return snap.docs.map(withId);
}

async function get(name, id) {
  const snap = await getDoc(doc(db, name, id));
  return snap.exists() ? withId(snap) : null;
}

const byText = (key) => (a, b) =>
  (a[key] || "").localeCompare(b[key] || "", "da", { sensitivity: "base" });

// Database "name" (or the old "fullName") -> app "fullName"
const person = (d) => {
  if (!d) return d;
  const { name, fullName, ...rest } = d;
  return { ...rest, fullName: name ?? fullName ?? "" };
};
// App "fullName" -> database "name"
const toDb = (data) => {
  const { fullName, ...rest } = data;
  return fullName === undefined ? rest : { ...rest, name: fullName };
};

// ---------- Clients ----------
export const listClients = async () => (await list("clients")).map(person).sort(byText("fullName"));
export const getClient = async (id) => person(await get("clients", id));
export const addClient = (data) =>
  addDoc(collection(db, "clients"), { ...toDb(data), createdAt: serverTimestamp() }).then((r) => r.id);
export const updateClient = (id, data) =>
  updateDoc(doc(db, "clients", id), { ...toDb(data), fullName: deleteField() });
export const deleteClient = (id) => deleteDoc(doc(db, "clients", id));

// ---------- Farmers ----------
export const listFarmers = async () => (await list("farmers")).map(person).sort(byText("company"));
export const getFarmer = async (id) => person(await get("farmers", id));
export const addFarmer = (data) =>
  addDoc(collection(db, "farmers"), { ...toDb(data), createdAt: serverTimestamp() }).then((r) => r.id);
export const updateFarmer = (id, data) =>
  updateDoc(doc(db, "farmers", id), { ...toDb(data), fullName: deleteField() });
export const deleteFarmer = (id) => deleteDoc(doc(db, "farmers", id));

// ---------- Categories ----------
export const listCategories = async () => (await list("categories")).sort(byText("name"));
export const addCategory = (name) => addDoc(collection(db, "categories"), { name }).then((r) => r.id);
export const deleteCategory = (id) => deleteDoc(doc(db, "categories", id));

// ---------- Units (only the extra ones; p/kg and p/pc are built in) ----------
export const listUnits = async () => (await list("units")).sort(byText("name"));
export const addUnit = (name) => addDoc(collection(db, "units"), { name }).then((r) => r.id);
export const deleteUnit = (id) => deleteDoc(doc(db, "units", id));

// ---------- Master lists (one per cycle) ----------
export const listMasterlists = async () =>
  (await list("masterlists")).sort((a, b) => (b.number || 0) - (a.number || 0));
export const getMasterlist = (id) => get("masterlists", id);

export async function createMasterlist({ month, year } = {}) {
  const all = await list("masterlists");
  const number = all.reduce((max, m) => Math.max(max, m.number || 0), 0) + 1;
  const now = new Date();
  const ref = doc(collection(db, "masterlists"));
  await setDoc(ref, {
    number,
    month: month || now.getMonth() + 1,
    year: year || now.getFullYear(),
    farmerLists: [{ farmerId: "", farmerName: "", products: [] }],
    merged: [],
    mergedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

export const updateMasterlist = (id, data) =>
  updateDoc(doc(db, "masterlists", id), { ...data, updatedAt: serverTimestamp() });
export const deleteMasterlist = (id) => deleteDoc(doc(db, "masterlists", id));

// ---------- Orders ----------
export const listOrders = () => list("orders");
export const getOrder = (id) => get("orders", id);
export async function listOrdersForClient(clientId) {
  const snap = await getDocs(query(collection(db, "orders"), where("clientId", "==", clientId)));
  return snap.docs.map(withId);
}
export async function listOrdersForCycle(year, month) {
  const snap = await getDocs(query(collection(db, "orders"),
    where("year", "==", year), where("month", "==", month)));
  return snap.docs.map(withId);
}
export async function listOrdersForMasterlist(masterlistId) {
  const snap = await getDocs(query(collection(db, "orders"), where("masterlistId", "==", masterlistId)));
  return snap.docs.map(withId);
}
export const addOrder = (data) =>
  addDoc(collection(db, "orders"), { ...data, createdAt: serverTimestamp() }).then((r) => r.id);
export const updateOrder = (id, data) => updateDoc(doc(db, "orders", id), data);
export const updateOrderNotes = (id, notes) => updateDoc(doc(db, "orders", id), { notes });
export const deleteOrder = (id) => deleteDoc(doc(db, "orders", id));
