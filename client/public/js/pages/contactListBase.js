// Shared list screen for Clients 2.1 and Farmers 2.2.
import { h, icon, iconButton, button, notice, toast } from "../ui.js";

// columns: [{ key, label }]
// rowActions(contact) -> array of buttons
export function contactList({ items, columns, rowActions, addHref, addLabel, navigate, emptyText }) {
  const checks = new Map(); // id -> checkbox

  const header = h("div", { class: "row head", role: "row" },
    h("span", { class: "cell check-cell", role: "columnheader" }, h("span", { class: "sr-only" }, "Selected")),
    columns.map((c) => h("span", { class: "cell", role: "columnheader" }, c.label)),
    h("span", { class: "cell actions", role: "columnheader" }, h("span", { class: "sr-only" }, "Actions")));

  const rows = items.map((item) => {
    const cb = h("input", { type: "checkbox", class: "check", "aria-label": `Select ${item.fullName || item.company || ""}` });
    checks.set(item.id, cb);
    return h("div", { class: "row", role: "row" },
      h("label", { class: "cell check-cell" }, cb),
      columns.map((c) => h("span", { class: "cell", role: "cell", "data-label": c.label }, item[c.key] || "")),
      h("span", { class: "cell actions" }, rowActions(item)));
  });

  const gridCols = `64px ${columns.map((c) => c.width || "1fr").join(" ")} auto`;

  // Select all toggles: if everything is already selected it clears the selection.
  const selectAllBtn = button("Select all", () => {
    const selectAll = ![...checks.values()].every((c) => c.checked);
    for (const c of checks.values()) c.checked = selectAll;
  }, { iconName: "check" });

  // Copy all: copies the e-mail addresses of the selected contacts
  // (or of everyone when nothing is selected), ready to paste into a mail.
  const copyAllBtn = button("Copy all", async () => {
    const selected = items.filter((i) => checks.get(i.id)?.checked);
    const source = selected.length ? selected : items;
    const emails = source.map((i) => i.email).filter(Boolean);
    if (!emails.length) return toast("No e-mail addresses to copy");
    try {
      await navigator.clipboard.writeText(emails.join("; "));
      toast(`Copied ${emails.length} e-mail address${emails.length === 1 ? "" : "es"}`);
    } catch {
      toast("Could not copy – your browser blocked the clipboard");
    }
  }, { iconName: "copy" });

  const toolbar = h("div", { class: "list-toolbar" },
    h("div"),
    h("a", { href: addHref, class: "icon-btn round", "aria-label": addLabel, title: addLabel }, icon("plus", 30)),
    h("div", { class: "toolbar-right" }, selectAllBtn, copyAllBtn));

  const table = h("div", { class: "table", role: "table", style: `--cols: ${gridCols}` }, header,
    rows.length ? rows : h("div", { class: "row empty" }, h("span", { class: "cell" }, emptyText)));

  return h("div", { class: "list-page" }, toolbar, table);
}
