/** German pack of the global search family. Voice: du-form, quiet, no exclamation marks. */
import type { GlobalSearchMessages } from "../../components/ui/global-search/messages.js";

export const globalSearchMessagesDe: GlobalSearchMessages = {
  globalSearch: "Suche",
  globalSearchClear: "Leeren",
  globalSearchRecent: "Zuletzt",
  globalSearchForget: "Verlauf leeren",
  globalSearchCancel: "Abbrechen",
  globalSearchNone: ({ text }) => `Keine Treffer für „${text}“`,
  globalSearchFailed: "Die Suche hat nicht geklappt",
  globalSearchHits: ({ count }) => `${count} Treffer`,
  globalSearchShortcut: "Tastenkürzel:",
};
