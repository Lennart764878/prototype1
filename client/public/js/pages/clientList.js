// Clients (list) 2.1
import { listClients } from "../data.js";
import { button } from "../ui.js";
import { contactList } from "./contactListBase.js";

export default async function clientList(_params, { navigate }) {
  const clients = await listClients();
  return {
    title: "Contact list",
    section: "contacts",
    parent: "#/contacts",
    body: contactList({
      items: clients,
      columns: [
        { key: "fullName", label: "Name", width: "1.3fr" },
        { key: "phone", label: "Phone", width: "0.8fr" },
        { key: "email", label: "E-mail", width: "1.4fr" }
      ],
      rowActions: (c) => [
        button("History", () => navigate(`#/clients/${c.id}/history`), { iconName: "history" }), // -> 3.22
        button("Edit", () => navigate(`#/clients/${c.id}/edit`), { iconName: "edit" })           // -> 2.11
      ],
      addHref: "#/clients/new",
      addLabel: "Add client",
      navigate,
      emptyText: "No clients yet. Press + to add one."
    })
  };
}
