/**
 * The three forms a duration is written in, apart from the duration module so
 * the context (which needs only this) does not bundle the formatter and the
 * grammar. The one source for the context's default, the table engine and the
 * date engine.
 */

/**
 * `units`: "7 hr, 30 min"; `clock`: "7:30" (hours may pass 24);
 * `decimal`: hours with a decimal fraction, "7.5 hr".
 */
export type DurationStyle = "units" | "clock" | "decimal";

/**
 * The form a table column of durations uses when the app sets none: a
 * column of "7:30" lines up and reads like a ledger. A default only: a
 * caller with its own setting passes that style instead.
 */
export const DEFAULT_TABLE_DURATION_STYLE: DurationStyle = "clock";
