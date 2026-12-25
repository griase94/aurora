/** German pack of the period picker family. Voice: du-form, quiet, no exclamation marks. */
import type { PeriodPickerMessages } from "../../components/ui/period-picker/messages.js";

const PREVIOUS = {
  month: "Vorheriger Monat",
  quarter: "Vorheriges Quartal",
  year: "Vorheriges Jahr",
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

const TODAY = {
  month: "dieser Monat",
  quarter: "dieses Quartal",
  year: "dieses Jahr",
};

export const periodPickerMessagesDe: PeriodPickerMessages = {
  previous: ({ unit }) => PREVIOUS[unit],
  next: ({ unit }) => NEXT[unit],
  choose: ({ unit }) => CHOOSE[unit],
  current: ({ unit }) => CURRENT[unit],
  quarter: ({ quarter, year }) => `Q${quarter} ${year}`,
  quarterShort: ({ quarter }) => `Q${quarter}`,
  noEarlier: "Kein früherer Zeitraum",
  noLater: "Kein späterer Zeitraum",
  withToday: ({ period, unit }) => `${period}, ${TODAY[unit]}`,
  withStatus: ({ period, status }) => `${period}, ${status}`,
};
