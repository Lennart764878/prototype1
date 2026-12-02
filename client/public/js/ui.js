// Shared UI building blocks: element helper, icons, ring menu, dropdown, formatting.

// ---------- Element helper ----------
// h("div", { class: "x", onclick: fn }, child1, "text", [moreChildren])
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "class") {
      el.setAttribute("class", value);
    } else if (key === "value" && "value" in el) {
      el.value = value;
    } else if (key === "checked") {
      el.checked = !!value;
    } else {
      el.setAttribute(key, value === true ? "" : value);
    }
  }
  appendChildren(el, children);
  return el;
}

function appendChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

// ---------- Icons (inline SVG, drawn in currentColor = Soft gray) ----------
const ICONS = {
  home: '<path d="M4 13 L16 3 L28 13 M8 11 V28 H14 V19 H18 V28 H24 V11" />',
  person: '<circle cx="16" cy="9" r="5.5"/><path d="M5 29 C5 20 9.5 17 16 17 C22.5 17 27 20 27 29 Z"/>',
  grid: '<rect x="4" y="4" width="10" height="10"/><rect x="18" y="4" width="10" height="10"/><rect x="4" y="18" width="10" height="10"/><rect x="18" y="18" width="10" height="10"/>',
  back: '<path d="M26 16 H8 M15 8 L7 16 L15 24" />',
  plus: '<path d="M16 6 V26 M6 16 H26" />',
  trash: '<path d="M6 9 H26 M13 9 V5 H19 V9 M9 9 L10.5 28 H21.5 L23 9 M14 14 V23 M18 14 V23" />',
  download: '<path d="M16 4 V20 M9 13 L16 20 L23 13 M6 27 H26" />',
  arrowRight: '<path d="M6 16 H24 M17 8 L25 16 L17 24" />',
  edit: '<path d="M6 26 L7.5 20 L21 6.5 L25.5 11 L12 24.5 Z M18 9.5 L22.5 14" />',
  history: '<circle cx="16" cy="16" r="11"/><path d="M16 9 V16 L21 19" />',
  copy: '<rect x="10" y="10" width="16" height="17" rx="2"/><path d="M6 22 V5 H21" />',
  search: '<circle cx="14" cy="14" r="8"/><path d="M20 20 L27 27" />',
  reset: '<path d="M7 16 A9 9 0 1 0 10 9.5 M7 5 V11 H13" />',
  chevronDown: '<path d="M8 12 L16 20 L24 12" />',
  check: '<path d="M6 16 L13 23 L26 9" />',
  upload: '<path d="M16 21 V5 M9 12 L16 5 L23 12 M6 27 H26" />',
  sprout: '<path d="M16 28 V15 M16 15 C16 9 11 6 5 6 C5 12 9 15 16 15 Z M16 18 C16 12 21 9 27 9 C27 15 23 18 16 18 Z" />',
  leaf: '<path d="M6 26 C6 13 14 6 27 5 C27 18 20 26 7 26 Z M6 26 L19 13" />',
  list: '<path d="M12 8 H27 M12 16 H27 M12 24 H27 M5 8 H6 M5 16 H6 M5 24 H6" />',
  outbox: '<path d="M16 17 V4 M10 10 L16 4 L22 10 M4 19 L8 27 H24 L28 19 H21 L19 22 H13 L11 19 Z" />',
  inbox: '<path d="M16 4 V17 M10 11 L16 17 L22 11 M4 19 L8 27 H24 L28 19 H21 L19 22 H13 L11 19 Z" />'
};
const FILLED = new Set(["person", "grid"]);

export function icon(name, size = 28) {
  const filled = FILLED.has(name);
  const wrap = document.createElement("span");
  wrap.className = "icon";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML =
    `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="${filled ? "currentColor" : "none"}" ` +
    `stroke="currentColor" stroke-width="${filled ? 0 : 3}" stroke-linecap="round" stroke-linejoin="round">` +
    `${ICONS[name]}</svg>`;
  return wrap;
}

// Round icon button (used for +, merge, download, ...)
export function iconButton(name, label, onClick, { round = false, size = 28, extraClass = "" } = {}) {
  return h("button", {
    type: "button",
    class: `icon-btn ${round ? "round" : ""} ${extraClass}`.trim(),
    "aria-label": label,
    title: label,
    onclick: onClick
  }, icon(name, size));
}

// Text button with optional icon
export function button(text, onClick, { iconName, extraClass = "", type = "button" } = {}) {
  return h("button", { type, class: `btn ${extraClass}`.trim(), onclick: onClick },
    iconName ? icon(iconName, 24) : null, h("span", {}, text));
}

// ---------- Circle menu (spec 1.5 / 3.10) ----------
// One round button per page, with the page name in the middle. An optional icon
// above and sub text below the label (the label then sits a little above the centre).
// layout "row": circles side by side; "triangle": first circle on top, the others below it.
export function circleMenu(items, { layout = "row" } = {}) {
  return h("nav", { class: `circle-menu ${layout}`, "aria-label": "Menu" },
    items.map((it) => h("a", { href: it.href, class: "circle-btn" },
      it.icon ? h("span", { class: "circle-icon" }, icon(it.icon, 44)) : null,
      h("span", { class: "circle-label" }, it.label),
      it.sub ? h("span", { class: "circle-sub" }, it.sub) : null)));
}

