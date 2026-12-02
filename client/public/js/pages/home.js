// Homepage 1.0
import { circleMenu } from "../ui.js";

export default async function home() {
  return {
    title: "HOME",
    section: "home",
    hideBack: true,
    body: circleMenu([
      { label: "Contacts", sub: "Clients & farmers", icon: "person", href: "#/contacts" },   // -> 2.0
      { label: "Orderlists", sub: "Lists & orders", icon: "leaf", href: "#/orderlists" }    // -> 3.0
    ], { layout: "stacked" })   // Home: circles above each other; Contacts 2.0: side by side
  };
}
