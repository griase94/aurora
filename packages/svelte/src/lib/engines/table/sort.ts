/**
 * Row sorting: `compareValues` (one kind's order), `sortRows` (a table's
 * rows by its `SortState`) and `nextSort` (what a header press does).
 */
import type { SortState } from "../collection/index.js";
import { isEmptyValue } from "./format.js";
import type { ColumnKind, TableColumn } from "./types.js";

const collators = new Map<string | undefined, Intl.Collator>();

/**
 * The text collator for a locale: numeric (`Item 2` before `Item 10`),
 * cached per locale. `undefined` is the runtime's default locale.
 */
export function tableCollator(locale: string | undefined): Intl.Collator {
  let c = collators.get(locale);
  if (!c) {
    c = new Intl.Collator(locale, { numeric: true });
    collators.set(locale, c);
  }
  return c;
}

function epoch(v: unknown): number {
  return v instanceof Date ? v.getTime() : Date.parse(String(v));
}

/** The number a figure or an instant sorts by; `NaN` when it has none. */
function rank(value: unknown, kind: ColumnKind): number | undefined {
  if (kind === "number" || kind === "money" || kind === "duration")
    return Number(value);
  if (kind === "datetime") return epoch(value);
  return undefined;
}

function order(a: number | string, b: number | string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Ascending order of two non-empty values of one kind: `text`, `id` and
 * `status` by the collator; `number`, `money` and `duration` numerically;
 * `date` and `time` as their ISO strings; `datetime` by the instant;
 * `boolean` `false` before `true`. A value that is not a number (`NaN`,
 * an Invalid Date) has no order here: `sortRows` sorts it with the empty
 * values.
 */
export function compareValues(
  a: unknown,
  b: unknown,
  kind: ColumnKind,
  collator: Intl.Collator,
): number {
  switch (kind) {
    case "text":
    case "id":
    case "status":
      return collator.compare(String(a), String(b));
    case "number":
    case "money":
    case "duration":
      return order(Number(a), Number(b));
    case "date":
    case "time":
      return order(String(a), String(b));
    case "datetime":
      return order(epoch(a), epoch(b));
    case "boolean":
      return Number(Boolean(a)) - Number(Boolean(b));
  }
}

export interface SortRowsOptions<T> {
  /** The row's key: the last tie-break, so equal values keep one order. */
  getKey: (row: T) => string;
  /**
   * BCP 47 locale for the text collator, from the app; `undefined` is the
   * runtime's default.
   */
  locale: string | undefined;
}

/**
 * The rows in the order of `sort`, as a new array; the input is untouched.
 *
 * Empty values (`null`, `undefined`, `""`, and for figures and instants a
 * value that is not a number: `NaN`, an Invalid Date, an unparsable
 * string) sort last in both directions.
 * The column's `sortable.compare` replaces the kind's order. Ties fall to
 * the row key (ascending in both directions), then to the input order.
 * A `null` sort, or a sort on a column that is unknown or not sortable,
 * returns the input order: a stale URL never breaks the table.
 */
export function sortRows<T, C extends string>(
  rows: readonly T[],
  columns: readonly TableColumn<T, C>[],
  sort: SortState<NoInfer<C>>,
  { getKey, locale }: SortRowsOptions<T>,
): T[] {
  const column = sort && columns.find((c) => c.id === sort.key);
  if (!sort || !column?.sort) return rows.slice();
  const { compare } = column.sort;
  const collator = tableCollator(locale);
  const dir = sort.direction === "desc" ? -1 : 1;
  const cells = rows.map((row, index) => {
    const value = column.value(row);
    return {
      row,
      index,
      value,
      empty: isEmptyValue(value) || Number.isNaN(rank(value, column.kind)),
      key: getKey(row),
    };
  });
  cells.sort((x, y) => {
    if (x.empty !== y.empty) return x.empty ? 1 : -1;
    if (!x.empty) {
      const c = compare
        ? compare(x.value, y.value, x.row, y.row)
        : compareValues(x.value, y.value, column.kind, collator);
      if (c) return c * dir;
    }
    return order(x.key, y.key) || x.index - y.index;
  });
  return cells.map((c) => c.row);
}

/**
 * The sort after a press on a column's header. A new column starts in its
 * `sortable.first` direction (default `asc`); a press on the sorted column
 * flips the direction, every time: there is no unsorted step, so the order
 * on screen never jumps back to the load order by surprise. A column that
 * does not sort leaves the sort as it is.
 */
export function nextSort<T, C extends string>(
  current: SortState<C>,
  column: TableColumn<T, C>,
): SortState<C> {
  if (!column.sort) return current;
  if (current?.key !== column.id)
    return { key: column.id, direction: column.sort.first };
  return {
    key: column.id,
    direction: current.direction === "asc" ? "desc" : "asc",
  };
}
