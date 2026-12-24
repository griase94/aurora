/** Invented sample data for the stories and the specimens of the meter family. */
import type { Tone } from "../../../styles/tone.js";

export type DemoLang = "en" | "de";

/** Whole euros, written as the language writes them. */
export const euros = (lang: DemoLang): ((n: number) => string) => {
  const numbers = new Intl.NumberFormat(lang === "de" ? "de-DE" : "en", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
  return (n) => numbers.format(n);
};

export interface DemoPart {
  id: string;
  name: string;
  amount: number;
  tone?: Tone;
}

/** Fees by how they stand. What is settled stays ink; what waits for somebody has a tone. */
export const FEES: Record<DemoLang, DemoPart[]> = {
  en: [
    { id: "paid", name: "Paid", amount: 5240 },
    { id: "open", name: "Open", amount: 1860, tone: "open" },
    { id: "overdue", name: "Overdue", amount: 420, tone: "critical" },
  ],
  de: [
    { id: "paid", name: "Bezahlt", amount: 5240 },
    { id: "open", name: "Offen", amount: 1860, tone: "open" },
    { id: "overdue", name: "Überfällig", amount: 420, tone: "critical" },
  ],
};

/** Open invoices by age: no colour of their own, one part of nothing. */
export const AGES: Record<DemoLang, DemoPart[]> = {
  en: [
    { id: "30", name: "Up to 30 days", amount: 3180 },
    { id: "60", name: "31 to 60 days", amount: 1240 },
    { id: "90", name: "61 to 90 days", amount: 0 },
    { id: "older", name: "Older", amount: 35 },
  ],
  de: [
    { id: "30", name: "Bis 30 Tage", amount: 3180 },
    { id: "60", name: "31 bis 60 Tage", amount: 1240 },
    { id: "90", name: "61 bis 90 Tage", amount: 0 },
    { id: "older", name: "Älter", amount: 35 },
  ],
};
