/**
 * The table engine: columns typed against their rows (`defineColumn`),
 * their resolved defaults and list roles (`resolveColumns`), cell text
 * (`formatCell`), row order (`sortRows`, `nextSort`), selection set math,
 * column widths (`sizerValues`, `growSizer`, `shareSpace`) and totals
 * (`totalsScope`, `tableTotals`, `groupRuns`, `groupTotals`, `totalCell`).
 * Framework-free and server-safe; the DataTable component builds on it.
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
