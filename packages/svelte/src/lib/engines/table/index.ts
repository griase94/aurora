/**
 * The table engine: columns typed against their rows (`defineColumn`),
 * their resolved defaults and list roles (`resolveColumns`), cell text
 * (`formatCell`), row order (`sortRows`, `nextSort`), selection set math,
 * column widths (`sizerValues`, `growSizer`, `shareSpace`) and totals
 * (`totalsScope`, `tableTotals`, `groupRuns`, `groupTotals`, `totalCell`),
 * and exports (`tableMatrix`, `toCsv`).
 * Framework-free and server-safe; the DataTable component builds on it.
 *
 * Duration display: a `duration` column writes its values (whole minutes, or
 * seconds with `durationUnit: "second"`) in the column's `durationStyle`,
 * else the table's `FormatCellOptions.durationStyle`, else `clock`. No Table
 * component exists yet; a DataTable reads `useAurora().durationStyle` into
 * the options.
 *
 * Internal for now: no package subpath yet.
 */
export * from "./types.js";
export * from "./define-column.js";
export * from "./columns.js";
export * from "./format.js";
export * from "./sort.js";
export * from "./selection.js";
export * from "./widths.js";
export * from "./totals.js";
export * from "./matrix.js";
