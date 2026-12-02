// Edit contact 2.11 – edits a client, or adds a new one when opened via "+".
import { getClient, addClient, updateClient, deleteClient } from "../data.js";
import { notice } from "../ui.js";
import { contactForm } from "./contactFormBase.js";

const FIELDS = [
  { key: "fullName", label: "Name", required: true, autocomplete: "name" },
  { key: "phone", label: "Phone", type: "tel", autocomplete: "tel", defaultValue: "+45 " },
  { key: "email", label: "E-mail", type: "email", autocomplete: "email" }
];

export default async function editClient({ id }, { back }) {
  const isNew = !id;
  const client = isNew ? {} : await getClient(id);
  const base = { title: isNew ? "Add Contact" : "Edit Contact", section: "contacts", parent: "#/clients" };
  if (!client) return { ...base, body: notice("This client no longer exists.") };

  return {
    ...base,
    body: contactForm({
      fields: FIELDS,
      initial: client,
      isNew,
      onSave: (data) => (isNew ? addClient(data) : updateClient(id, data)),
      onDelete: () => deleteClient(id),
      onDone: () => back("#/clients")
    })
  };
}
