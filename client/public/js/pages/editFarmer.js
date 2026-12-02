// Edit farmer 2.21 – like Edit contact, plus the company name.
import { getFarmer, addFarmer, updateFarmer, deleteFarmer } from "../data.js";
import { notice } from "../ui.js";
import { contactForm } from "./contactFormBase.js";

const FIELDS = [
  { key: "company", label: "Company name", required: true, autocomplete: "organization" },
  { key: "fullName", label: "Name", required: true, autocomplete: "name" },
  { key: "phone", label: "Phone", type: "tel", autocomplete: "tel", defaultValue: "+45 " },
  { key: "email", label: "E-mail", type: "email", autocomplete: "email" }
];

export default async function editFarmer({ id }, { back }) {
  const isNew = !id;
  const farmer = isNew ? {} : await getFarmer(id);
  const base = { title: isNew ? "Add Farmer" : "Edit Farmer", section: "contacts", parent: "#/farmers" };
  if (!farmer) return { ...base, body: notice("This farmer no longer exists.") };

  return {
    ...base,
    body: contactForm({
      fields: FIELDS,
      initial: farmer,
      isNew,
      onSave: (data) => (isNew ? addFarmer(data) : updateFarmer(id, data)),
      onDelete: () => deleteFarmer(id),
      onDone: () => back("#/farmers")
    })
  };
}
