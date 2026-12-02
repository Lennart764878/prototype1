// App shell: sidebar, title box, back arrow and a small hash router.
import { h, icon, notice } from "./ui.js";

import home from "./pages/home.js";
import contactsMenu from "./pages/contactsMenu.js";
import orderlistMenu from "./pages/orderlistMenu.js";
import clientList from "./pages/clientList.js";
import editClient from "./pages/editClient.js";
import farmerList from "./pages/farmerList.js";
import editFarmer from "./pages/editFarmer.js";
import masterlists from "./pages/masterlists.js";
import masterlistOverview from "./pages/masterlistOverview.js";
import allOrders from "./pages/allOrders.js";
import orderOverview from "./pages/orderOverview.js";
import clientHistory from "./pages/clientHistory.js";
import cycleOverview from "./pages/cycleOverview.js";
import incoming from "./pages/incoming.js";
import { outgoingCurrent, incomingCurrent } from "./pages/currentCycle.js";

// pattern -> page. ":name" segments become params.
const ROUTES = [
  ["/", home],                                   // 1.0
  ["/contacts", contactsMenu],                   // 2.0
  ["/clients", clientList],                      // 2.1
  ["/clients/new", editClient],                  // 2.11 (add)
  ["/clients/:id/edit", editClient],             // 2.11 (edit)
  ["/clients/:id/history", clientHistory],       // 3.22
  ["/farmers", farmerList],                      // 2.2
  ["/farmers/new", editFarmer],                  // 2.21 (add)
  ["/farmers/:id/edit", editFarmer],             // 2.21 (edit)
  ["/orderlists", orderlistMenu],                // 3.0
  ["/outgoing", outgoingCurrent],                // 3.1 of the current cycle
  ["/masterlists/:id", masterlistOverview],      // 3.1 Outgoing
  ["/history", masterlists],                     // 3.12 MasterListHistory
  ["/masterlists", masterlists],                 // 3.12 (old link)
  ["/orders", allOrders],                        // 3.2
  ["/orders/:id", orderOverview],                // 3.21
  ["/cycles/:year/:month", cycleOverview],       // 3.23
  ["/incoming", incomingCurrent],                // 3.3 of the current cycle
  ["/masterlists/:id/incoming", incoming]        // 3.3 Incoming
];

function match(path) {
  const parts = path.split("/").filter(Boolean);
  for (const [pattern, page] of ROUTES) {
    const pp = pattern.split("/").filter(Boolean);
    if (pp.length !== parts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < pp.length; i++) {
      if (pp[i].startsWith(":")) params[pp[i].slice(1)] = decodeURIComponent(parts[i]);
      else if (pp[i] !== parts[i]) { ok = false; break; }
    }
    if (ok) return { page, params };
  }
  return null;
}

