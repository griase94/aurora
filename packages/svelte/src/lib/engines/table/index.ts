/**
 * The table engine: columns typed against their rows (`defineColumn`),
 * their resolved defaults and list roles (`resolveColumns`), cell text
 * (`formatCell`), row order (`sortRows`, `nextSort`) and selection set math.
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
