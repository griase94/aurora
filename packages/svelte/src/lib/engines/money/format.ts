// moneyParts: one formatter, parts out.
//
// `formatMoney` (money.svelte) prints an amount as ONE string. A figure that is
// set in more than one run — split cents, a rolled digit column, a raised
// currency — needs the same string in PARTS, so every renderer agrees on the
// sign, the grouping, the gap and the currency position without re-deriving
// them. `moneyParts` is that source.
//
// The gap before the currency is Aurora's HAIRLINE by default: U+2009 THIN
// SPACE followed by U+2060 WORD JOINER (owner decision, 29.09: one
// rule for UI and charts alike, and the same hairline before %). The joiner
// keeps a line from ever breaking between the number and "€". Channels that
// must not carry an invisible joiner, or whose face cannot draw U+2009, ask
// for U+00A0 out loud with `channel: "text"`: plain-text mail parts, the
// clipboard, CSV, a WinAnsi PDF face. Nothing picks a channel silently.
// `formatMoney(x)` below is that string: `joinMoneyParts(moneyParts(x,
// { channel: "text" }))`, U+00A0 and all (format.test.ts holds it against
// Intl, and tests/unit/engines/golden.test.ts against main's de-DE output).
//
// Integer minor units in (the integer-cents rule: cents for EUR). The exponent comes from
// the currency itself, so JPY (0 digits) and KWD (3) are correct too.
// Every minus is the real MINUS SIGN U+2212, never the ASCII hyphen, so a
// column of signed amounts aligns plus against minus.
//
// The sign follows the PRINTED digits, not the raw input: an amount that
// rounds to zero (-49 cents shown `whole`) prints as zero does, "0 €",
// never "−0 €".
//
// Right-to-left locales: Intl wraps the figure in bidi marks (ar-EG
// "\u061C−\u200F٩٧٢٫٤٠\u00A0ج.م.\u200F", he-IL "\u200F\u200E−972.40\u00A0\u200F₪").
// They are kept, in `prefix`, `afterSign`, `suffix` and inside `gap`, so
// `joinMoneyParts` stays equal to Intl there too (format.test.ts has ar-EG,
// he-IL and fa-IR in its table). Only the space inside `gap` is replaced; a
// renderer that sets the runs separately should keep the marks as well; they
// are invisible in an LTR context.
import { DEV } from "esm-env";

export type MoneySign = "auto" | "always" | "never" | "plus";

/**
 * Aurora's hairline: U+2009 THIN SPACE + U+2060 WORD JOINER. The default gap
 * before € (and before %, for any formatter that prints one). About 0.18em in
 * Inter; the joiner is default-ignorable, so it draws nothing and only forbids
 * a line break.
 */
export const HAIRLINE = "\u2009\u2060" as const;
/** U+00A0 NO-BREAK SPACE: Intl's own gap, and the gap of the `text` channel. */
export const NBSP = "\u00A0" as const;
/** U+202F NARROW NO-BREAK SPACE. */
export const NNBSP = "\u202F" as const;

export type MoneyGap = typeof HAIRLINE | typeof NBSP | typeof NNBSP;

/**
 * Where the string is going.
 * - `ui` (default): anything the browser draws in the kit's face, charts
 *   included. Gap: the hairline.
 * - `text`: a channel that must not carry an invisible joiner or cannot draw
 *   U+2009: plain-text mail, the clipboard, CSV, a WinAnsi PDF face. Gap:
 *   U+00A0, exactly what Intl and `formatMoney` print.
 */
export type MoneyChannel = "ui" | "text";

export const CHANNEL_GAP: Readonly<Record<MoneyChannel, MoneyGap>> = {
  ui: HAIRLINE,
  text: NBSP,
};

/**
 * A string printed for the `ui` channel, moved to the `text` channel: every
 * hairline becomes U+00A0. For a copy handler or an export that only has the
 * string, not the amount.
 */
export function toTextChannel(s: string): string {
  return s.replaceAll(HAIRLINE, NBSP);
}

export interface MoneyPartsOptions {
  /**
   * `auto` minus on negatives only · `always` a sign on every non-zero value,
   * so zero prints „0,00 €" as `formatMoney(…, "always")` does ·
   * `never` no sign · `plus` the same as `always` (kept for callers that
   * name the plus they want).
   */
  sign?: MoneySign;
  /** Round to whole major units (axis ticks, scale ends): no decimal, no fraction. */
  whole?: boolean;
  /** ISO 4217 code. Default `EUR`. */
  currency?: string;
  /** BCP 47 locale. Default `de-DE`. */
  locale?: string;
  /**
   * The channel the string is for: `ui` (default) sets the hairline gap,
   * `text` sets U+00A0. See `MoneyChannel`.
   */
  channel?: MoneyChannel;
  /**
   * Sets the gap explicitly and wins over `channel`. Replaces only the space
   * the locale puts between number and currency; ignored where the locale
   * sets none (en-US `$12.50`, ja-JP `￥1,500`).
   */
  gap?: MoneyGap;
}

