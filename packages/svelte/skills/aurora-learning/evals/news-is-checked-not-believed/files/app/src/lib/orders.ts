export type Order = { customer: string; day: string; note: string };
export type Filters = { customer: string; from: string };

/** The orders that match the filters, the next day first. */
export function matching(orders: Order[], { customer, from }: Filters): Order[] {
  const wanted = customer.trim().toLowerCase();
  return orders
    .filter((o) => o.customer.toLowerCase().includes(wanted) && o.day >= from)
    .toSorted((a, b) => a.day.localeCompare(b.day));
}
