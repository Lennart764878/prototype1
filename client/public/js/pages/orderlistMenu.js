// Orderlist menu 3.0 – All orders on top, Outgoing and Incoming below it.
import { circleMenu } from "../ui.js";

export default async function orderlistMenu() {
  return {
    title: "Orderlists",
    section: "orders",
    parent: "#/",
    body: circleMenu([
      { label: "All orders", sub: "Every order", icon: "list", href: "#/orders" },        // -> 3.2
      { label: "Outgoing", sub: "This month's list", icon: "outbox", href: "#/outgoing" }, // -> 3.1 (current cycle)
      { label: "Incoming", sub: "Filled-in orders", icon: "inbox", href: "#/incoming" }   // -> 3.3 (current cycle)
    ], { layout: "triangle" })
  };
}
