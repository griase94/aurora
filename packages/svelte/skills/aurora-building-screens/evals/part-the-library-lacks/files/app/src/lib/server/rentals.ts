export interface Rental {
  id: string;
  boat: string;
  customer: string;
}

/** What the customer confirms at the counter. Amounts are whole cents. */
export interface Handover {
  dueBack: string;
  depositCents: number;
  remark: string;
  signature: string;
}

const RENTALS: Rental[] = [
  { id: "r-12", boat: "Canoe 4", customer: "Mira Sample" },
];
const handovers = new Map<string, Handover>();

export const findRental = (id: string) => RENTALS.find((r) => r.id === id);

export async function saveHandover(id: string, handover: Handover) {
  handovers.set(id, handover);
}