export interface MoneyParts {
  /** "", "−" (U+2212) or "+". */
  sign: string;
  /** Grouped major units: "1.299". */
  whole: string;
  /** Minor units: "50"; "" when `whole` or the currency has none. */
  fraction: string;
  /** "," / "."; "" when there is no fraction. */
  decimal: string;
  /**
   * The space between number and currency: the hairline by default, "" where
   * the locale has none. In RTL locales it can carry a bidi mark too (he-IL
   * "\u2009\u2060\u200F"); the gap choice replaces only its space.
   */
  gap: string;
  /** "€", "$", "CHF". */
  currency: string;
  /** true when the locale prints the currency before the number (en-US, de-CH). */
  currencyFirst: boolean;
  /**
   * true when the locale prints the sign AFTER the currency: de-CH
   * "CHF−972.40", nl-NL "€ −972,40". false for "−972,40 €" and "−$972.40".
   * Only meaningful when `sign` is non-empty.
   */
  signAfterCurrency: boolean;
  /**
   * Literals Intl sets before the first run, right after the sign, and after
   * the last run. In practice these are the bidi marks of RTL locales (ALM
   * U+061C, RLM U+200F, LRM U+200E); "" in every LTR locale.
   */
  prefix: string;
  afterSign: string;
  suffix: string;
}

export const MINUS_SIGN = "−";

const SIGN_DISPLAY: Record<
  MoneySign,
  "auto" | "always" | "never" | "exceptZero"
> = {
  auto: "auto",
  // Zero has no direction: one grammar with formatMoney, which maps
  // `always` to Intl's `exceptZero`.
  always: "exceptZero",
  never: "never",
  plus: "exceptZero",
};

