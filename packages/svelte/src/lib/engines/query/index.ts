/**
 * The list-query engine: the state, its URL codec, the token
 * recognisers, the German fold, the client matcher and paging. Framework-free
 * and server-safe, so the kit's controller and a consuming app's SQL runner
 * read one model. The kit's components and their
 * taste knobs stay in `$lib/components/ui/list-query`.
 *
 * Future package subpath `/query`.
 */
export * from "./types.js";
export * from "./codec.js";
export * from "./tokens.js";
export * from "./fold.js";
export * from "./fold-table.js";
export * from "./matcher.js";
export * from "./paging.js";
export * from "./columns.js";
