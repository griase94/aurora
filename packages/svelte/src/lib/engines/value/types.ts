/**
 * The value-format vocabulary: how a number, an amount, a share, a duration
 * or a date reads on screen. One vocabulary for every component that shows a
 * value (a stat, a facts row, a chart axis, a table cell), so the same
 * figure prints the same way everywhere.
 */

/** The role of an amount: it sets the ink, and for `outflow` the sign. */
export type MoneyFlow = "inflow" | "outflow" | "net" | "neutral";

/** A calendar date without a time or a zone: `"2026-12-14"`. */
export type PlainDate = `${number}-${number}-${number}`;

/** How a value is formatted, by kind. */
export type ValueFormat =
  /** Any number, with the `Intl.NumberFormat` options given. */
  | { kind: "number"; options?: Intl.NumberFormatOptions }
  /** A whole count: grouped, no fraction. */
  | { kind: "count" }
  /** A share from 0 to 1, printed as a percentage (0.25 is 25 %). */
  | { kind: "percent"; fractionDigits?: number }
  /**
   * A count out of a total, printed language-neutral as `17/20`. A worded
   * form ("17 of 20") is a component's message, not the engine's.
   */
  | { kind: "ratio"; total: number }
  /**
   * An amount in integer minor units (cents; yen have none, dinar three).
   *
   * - `currency`: ISO 4217; without it the format's caller must pass one.
   * - `flow`: `outflow` prints the magnitude with exactly one minus and
   *   ignores `sign`; `inflow`, `net` and `neutral` (default) follow `sign`.
   * - `sign`: `auto` (default) a minus on negatives, `always` a sign on every
   *   non-zero amount, `never` the magnitude.
   * - `notation`: `standard` (default) or `compact` (€1.2M).
   */
  | {
      kind: "money";
      currency?: string;
      flow?: MoneyFlow;
      sign?: "auto" | "always" | "never";
      notation?: "standard" | "compact";
    }
  /** A duration in whole minutes. */
  | { kind: "duration"; style?: "units" | "clock" | "decimal" }
  /** A calendar date (`PlainDate`). */
  | { kind: "date"; dateStyle?: "short" | "medium" | "long" | "full" };

export type ValueKind = ValueFormat["kind"];

/** What a value of a given format is: a `PlainDate` for dates, else a number. */
export type ValueOf<F extends ValueFormat> = F extends { kind: "date" }
  ? PlainDate
  : number;

/**
 * A value together with its format, in one object: what a component takes
 * when the caller decides both (`{ kind: "money", value: 129900,
 * currency: "JPY" }`).
 */
export type DisplayValue = {
  [Kind in ValueKind]: Extract<ValueFormat, { kind: Kind }> & {
    value: ValueOf<Extract<ValueFormat, { kind: Kind }>>;
  };
}[ValueKind];

/** What `formatValue` needs besides the value: nothing is assumed. */
export interface FormatValueOptions {
  /** BCP 47 locale, from the app (the Aurora context). Required. */
  locale: string;
  /** ISO 4217 code money uses when its format names none. */
  currency?: string;
  /**
   * Where the string goes: `text` (default) keeps Intl's own space before a
   * currency or a percent sign; `ui` sets the kit's hairline there, as the
   * money engine does.
   */
  channel?: "ui" | "text";
}

/** One run of a formatted value, the shape of `Intl.NumberFormatPart`. */
export interface ValuePart {
  type: string;
  value: string;
}