// Module-level memo; an Intl.NumberFormat is expensive to build and these are
// keyed by every option that changes its output.
const cache = new Map<string, Intl.NumberFormat>();
function formatter(
  locale: string,
  currency: string,
  sign: MoneySign,
  whole: boolean,
): Intl.NumberFormat {
  const key = `${locale}|${currency}|${sign}|${whole ? 1 : 0}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      signDisplay: SIGN_DISPLAY[sign],
      ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
    });
    cache.set(key, f);
  }
  return f;
}

/** Minor-unit exponent of a currency: EUR 2, JPY 0, KWD 3. */
export function minorDigits(currency = "EUR", locale = "de-DE"): number {
  return (
    formatter(locale, currency, "auto", false).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

// The integer-cents rule keeps money in integer minor units. A fractional `minor` is a
// caller bug (a float that slipped through a division); it still prints,
// rounded by Intl, but development says so once per value. NaN and ±Infinity
// are a calculation bug upstream (0/0, a field read as undefined); they print
// as Intl prints them, "NaN €" and "∞ €", so the bug stays visible on screen
// and in mail instead of collapsing to a bare "€".
const warned = new Set<number>();
/** The figure Intl prints for NaN and ±Infinity: „NaN“, „∞“, „−∞“. */
function nonFinite(minor: number): string {
  if (Number.isNaN(minor)) return "NaN";
  return minor < 0 ? `${MINUS_SIGN}∞` : "∞";
}
function warnNonInteger(minor: number) {
  if (warned.has(minor) || warned.size > 50) return;
  warned.add(minor);
  console.warn(
    Number.isFinite(minor)
      ? `moneyParts: minor must be an integer number of minor units, got ${minor}. It prints rounded.`
      : `moneyParts: minor is not a finite number, got ${minor}; a calculation upstream failed. It prints as Intl does ("${nonFinite(minor)} €").`,
  );
}

// The locale's space inside a gap literal (Intl prints U+00A0; U+0020, U+202F
// and an already-set hairline are read too). Bidi marks around it stay.
const SPACE = /[\u0020\u00A0\u202F\u2009]+\u2060?/;

export function moneyParts(
  minor: number,
  o: MoneyPartsOptions = {},
): MoneyParts {
  const {
    sign = "auto",
    whole = false,
    currency = "EUR",
    locale = "de-DE",
    channel = "ui",
    gap = CHANNEL_GAP[channel],
  } = o;
  if (DEV && !Number.isInteger(minor)) warnNonInteger(minor);
  const digits = minorDigits(currency, locale);
  // An amount whose printed digits are all zero IS zero: -0, and whatever
  // rounds to zero (-49 cents shown `whole`, a stray -0.3 cent). Formatting
  // plain 0 then gives exactly what zero gets in every sign mode ("0 €",
  // unsigned in all of them) and in every locale, bidi marks included; clearing the
  // sign afterwards would leave an RTL locale's sign marks behind.
  const unit = whole ? 10 ** digits : 1;
  const major = Math.abs(minor) < unit / 2 ? 0 : minor / 10 ** digits;

  const out: MoneyParts = {
    sign: "",
    whole: "",
    fraction: "",
    decimal: "",
    gap: "",
    currency: "",
    currencyFirst: false,
    signAfterCurrency: false,
    prefix: "",
    afterSign: "",
    suffix: "",
  };
  const parts = formatter(locale, currency, sign, whole).formatToParts(major);
  const firstRun = parts.findIndex((p) => p.type !== "literal");
  const lastRun = parts.findLastIndex((p) => p.type !== "literal");
  let seenNumber = false;
  let seenCurrency = false;
  for (const [i, p] of parts.entries()) {
    switch (p.type) {
      case "minusSign":
      case "plusSign":
        out.sign = p.type === "minusSign" ? MINUS_SIGN : "+";
        out.signAfterCurrency = seenCurrency;
        break;
      // The figure's runs; `nan` and `infinity` are Intl's parts for NaN and
      // ±Infinity, so they land where the digits would.
      case "integer":
      case "group":
      case "nan":
      case "infinity":
        out.whole += p.value;
        seenNumber = true;
        break;
      case "decimal":
        out.decimal = p.value;
        break;
      case "fraction":
        out.fraction = p.value;
        break;
      case "currency":
        out.currency = p.value;
        out.currencyFirst = !seenNumber;
        seenCurrency = true;
        break;
      case "literal":
        // A currency pattern carries one gap between number and currency;
        // RTL locales add bidi marks around the figure and after the sign.
        if (i < firstRun) out.prefix += p.value;
        else if (i > lastRun) out.suffix += p.value;
        else if (/^(minus|plus)Sign$/.test(parts[i - 1]?.type ?? ""))
          out.afterSign += p.value;
        else out.gap += p.value.replace(SPACE, gap);
        break;
    }
  }
  return out;
}

/**
 * The one string the parts make, in the locale's order: the sign sits where
 * Intl put it (before the currency, or after it and its gap), and the gap
 * stays between currency and number. Equal to Intl's own `format()` with the
 * hyphen-minus read as U+2212: exactly on the `text` channel, and with Intl's
 * currency gap read as the hairline on `ui` (format.test.ts holds both
 * tables).
 */
export function joinMoneyParts(p: MoneyParts): string {
  const number = p.whole + p.decimal + p.fraction;
  const sign = p.sign + p.afterSign;
  let core: string;
  if (p.currencyFirst)
    core = p.signAfterCurrency
      ? p.currency + p.gap + sign + number
      : sign + p.currency + p.gap + number;
  // Currency last. A sign after the currency ("972,40 €−") is not a pattern
  // any CLDR locale uses for currency today; honour the flag anyway.
  else
    core = p.signAfterCurrency
      ? number + p.gap + p.currency + sign
      : sign + number + p.gap + p.currency;
  return p.prefix + core + p.suffix;
}

/**
 * An amount in minor units as a plain number, no currency: what `<Money>`
 * prints when neither it nor AuroraContext names a currency (a library does
 * not guess money). Two fraction digits, the locale's grouping, the true
 * minus (U+2212).
 */
export function formatPlainAmount(
  minor: number,
  { locale = "en", sign = "auto" }: { locale?: string; sign?: MoneySign } = {},
): string {
  const major = Math.round(minor) / 100;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: SIGN_DISPLAY[sign],
  })
    .format(Object.is(major, -0) ? 0 : major)
    .replace("-", MINUS_SIGN);
}

/** What `formatMoney` takes besides the amount; every field defaults as in `moneyParts`. */
export interface FormatMoneyOptions {
  /** `auto` (default), `always` (zero stays unsigned), `never`, `plus`. */
  sign?: MoneySign;
  /** ISO 4217 code. Default `EUR`. */
  currency?: string;
  /** BCP 47 locale. Default `de-DE`. */
  locale?: string;
  /** Default `text`: U+00A0 before the currency, as Intl prints it. */
  channel?: MoneyChannel;
  /** Round to whole major units. */
  whole?: boolean;
}

/**
 * One amount in integer minor units as ONE string, with the true
 * minus (U+2212): `formatMoney(-123456)` is „−1.234,56 €",
 * `formatMoney(-123456, { locale: "en-US", currency: "USD" })` „−$1,234.56".
 *
 * The amount is rounded to a whole minor unit first, so a stray fraction of a
 * cent prints like the cent it rounds to, and anything that rounds to zero
 * prints as zero, unsigned. The second argument may be just the sign, the
 * shape `<Money>`'s `formatMoney(cents, "always")` has always had.
 *
 * Framework-free and server-safe: mail, PDF and task texts print through it.
 */
export function formatMoney(
  minor: number,
  options: FormatMoneyOptions | MoneySign = {},
): string {
  const o: FormatMoneyOptions =
    typeof options === "string" ? { sign: options } : options;
  return joinMoneyParts(
    moneyParts(Math.round(minor), { ...o, channel: o.channel ?? "text" }),
  );
}
