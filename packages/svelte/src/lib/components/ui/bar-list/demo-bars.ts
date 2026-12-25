/** Invented sample data for the stories and the specimen of BarList. */
import type { Tone } from "../../../styles/tone.js";

export type DemoLang = "en" | "de";

/** Euros, written as the language writes them; whole ones unless `digits` says otherwise. */
export const euros = (lang: DemoLang, digits = 0): ((n: number) => string) => {
  const numbers = new Intl.NumberFormat(lang === "de" ? "de-DE" : "en", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return (n) => numbers.format(n);
};

export interface DemoBar {
  id: string;
  name: string;
  amount: number;
  detail?: string;
  tone?: Tone;
}

/** Results by area: two above zero, one of nothing, one below. */
export const AREAS: Record<DemoLang, DemoBar[]> = {
  en: [
    { id: "concerts", name: "Concerts", amount: 3180, detail: "14 bookings" },
    { id: "rentals", name: "Room rentals", amount: 860, detail: "9 bookings" },
    { id: "courses", name: "Courses", amount: 0, detail: "none" },
    {
      id: "workshops",
      name: "Workshops",
      amount: -1240,
      detail: "6 bookings",
    },
  ],
  de: [
    { id: "concerts", name: "Konzerte", amount: 3180, detail: "14 Buchungen" },
    {
      id: "rentals",
      name: "Raumvermietung",
      amount: 860,
      detail: "9 Buchungen",
    },
    { id: "courses", name: "Kurse", amount: 0, detail: "keine" },
    {
      id: "workshops",
      name: "Werkstätten",
      amount: -1240,
      detail: "6 Buchungen",
    },
  ],
};

/** The same areas a year before, on a smaller scale. */
export const AREAS_BEFORE: DemoBar[] = [
  { id: "concerts", name: "Concerts", amount: 1590 },
  { id: "rentals", name: "Room rentals", amount: 720 },
  { id: "courses", name: "Courses", amount: -310 },
  { id: "workshops", name: "Workshops", amount: -1860 },
];

/** Nothing below zero, each with its share. */
export const COSTS: Record<DemoLang, DemoBar[]> = {
  en: [
    { id: "rent", name: "Rent", amount: 9600, detail: "52%" },
    { id: "fees", name: "Artist fees", amount: 5200, detail: "28%" },
    { id: "print", name: "Printing", amount: 2400, detail: "13%" },
    { id: "other", name: "Other", amount: 1240, detail: "7%" },
  ],
  de: [
    { id: "rent", name: "Miete", amount: 9600, detail: "52 %" },
    { id: "fees", name: "Honorare", amount: 5200, detail: "28 %" },
    { id: "print", name: "Druck", amount: 2400, detail: "13 %" },
    { id: "other", name: "Sonstiges", amount: 1240, detail: "7 %" },
  ],
};

/** Two amounts whose difference is the answer. */
export const FLOWS: Record<DemoLang, DemoBar[]> = {
  en: [
    { id: "in", name: "Income", amount: 17240 },
    { id: "out", name: "Expenses", amount: 18440 },
  ],
  de: [
    { id: "in", name: "Einnahmen", amount: 17240 },
    { id: "out", name: "Ausgaben", amount: 18440 },
  ],
};
