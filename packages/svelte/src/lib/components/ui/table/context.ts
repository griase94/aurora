/**
 * What the parts of one table share: the root's registry of column facts
 * (a head declares them, a cell of its column inherits them), the sort and
 * the one status node that announces it, the bodies and their states, and
 * the words. A row tells its cells whether it is disabled; a footer tells
 * its row header which total it names.
 */
import { getContext, setContext } from "svelte";
import type { SortDirection } from "../../../engines/collection/index.js";
import type { CommonMessages } from "../_shared/common-messages.js";
import type { TableMessages } from "./messages.js";
import type {
  TableBodyState,
  TableColumnFacts,
  TableFooterScope,
  TableSort,
} from "./types.js";

/** The words of a table: its own family and the common words it uses. */
export type TableWords = TableMessages &
  Pick<CommonMessages, "loading" | "retry" | "noValue">;

export interface TableRootContext {
  /** The active sort. */
  readonly sort: TableSort;
  /** A head's sort button was pressed: the two-state cycle, then the announcement. */
  requestSort(column: string, label: string, first: SortDirection): void;
  /** Registers a head; returns its unregister. Reads stay live through `read`. */
  registerColumn(key: string, read: () => TableColumnFacts): () => void;
  /** The facts a head declared for `column`. */
  facts(column: string | undefined): TableColumnFacts | undefined;
  /** Every registered column's facts, in head order. */
  readonly columns: TableColumnFacts[];
  /** Registers a body; returns its key and its unregister. */
  registerBody(read: () => TableBodyState): {
    key: symbol;
    unregister: () => void;
  };
  /** The body that shows the failure row: the first without rows, while the table failed and shows none. */
  readonly failedBody: symbol | undefined;
  /** The failure, when the table has one. */
  readonly error: string | true | undefined;
  /** What the failure's retry button calls; no button without it. */
  readonly onRetry: (() => void) | undefined;
  readonly words: TableWords;
}

const ROOT = Symbol("aurora.table");
const ROW = Symbol("aurora.table.row");
const FOOTER = Symbol("aurora.table.footer");

export function setTableContext(ctx: TableRootContext): TableRootContext {
  return setContext(ROOT, ctx);
}

/** The root's context; a part outside a `Table.Root` gets an inert stand-in. */
export function useTable(): TableRootContext {
  return getContext<TableRootContext | undefined>(ROOT) ?? INERT;
}

export interface TableRowContext {
  readonly disabled: boolean;
}

export function setRowContext(ctx: TableRowContext): void {
  setContext(ROW, ctx);
}

export function useRow(): TableRowContext {
  return getContext<TableRowContext | undefined>(ROW) ?? { disabled: false };
}

export interface TableFooterContext {
  readonly scope: TableFooterScope;
}

export function setFooterContext(ctx: TableFooterContext): void {
  setContext(FOOTER, ctx);
}

export function useFooter(): TableFooterContext | undefined {
  return getContext<TableFooterContext | undefined>(FOOTER);
}

const INERT: TableRootContext = {
  sort: null,
  requestSort: () => {},
  registerColumn: () => () => {},
  facts: () => undefined,
  columns: [],
  registerBody: () => ({ key: Symbol(), unregister: () => {} }),
  failedBody: undefined,
  error: undefined,
  onRetry: undefined,
  words: {
    sortedAscending: ({ column }) => column,
    sortedDescending: ({ column }) => column,
    total: "",
    pageTotal: "",
    empty: "",
    error: "",
    loading: "",
    retry: "",
    noValue: "",
  },
};
