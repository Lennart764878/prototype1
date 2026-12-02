// Contacts menu 2.0
import { circleMenu } from "../ui.js";

export default async function contactsMenu() {
  return {
    title: "Contacts",
    section: "contacts",
    parent: "#/",
    body: circleMenu([
      { label: "Clients", sub: "People who order", icon: "person", href: "#/clients" },  // -> 2.1
      { label: "Farmers", sub: "Our growers", icon: "sprout", href: "#/farmers" }        // -> 2.2
    ])
  };
}
