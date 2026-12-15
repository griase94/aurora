/**
 * Totals: which rows a total row covers (`totalsScope`), its values
 * (`tableTotals`), the runs of a grouped table and their totals
 * (`groupRuns`, `groupTotals`), and one total's text (`totalCell`).
 *
 * The engine returns scopes, never words: the component names the row
 * "Total" for scope `all` and "Page total" for `page` from its messages.
 */
import {
  formatColumnValue,
  type FormatCellOptions,
  type FormattedCell,
} from "./format.js";
import type { TableColumn } from "./types.js";

/** A total the server computed, by column id. */
export type ServerTotals<C extends string> = Partial<
  Record<C, number | string>
>;

export interface TotalsScopeOptions<C extends string> {
  /** `client`: every row is here. `server`: the server pages the rows. */
  readonly mode: "client" | "server";
  /** Server rows only: every matching row is loaded. */
  readonly allLoaded: boolean;
  readonly serverTotals?: ServerTotals<C>;
}

/** Where one column's total comes from and what it covers. */
export interface ColumnTotalPlan {
  readonly scope: "all" | "page";
  /** `rows`: the column's `total` over the loaded rows; `server`: given. */
  readonly source: "rows" | "server";
}

export interface TotalsPlan<C extends string> {
  /** Per column with a `total` or a server value. */
  readonly columns: Partial<Record<C, ColumnTotalPlan>>;
  /**
   * The row's scope: `all` ("Total") only when every totalled column covers
   * every matching row, else `page` ("Page total").
   */
  readonly scope: "all" | "page";
}

/**
 * What each column's total covers:
 *
 * - client rows: the column's `total` over every row, `all`;
 * - server rows, every matching row loaded: `total` over them, `all`;
 * - more rows match than are loaded, and the server gave a value for the
 *   column: the server's value, `all`;
 * - the same without a server value: `total` over the rows on screen,
 *   `page`.
 *
 * A server value wins over `total` whenever one is given. A table without
 * any total has scope `all`.
 */
export function totalsScope<T, C extends string>(
  columns: readonly TableColumn<T, C>[],
  { mode, allLoaded, serverTotals }: TotalsScopeOptions<NoInfer<C>>,
): TotalsPlan<C> {
  const plans: Partial<Record<C, ColumnTotalPlan>> = {};
  let scope: "all" | "page" = "all";
  const everyRow = mode === "client" || allLoaded;
  for (const column of columns) {
    const given = serverTotals?.[column.id];
    if (mode === "server" && given !== undefined)
      plans[column.id] = { scope: "all", source: "server" };
    else if (column.total) {
      const s = everyRow ? "all" : "page";
      plans[column.id] = { scope: s, source: "rows" };
      if (s === "page") scope = "page";
    }
  }
  return { columns: plans, scope };
}

export interface TableTotals<C extends string> extends TotalsPlan<C> {
  /** Each planned column's total: a value of its type, a text, or `null`. */
  readonly values: Partial<Record<C, unknown>>;
}

/** `totalsScope` with the values: `total({ rows, scope })` or the server's. */
export function tableTotals<T, C extends string>(
  columns: readonly TableColumn<T, C>[],
  rows: readonly T[],
  options: TotalsScopeOptions<NoInfer<C>>,
): TableTotals<C> {
  const plan = totalsScope(columns, options);
  const values: Partial<Record<C, unknown>> = {};
  for (const column of columns) {
    const p = plan.columns[column.id];
    if (!p) continue;
    values[column.id] =
      p.source === "server"
        ? options.serverTotals?.[column.id]
        : (column.total?.({ rows, scope: p.scope }) ?? null);
  }
  return { ...plan, values };
}

/** A contiguous run of rows of one group; `end` is exclusive. */
export interface GroupRun<G extends string = string> {
  readonly group: G;
  readonly start: number;
  readonly end: number;
}

/**
 * The contiguous runs of `rows` (already in their final order) by
 * `getGroup`. A group that appears twice apart makes two runs.
 */
export function groupRuns<T, G extends string>(
  rows: readonly T[],
  getGroup: (row: T) => G,
): GroupRun<G>[] {
  const runs: GroupRun<G>[] = [];
  let current: { group: G; start: number } | undefined;
  rows.forEach((row, i) => {
    const group = getGroup(row);
    if (current && current.group === group) return;
    if (current) runs.push({ ...current, end: i });
    current = { group, start: i };
  });
  if (current) runs.push({ ...current, end: rows.length });
  return runs;
}

export interface GroupTotals<
  G extends string,
  C extends string,
> extends GroupRun<G> {
  /**
   * The run may hold only part of its group: the group has another run, or
   * (server rows, not all loaded) the run touches the page's edge. Its
   * values are then the columns' `total` over the run's rows, never the
   * server's whole-group value; the component may mark the row.
   */
  readonly partial: boolean;
  readonly values: Partial<Record<C, unknown>>;
}

export interface GroupTotalsOptions<G extends string, C extends string> {
  /** A server's totals by group; used only for a run that is its whole group. */
  readonly serverTotals?: Partial<Record<G, ServerTotals<C>>>;
  /**
   * Every matching row is loaded. Default `true`; with `false` the first
   * and the last run may continue beyond the page and are `partial`.
   */
  readonly allLoaded?: boolean;
}

/**
 * Each run's totals: per column, the server's value for the group when one
 * is given and the run is the whole group, else the column's
 * `total({ rows: run, scope: "group" })`. Columns with neither have no
 * entry. See `GroupTotals.partial`.
 */
export function groupTotals<T, C extends string, G extends string>(
  columns: readonly TableColumn<T, C>[],
  rows: readonly T[],
  runs: readonly GroupRun<G>[],
  { serverTotals, allLoaded = true }: GroupTotalsOptions<G, NoInfer<C>> = {},
): GroupTotals<G, C>[] {
  const seen = new Map<G, number>();
  for (const run of runs) seen.set(run.group, (seen.get(run.group) ?? 0) + 1);
  return runs.map((run, index) => {
    const partial =
      seen.get(run.group)! > 1 ||
      (!allLoaded && (index === 0 || index === runs.length - 1));
    const slice = rows.slice(run.start, run.end);
    const given = partial ? undefined : serverTotals?.[run.group];
    const values: Partial<Record<C, unknown>> = {};
    for (const column of columns) {
      const server = given?.[column.id];
      if (server !== undefined) values[column.id] = server;
      else if (column.total)
        values[column.id] =
          column.total({ rows: slice, scope: "group" }) ?? null;
    }
    return { ...run, partial, values };
  });
}

/**
 * One total formatted like a cell of its column: a value of the column's
 * type through the column's text (`format` gets no row), a string as it is.
 * `null`, `undefined`, `""`, `NaN` and an Invalid Date are `empty`.
 */
export function totalCell<T>(
  column: TableColumn<T, string>,
  value: unknown,
  options: FormatCellOptions,
): FormattedCell {
  if (typeof value === "string" && value !== "")
    return { empty: false, value, text: value };
  return formatColumnValue(column, value, undefined, options);
}
