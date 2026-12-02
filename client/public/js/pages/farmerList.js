// Farmers (list) 2.2 – like the client list, with the company name first.
import { listFarmers } from "../data.js";
import { button } from "../ui.js";
import { contactList } from "./contactListBase.js";

export default async function farmerList(_params, { navigate }) {
  const farmers = await listFarmers();
  return {
    title: "Farmer list",
    section: "contacts",
    parent: "#/contacts",
    body: contactList({
      items: farmers,
      columns: [
        { key: "company", label: "Company", width: "1.2fr" },
        { key: "fullName", label: "Name", width: "1.2fr" },
        { key: "phone", label: "Phone", width: "0.8fr" },
        { key: "email", label: "E-mail", width: "1.4fr" }
      ],
      rowActions: (f) => [
        button("Edit", () => navigate(`#/farmers/${f.id}/edit`), { iconName: "edit" }) // -> 2.21
      ],
      addHref: "#/farmers/new",
      addLabel: "Add farmer",
      navigate,
      emptyText: "No farmers yet. Press + to add one."
    })
  };
}
