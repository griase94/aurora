/**
 * The shared types of the Table family. The sort contract is the
 * collection engine's: `TableSort` is an alias of `SortState`, so `null`
 * (no sort) is included and a table's sort round-trips through the URL form
 * of every other sortable list.
 */
import type {
  SortDirection,
  SortState,
} from "../../../engines/collection/index.js";

export type { SortDirection };

/** The active sort of a table: a column and its direction, or `null`. */
export type TableSort<C extends string = string> = SortState<C>;

/** How a table is drawn: on its own surface (the card) or on the one around it. */
export type TableVariant = "surface" | "plain";

/** Where a column's content stands; numbers stand at the end. */
export type TableAlign = "start" | "center" | "end";

/** How a cell's text behaves when it is longer than its column. */
export type TableWrap = "wrap" | "truncate" | "nowrap";

/** The side a column stays at while the table scrolls sideways. */
export type TablePin = "start" | "end";

/** What a body shows: its rows, skeleton rows while the first data loads, or its empty row. */
export type TableBodyState = "ready" | "loading" | "empty";

/** What a totals footer sums: every matching row ("Total") or the rows on this page ("Page total"). */
export type TableFooterScope = "all" | "page";

/** Where a caption stands. */
export type TableCaptionSide = "top" | "bottom";

/**
 * What a column head declares for the cells of its column; a cell that
 * names the column inherits them, and its own prop wins.
 */
export interface TableColumnFacts {
  align?: TableAlign;
  numeric?: boolean;
  wrap?: TableWrap;
  pin?: TablePin;
}
