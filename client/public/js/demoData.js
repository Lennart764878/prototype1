// Sample data used by demo mode (mockData.js) and by seed.html.
export const CLIENTS = [
  { fullName: "Anna Birgitte Larsen", phone: "21 34 56 78", email: "anna.larsen@example.com" },
  { fullName: "Bent Holm", phone: "22 45 67 89", email: "bent.holm@example.com" },
  { fullName: "Karen Margrethe Sofie Nielsen", phone: "23 56 78 90", email: "karen.nielsen@example.com" },
  { fullName: "Jens Peter Madsen", phone: "24 67 89 01", email: "jens.madsen@example.com" }
];
export const FARMERS = [
  { company: "Solmarken Gård", fullName: "Ole Sørensen", phone: "40 11 22 33", email: "ole@solmarken.example" },
  { company: "Bakkely Frugt", fullName: "Mette Jensen", phone: "40 22 33 44", email: "mette@bakkely.example" },
  { company: "Engholm Mejeri", fullName: "Lars Engholm", phone: "40 33 44 55", email: "lars@engholm.example" }
];
export const CATEGORIES = ["Vegetables", "Fruit", "Dairy", "Eggs"];
export const PRODUCTS = [
  ["Carrots 1 kg", "Solmarken Gård"], ["Potatoes 2 kg", "Solmarken Gård"], ["Kale", "Solmarken Gård"],
  ["Apples 1 kg", "Bakkely Frugt"], ["Pears 1 kg", "Bakkely Frugt"],
  ["Milk 1 l", "Engholm Mejeri"], ["Butter 250 g", "Engholm Mejeri"], ["Eggs 10 pcs", "Engholm Mejeri"]
];

// Orders for the last three months; clientIds[i] belongs to CLIENTS[i].
export function demoOrders(clientIds, now = new Date()) {
  const orders = [];
  for (let back = 0; back < 3; back++) {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    for (let i = 0; i < CLIENTS.length; i++) {
      if ((i + back) % 4 === 3) continue; // not everyone orders every month
      const items = PRODUCTS.filter((_, j) => (j + i + back) % 3 === 0)
        .map(([productName, producer], j) => ({ productName, producer, amount: 1 + ((i + j + back) % 3) }));
      orders.push({
        clientId: clientIds[i], clientName: CLIENTS[i].fullName,
        month: d.getMonth() + 1, year: d.getFullYear(), notes: "", items
      });
    }
  }
  return orders;
}
