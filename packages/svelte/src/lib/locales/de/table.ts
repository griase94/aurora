/** German pack of the table family. Voice: du-form, quiet, no exclamation marks. */
import type { TableMessages } from "../../components/ui/table/messages.js";

export const tableMessagesDe: TableMessages = {
  sortedAscending: ({ column }) => `Sortiert nach ${column}, aufsteigend`,
  sortedDescending: ({ column }) => `Sortiert nach ${column}, absteigend`,
  total: "Summe",
  pageTotal: "Summe dieser Seite",
  empty: "Noch nichts hier",
  error: "Die Zeilen konnten nicht geladen werden",
};
