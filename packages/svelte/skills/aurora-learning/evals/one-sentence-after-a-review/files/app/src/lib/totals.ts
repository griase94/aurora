export type Booking = {
  id: string;
  guest: string;
  arrival: string;
  amount: number;
  status: "booked" | "arrived" | "cancelled";
};

/** What the bookings of a month bring in, in cents. */
export function total(bookings: Booking[], month: string): number {
  return bookings
    .filter((b) => b.arrival.startsWith(month))
    .reduce((sum, b) => sum + b.amount, 0);
}
