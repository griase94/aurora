/** German pack of the date range family. Voice: du-form, quiet, no exclamation marks. */
import type { DateRangeFieldMessages } from "../../components/ui/date-range-field/messages.js";

export const dateRangeFieldMessagesDe: DateRangeFieldMessages = {
  label: "Zeitraum",
  from: "Von",
  to: "Bis",
  start: "Beginn des Zeitraums",
  end: "Ende des Zeitraums",
  inside: "Im Zeitraum",
  beforeStart: (start) => `Das liegt vor dem Beginn am ${start}.`,
  presetGroup: "Häufige Zeiträume",
  presets: {
    "this-month": "Dieser Monat",
    "last-month": "Letzter Monat",
    "this-quarter": "Dieses Quartal",
    "last-quarter": "Letztes Quartal",
    "this-year": "Dieses Jahr",
    "last-year": "Letztes Jahr",
    "last-30-days": "Letzte 30 Tage",
    "next-30-days": "Nächste 30 Tage",
  },
  through: "bis",
};