const currentPath = () => (location.hash.replace(/^#/, "") || "/").split("?")[0];
const currentQuery = () => new URLSearchParams(location.hash.split("?")[1] || "");

// ---------- Back-navigation history (spec 1.4) ----------
// We keep our own stack of visited screens so the back arrow knows whether
// there is a previous screen inside the app (and falls back to the parent page otherwise).
const STACK_KEY = "navStack";
const readStack = () => { try { return JSON.parse(sessionStorage.getItem(STACK_KEY)) || []; } catch { return []; } };
const writeStack = (s) => sessionStorage.setItem(STACK_KEY, JSON.stringify(s.slice(-100)));
let replacing = false;

function recordVisit(hash) {
  const stack = readStack();
  if (replacing) { stack[stack.length - 1] = hash; replacing = false; }
  else if (stack.length >= 2 && stack[stack.length - 2] === hash) stack.pop();   // went back
  else if (stack[stack.length - 1] !== hash) stack.push(hash);
  writeStack(stack);
}

export function navigate(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
export function replace(hash) {
  replacing = true;
  location.replace(hash);
}
// Change the current URL (e.g. search filters) without adding a history entry or re-rendering.
function setQuery(params) {
  const qs = new URLSearchParams(params).toString();
  const hash = "#" + currentPath() + (qs ? "?" + qs : "");
  history.replaceState(history.state, "", hash);
  const stack = readStack();
  stack[stack.length - 1] = hash;
  writeStack(stack);
}
function goBack(fallback) {
  const stack = readStack();
  if (stack.length > 1) history.back();
  else { writeStack([]); navigate(fallback || "#/"); }
}

// ---------- Shell ----------
const SECTIONS = [
  { key: "home", label: "Home", icon: "home", href: "#/" },
  { key: "contacts", label: "Contacts", icon: "person", href: "#/contacts" },
  { key: "orders", label: "Orderlists", icon: "grid", href: "#/orderlists" }
];

const focusStart = h("div", { id: "focus-start", tabindex: "-1" });
const sidebar = h("nav", { class: "sidebar", "aria-label": "Main" },
  SECTIONS.map((s) => h("a", { href: s.href, class: "side-btn", "data-key": s.key, "aria-label": s.label, title: s.label },
    h("span", { class: "tile" }, icon(s.icon, 28)))));
const titleText = h("h1", { class: "title-text" });
const backBtn = h("button", { type: "button", class: "back-btn", "aria-label": "Back", title: "Back" }, icon("back", 26));
const titleBox = h("div", { class: "title-box" }, titleText, backBtn);
const headerExtra = h("div", { class: "header-extra" });
const body = h("section", { class: "page-body" });
const main = h("main", { class: "content" }, h("header", { class: "page-header" }, titleBox, headerExtra), body);

document.getElementById("app").append(focusStart, h("div", { class: "shell" }, sidebar, main));

let fallbackBack = "#/";
let fixedBack = null;   // a page can make back always go to one place (view.backTo)
backBtn.addEventListener("click", () => (fixedBack ? navigate(fixedBack) : goBack(fallbackBack)));

let renderToken = 0;
let cleanup = null;

async function render() {
  const token = ++renderToken;
  const path = currentPath();
  const hash = "#" + path + (location.hash.includes("?") ? "?" + location.hash.split("?")[1] : "");
  recordVisit(hash);

  if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; }

  const found = match(path);
  body.replaceChildren(h("div", { class: "loading", role: "status" }, "Loading…"));
  headerExtra.replaceChildren();

  let view;
  try {
    if (!found) throw new Error("This page does not exist.");
    view = await found.page(found.params, { navigate, replace, back: goBack, setQuery, query: currentQuery() });
  } catch (err) {
    console.error(err);
    view = {
      title: "Error", section: "home",
      body: notice(friendlyError(err))
    };
  }
  if (token !== renderToken || !view) return;   // a newer navigation happened, or the page redirected

  document.title = `${view.title} – Interface`;
  titleText.textContent = view.title;
  // Back arrow: hidden on Home; keeps its space so the layout never moves (spec 3.7)
  const hideBack = !!view.hideBack;
  backBtn.classList.toggle("hidden", hideBack);
  backBtn.tabIndex = hideBack ? -1 : 0;
  backBtn.setAttribute("aria-hidden", String(hideBack));
  fallbackBack = view.parent || "#/";
  fixedBack = view.backTo || null;

  for (const a of sidebar.querySelectorAll(".side-btn")) {
    const active = a.dataset.key === view.section;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }

  headerExtra.replaceChildren(...(view.headerExtra ? [view.headerExtra].flat() : []));
  body.replaceChildren(...[view.body].flat());
  cleanup = view.cleanup || null;

  // Start keyboard navigation from the top (sidebar first, spec 2)
  focusStart.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function friendlyError(err) {
  const code = err && err.code;
  if (code === "permission-denied") {
    return "The database refused access (permission denied). Check the Firestore Security Rules for this project.";
  }
  if (code === "unavailable") return "Could not reach the database. Check your internet connection and try again.";
  return (err && err.message) || "Something went wrong.";
}

window.addEventListener("hashchange", render);
render();
