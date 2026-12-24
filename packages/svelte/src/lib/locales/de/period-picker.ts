/** German pack of the period picker family. Voice: du-form, quiet, no exclamation marks. */
import type { PeriodPickerMessages } from "../../components/ui/period-picker/messages.js";

const PREVIOUS = {
  month: "Voriger Monat",
  quarter: "Voriges Quartal",
  year: "Voriges Jahr",
};
const NEXT = {
  month: "Nächster Monat",
  quarter: "Nächstes Quartal",
  year: "Nächstes Jahr",
};
const CHOOSE = {
  month: "Monat wählen",
  quarter: "Quartal wählen",
  year: "Jahr wählen",
};
const CURRENT = {
  month: "Dieser Monat",
  quarter: "Dieses Quartal",
  year: "Dieses Jahr",
};

export const periodPickerMessagesDe: PeriodPickerMessages = {
  previous: ({ unit }) => PREVIOUS[unit],
  next: ({ unit }) => NEXT[unit],
  choose: ({ unit }) => CHOOSE[unit],
  current: ({ unit }) => CURRENT[unit],
  quarter: ({ quarter, year }) => `Q${quarter} ${year}`,
  quarterShort: ({ quarter }) => `Q${quarter}`,
  withStatus: ({ period, status }) => `${period}, ${status}`,
};
