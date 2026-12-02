// Data layer used by every page. Uses the real Firestore database, or the local
// demo database (mockData.js) when the app is opened with ?demo in the URL,
// e.g. http://localhost:8000/?demo
import * as firestore from "./firestoreData.js";
import * as mock from "./mockData.js";

export const DEMO = new URLSearchParams(location.search).has("demo");
const impl = DEMO ? mock : firestore;

export const {
  listClients, getClient, addClient, updateClient, deleteClient,
  listFarmers, getFarmer, addFarmer, updateFarmer, deleteFarmer,
  listCategories, addCategory, deleteCategory,
  listUnits, addUnit, deleteUnit,
  listMasterlists, getMasterlist, createMasterlist, updateMasterlist, deleteMasterlist,
  listOrders, getOrder, listOrdersForClient, listOrdersForCycle, listOrdersForMasterlist,
  addOrder, updateOrder, updateOrderNotes, deleteOrder
} = impl;

// The master list of a cycle (month + year). When there are several, the newest one.
export async function findMasterlistForCycle(month, year) {
  const lists = await listMasterlists();   // newest number first
  return lists.find((m) => m.month === month && m.year === year) || null;
}
