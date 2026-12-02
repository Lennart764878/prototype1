// Shared edit/add form for Edit contact 2.11 and Edit farmer 2.21.
import { h, button, confirmButton, toast } from "../ui.js";

// fields: [{ key, label, type, required, autocomplete, defaultValue }]
// defaultValue is put in the box when it is empty (e.g. "+45 " for phone numbers).

// A phone box that only holds a country code ("+45") counts as empty.
const onlyCountryCode = (v) => /^\+\d{1,4}$/.test(v);
export function contactForm({ fields, initial, isNew, onSave, onDelete, onDone }) {
  const inputs = {};
  const errors = {};

  const rows = fields.map((f) => {
    const id = `field-${f.key}`;
    const input = h("input", {
      id, type: f.type || "text", class: "input", value: initial?.[f.key] || f.defaultValue || "",
      autocomplete: f.autocomplete || "off", required: f.required
    });
    const err = h("span", { class: "field-error", id: `${id}-err`, "aria-live": "polite" });
    input.setAttribute("aria-describedby", `${id}-err`);
    inputs[f.key] = input;
    errors[f.key] = err;
    return h("div", { class: "field" }, h("label", { for: id }, f.label), input, err);
  });

  const validate = () => {
    let ok = true;
    for (const f of fields) {
      let v = inputs[f.key].value.trim();
      if (f.type === "tel" && onlyCountryCode(v)) v = "";
      let msg = "";
      if (f.required && !v) msg = `${f.label} is required`;
      else if (v && f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = "This does not look like an e-mail address";
      else if (v && f.type === "tel" && !/^[+\d][\d\s-]{5,}$/.test(v)) msg = "Use digits only, e.g. +45 12 34 56 78";
      errors[f.key].textContent = msg;
      inputs[f.key].classList.toggle("invalid", !!msg);
      if (msg && ok) { inputs[f.key].focus(); ok = false; }
    }
    return ok;
  };

  const saveBtn = button(isNew ? "Add to database" : "Save changes", null, { type: "submit", iconName: "check" });

  const form = h("form", { class: "form-card", novalidate: true }, rows,
    h("div", { class: "form-actions" },
      saveBtn,
      !isNew && onDelete ? confirmButton("Delete", "Press again to delete", async () => {
        await onDelete();
        toast("Deleted");
        onDone();
      }, { iconName: "trash", extraClass: "danger" }) : null));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const data = {};
    for (const f of fields) {
      const v = inputs[f.key].value.trim();
      data[f.key] = f.type === "tel" && onlyCountryCode(v) ? "" : v;
    }
    saveBtn.disabled = true;
    saveBtn.querySelector("span").textContent = "Saving…";
    try {
      await onSave(data);
      toast(isNew ? "Added" : "Saved");
      onDone();
    } catch (err) {
      console.error(err);
      toast(err.code === "permission-denied" ? "Not allowed to save (permission denied)" : "Could not save – try again");
      saveBtn.disabled = false;
      saveBtn.querySelector("span").textContent = isNew ? "Add to database" : "Save changes";
    }
  });

  return h("div", { class: "form-page" }, form);
}
