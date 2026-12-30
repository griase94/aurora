/**
 * The global search family: the words of the search over a whole app. English
 * defaults; packs come through AuroraContext
 * (`useMessages(globalSearchMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface GlobalSearchMessages {
  /** The search's name and the field's placeholder, where the app gives neither. */
  globalSearch: string;
  /** The name of the button that empties the field. */
  globalSearchClear: string;
  /** The heading over the recent entries. */
  globalSearchRecent: string;
  /** The button that forgets the recent entries. */
  globalSearchForget: string;
  /** Leaves the phone's search. */
  globalSearchCancel: string;
  /** The line when nothing matches; announced too. */
  globalSearchNone: (p: { text: string }) => string;
  /** The line when the search failed and the app says no more; announced too. */
  globalSearchFailed: string;
  /** Announced once per answer: "1 result", "12 results". */
  globalSearchHits: (p: { n: number; count: string }) => string;
  /** Read with the field: how to get to it. The keys follow it. */
  globalSearchShortcut: string;
}

export const globalSearchMessagesEn: GlobalSearchMessages = {
  globalSearch: "Search",
  globalSearchClear: "Clear",
  globalSearchRecent: "Recent",
  globalSearchForget: "Clear recent",
  globalSearchCancel: "Cancel",
  globalSearchNone: ({ text }) => `No results for “${text}”`,
  globalSearchFailed: "Search failed",
  globalSearchHits: ({ n, count }) => (n === 1 ? "1 result" : `${count} results`),
  globalSearchShortcut: "Shortcut:",
};

/** The global search family: its name and English defaults. */
export const globalSearchMessages = /* @__PURE__ */ defineFamily("globalSearch", globalSearchMessagesEn);
