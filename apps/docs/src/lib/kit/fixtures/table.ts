/**
 * Invented rows for the Table pages: a staff roster of one week, the hours
 * of that week, and a small ledger. Every name and amount is made up; the
 * areas are generic. Durations are whole minutes, money is integer cents.
 */
import type { Tone } from "@aurora/svelte/tone";

export type StaffRow = {
  id: string;
  name: string;
  role: string;
  area: string;
  status: { label: string; tone: Tone };
  /** Minutes worked this week. */
  minutes: number;
  /** Eligible for overtime. */
  overtime: boolean;
  note: string | null;
};

const ACTIVE = { label: "Active", tone: "success" } as const;
const LEAVE = { label: "On leave", tone: "neutral" } as const;
const ONBOARDING = { label: "Onboarding", tone: "info" } as const;
const BLOCKED = { label: "Blocked", tone: "critical" } as const;
const REVIEW = { label: "In review", tone: "warn" } as const;

export const STAFF: StaffRow[] = [
  {
    id: "s1",
    name: "Ada Brook",
    role: "Manager",
    area: "Floor",
    status: ACTIVE,
    minutes: 2_430,
    overtime: true,
    note: null,
  },
  {
    id: "s2",
    name: "Ben Ito",
    role: "Cook",
    area: "Kitchen",
    status: ACTIVE,
    minutes: 2_280,
    overtime: true,
    note: "Swaps Friday with Cleo",
  },
  {
    id: "s3",
    name: "Cleo Marsh",
    role: "Server",
    area: "Floor",
    status: ONBOARDING,
    minutes: 1_215,
    overtime: false,
    note: null,
  },
  {
    id: "s4",
    name: "Dov Laine",
    role: "Runner",
    area: "Floor",
    status: LEAVE,
    minutes: 0,
    overtime: false,
    note: "Back on the 3rd",
  },
  {
    id: "s5",
    name: "Evangelina Montgomery-Achterberg",
    role: "Bartender",
    area: "Bar",
    status: ACTIVE,
    minutes: 2_655,
    overtime: true,
    note: "Leads the late shift on weekends and trains new bar staff",
  },
  {
    id: "s6",
    name: "Finn Oduya",
    role: "Dishwasher",
    area: "Kitchen",
    status: REVIEW,
    minutes: 1_800,
    overtime: false,
    note: null,
  },
  {
    id: "s7",
    name: "Gia Park",
    role: "Host",
    area: "Floor",
    status: BLOCKED,
    minutes: 450,
    overtime: false,
    note: "Missing a signed contract",
  },
  {
    id: "s8",
    name: "Hal Quint",
    role: "Cook",
    area: "Kitchen",
    status: ACTIVE,
    minutes: 2_475,
    overtime: true,
    note: null,
  },
];

/** A duration in minutes as a clock reading: 450 is "7:30". */
export function clock(minutes: number): string {
  const sign = minutes < 0 ? "−" : "";
  const m = Math.abs(minutes);
  return `${sign}${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

export type LedgerRow = {
  id: string;
  date: string;
  text: string;
  /** Integer cents; null where nothing is booked. */
  cents: number | null;
  month: string;
};

export const LEDGER: LedgerRow[] = [
  {
    id: "l1",
    date: "2026-03-02",
    text: "Opening balance",
    cents: 1_254_000,
    month: "March",
  },
  {
    id: "l2",
    date: "2026-03-09",
    text: "Produce delivery",
    cents: -48_250,
    month: "March",
  },
  {
    id: "l3",
    date: "2026-03-17",
    text: "Card terminal fee",
    cents: -1_299,
    month: "March",
  },
  {
    id: "l4",
    date: "2026-03-28",
    text: "Refund, double charge",
    cents: 0,
    month: "March",
  },
  {
    id: "l5",
    date: "2026-04-01",
    text: "Catering, spring fair",
    cents: 312_480,
    month: "April",
  },
  {
    id: "l6",
    date: "2026-04-14",
    text: "Repairs, walk-in cooler",
    cents: -96_000,
    month: "April",
  },
  {
    id: "l7",
    date: "2026-04-30",
    text: "Pending invoice",
    cents: null,
    month: "April",
  },
];

/**
 * An amount in cents with two fraction digits, so every value of a column
 * stands on one ruler, and the true minus (U+2212). Without a currency the
 * plain number.
 */
export function figure(
  cents: number,
  { locale, currency }: { locale: string; currency?: string },
): string {
  const text = new Intl.NumberFormat(locale, {
    ...(currency ? { style: "currency", currency } : {}),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
  return text.replace("-", "−");
}