// ---------- Dropdown with optional delete / add (spec 3.12) ----------
// options: () => [{ value, label, deletable }]
export function dropdown({ placeholder, getOptions, value = "", label = "", onSelect, onDelete, onAdd, addPlaceholder }) {
  let current = { value, label };
  const btnText = h("span", { class: "dd-text" }, label || placeholder);
  const trigger = h("button", { type: "button", class: "dd-trigger", "aria-haspopup": "listbox", "aria-expanded": "false" },
    btnText, icon("chevronDown", 22));
  const panel = h("div", { class: "dd-panel", role: "listbox", hidden: true });
  const root = h("div", { class: "dd" }, trigger, panel);

  const close = () => {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    document.removeEventListener("mousedown", outside, true);
  };
  const outside = (e) => { if (!root.contains(e.target)) close(); };

  const fill = () => {
    panel.replaceChildren();
    const opts = getOptions();
    if (!opts.length && !onAdd) panel.append(h("div", { class: "dd-empty" }, "Nothing to choose"));
    for (const opt of opts) {
      const row = h("div", { class: "dd-row" },
        h("button", {
          type: "button", class: "dd-option", role: "option",
          "aria-selected": String(opt.value === current.value),
          onclick: () => { setValue(opt.value, opt.label); close(); onSelect?.(opt.value, opt.label); trigger.focus(); }
        }, opt.label));
      if (onDelete && opt.deletable !== false) {
        row.append(iconButton("trash", `Delete ${opt.label}`, async (e) => {
          e.stopPropagation();
          await onDelete(opt.value, opt.label);
          if (current.value === opt.value) setValue("", "");
          fill();
        }, { size: 22, extraClass: "dd-delete" }));
      }
      panel.append(row);
    }
    if (onAdd) {
      const input = h("input", { type: "text", class: "dd-add", placeholder: addPlaceholder || "New…", "aria-label": addPlaceholder || "New entry" });
      input.addEventListener("keydown", async (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const text = input.value.trim();
          if (!text) return;
          const newValue = await onAdd(text);
          if (newValue !== undefined) {
            setValue(newValue, text);
            onSelect?.(newValue, text);
            close();
            trigger.focus();
          }
        } else if (e.key === "Escape") { close(); trigger.focus(); }
      });
      panel.append(input);
    }
  };

  const setValue = (v, l) => {
    current = { value: v, label: l };
    btnText.textContent = l || placeholder;
    trigger.classList.toggle("dd-placeholder", !l);
  };
  setValue(value, label);

  trigger.addEventListener("click", () => {
    if (!panel.hidden) return close();
    fill();
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    document.addEventListener("mousedown", outside, true);
  });
  root.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { close(); trigger.focus(); } });

  root.setValue = setValue;
  return root;
}

// ---------- Two-step confirm button (avoids browser dialogs) ----------
export function confirmButton(text, confirmText, onConfirm, opts = {}) {
  let armed = false;
  let timer;
  const b = button(text, async () => {
    if (!armed) {
      armed = true;
      b.querySelector("span").textContent = confirmText;
      b.classList.add("armed");
      timer = setTimeout(() => {
        armed = false;
        b.querySelector("span").textContent = text;
        b.classList.remove("armed");
      }, 4000);
      return;
    }
    clearTimeout(timer);
    await onConfirm();
  }, opts);
  return b;
}

// ---------- Units (spec 3.1: per kg and per piece are always there) ----------
export const FIXED_UNITS = ["p/kg", "p/pc"];
// "p/kg" -> "kg" (used after an amount, e.g. "2 kg")
export const unitShort = (u) => String(u || "").replace(/^p\//i, "");

// ---------- Formatting ----------
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

export const monthName = (m) => MONTHS[(m || 1) - 1] || "";
export const monthYear = (m, y) => `${monthName(m)} ${y}`;

// "Anna Birgitte Marie Larsen" -> "Anna B. M. Larsen" (spec 3.2)
export function shortName(full = "") {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(" ");
  const middle = parts.slice(1, -1).map((p) => p[0].toUpperCase() + ".");
  return [parts[0], ...middle, parts[parts.length - 1]].join(" ");
}

// Price with its unit, e.g. "25,00 kr. p/kg"
export const formatPriceUnit = (p, unit) => {
  const price = formatPrice(p);
  return price && unit ? `${price} ${unit}` : price;
};

export const formatPrice = (p) =>
  (p === "" || p === null || p === undefined || isNaN(Number(p)))
    ? ""
    : `${Number(p).toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;

// Accepts "12,50", "12.50", "12" -> 12.5 (or "" when empty/invalid)
export function parsePrice(text) {
  const clean = String(text).trim().replace(/\s|kr\.?/gi, "").replace(",", ".");
  if (!clean) return "";
  const n = Number(clean);
  return isNaN(n) ? "" : n;
}

// Amount for display: 2 -> "2" (old orders may still hold the amount as text).
// Whole-number checking of uploaded amounts is done by the server (OrderPdfReader.java).
export const formatAmount = (a) =>
  typeof a === "number" ? a.toLocaleString("da-DK", { maximumFractionDigits: 3 }) : String(a ?? "");

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function timestampMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (ts instanceof Date) return ts.getTime();
  return Number(ts) || 0;
}

// Small transient message at the bottom of the screen
export function toast(message) {
  let el = document.getElementById("toast");
  if (!el) {
    el = h("div", { id: "toast", role: "status", "aria-live": "polite" });
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}

// Empty-state / error panel
export const notice = (text) => h("div", { class: "notice" }, text);
