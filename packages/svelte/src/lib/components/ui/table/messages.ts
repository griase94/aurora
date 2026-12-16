/**
 * The table family. English defaults; packs come through AuroraContext.
 * `loading`, `retry` and `noValue` are not keys of this family: they come
 * from the shared `common` family.
 */
import { defineFamily } from "../../../locales/types.js";

export interface TableMessages {
  /** Announced after a sort: "Sorted by Name, ascending". */
  sortedAscending: (args: { column: string }) => string;
  /** Announced after a sort: "Sorted by Name, descending". */
  sortedDescending: (args: { column: string }) => string;
  /** The row header of a footer that sums every matching row. */
  total: string;
  /** The row header of a footer that sums the rows of this page only. */
  pageTotal: string;
  /** What an empty body says when the caller passes no `empty`. */
  empty: string;
  /** The heading of the failure notice when `error` is `true` or a sentence. */
  error: string;
}

export const tableMessagesEn: TableMessages = {
  sortedAscending: ({ column }) => `Sorted by ${column}, ascending`,
  sortedDescending: ({ column }) => `Sorted by ${column}, descending`,
  total: "Total",
  pageTotal: "Page total",
  empty: "Nothing here yet",
  error: "The rows could not be loaded",
};

/** The table family: its name and English defaults. */
export const tableMessages = /* @__PURE__ */ defineFamily("table", tableMessagesEn);
