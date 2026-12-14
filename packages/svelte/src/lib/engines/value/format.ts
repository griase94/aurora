/**
 * `formatValue` and `formatValueToParts`: one value in one `ValueFormat`, as
 * a string or as the runs a renderer sets one by one. Framework-free and
 * server-safe.
 *
 * Nothing is guessed: the caller passes the locale, and money needs a
 * currency from its format or the options. Every minus is the true minus
 * sign U+2212. Money goes through the money engine, which takes the minor
 * digits from Intl (JPY 0, KWD 3).
 */
import {
  CHANNEL_GAP,
  minorDigits,
  MINUS_SIGN,
  moneyParts,
  type MoneyParts,
} from "../money/format.js";
import type {
  FormatValueOptions,
  ValueFormat,
  ValueKind,
  ValueOf,
  ValuePart,
} from "./types.js";

/**
 * A kind the vocabulary names but this version cannot print yet. It is
 * thrown, never swallowed into a wrong string.
 */
export class ValueFormatNotWiredError extends Error {
  readonly kind: ValueKind;
  constructor(kind: ValueKind) {
    super(`formatValue: the "${kind}" format is not available yet.`);
    this.name = "ValueFormatNotWiredError";
    this.kind = kind;
  }
}

/** Money with no currency in its format and none in the options. */
export class MissingCurrencyError extends Error {
  constructor() {
    super(
      "formatValue: a money value needs a currency. Name it in the format " +
        '(`{ kind: "money", currency: "EUR" }`) or pass `currency` in ' +
        "the options; Aurora does not guess one.",
    );
    this.name = "MissingCurrencyError";
  }
}

type Sign = "auto" | "always" | "never";

// `negative` leaves negative zero unsigned; `exceptZero` signs every
// non-zero value and leaves zero alone.
const SIGN_DISPLAY = {
  auto: "negative",
  always: "exceptZero",
  never: "never",
} as const satisfies Record<Sign, Intl.NumberFormatOptions["signDisplay"]>;

const cache = new Map<string, Intl.NumberFormat>();
function numberFormat(
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, options);
    cache.set(key, f);
  }
  return f;
}

// Intl's own space before a currency or a percent sign; bidi marks stay.
const GAP_SPACE = /[\u0020\u00A0\u202F]/;

function numberParts(
  n: number,
  locale: string,
  options: Intl.NumberFormatOptions,
  channel: "ui" | "text",
): ValuePart[] {
  const parts = numberFormat(locale, options).formatToParts(n);
  return parts.map((p, i) => {
    if (p.type === "minusSign" || p.type === "exponentMinusSign")
      return { type: p.type, value: p.value.replace("-", MINUS_SIGN) };
    const next = parts[i + 1]?.type;
    const prev = parts[i - 1]?.type;
    if (
      channel === "ui" &&
      p.type === "literal" &&
      (next === "percentSign" ||
        next === "currency" ||
        prev === "percentSign" ||
        prev === "currency")
    )
      return {
        type: p.type,
        value: p.value.replace(GAP_SPACE, CHANNEL_GAP.ui),
      };
    return { type: p.type, value: p.value };
  });
}

/** The money engine's parts in reading order, as runs. */
function moneyRuns(p: MoneyParts): ValuePart[] {
  const runs: ValuePart[] = [];
  const push = (type: string, value: string) => {
    if (value) runs.push({ type, value });
  };
  const sign = () => {
    push(p.sign === "+" ? "plusSign" : "minusSign", p.sign);
    push("literal", p.afterSign);
  };
  const number = () => {
    push(
      p.whole === "NaN" ? "nan" : p.whole === "∞" ? "infinity" : "integer",
      p.whole,
    );
    push("decimal", p.decimal);
    push("fraction", p.fraction);
  };
  const currency = () => push("currency", p.currency);
  const gap = () => push("literal", p.gap);
  push("literal", p.prefix);
  if (p.currencyFirst) {
    if (p.signAfterCurrency) {
      currency();
      gap();
      sign();
    } else {
      sign();
      currency();
      gap();
    }
    number();
  } else {
    if (!p.signAfterCurrency) sign();
    number();
    gap();
    currency();
    if (p.signAfterCurrency) sign();
  }
  push("literal", p.suffix);
  return runs;
}

function moneyValueParts(
  minor: number,
  f: Extract<ValueFormat, { kind: "money" }>,
  o: FormatValueOptions,
): ValuePart[] {
  const currency = f.currency ?? o.currency;
  if (!currency) throw new MissingCurrencyError();
  const outflow = f.flow === "outflow";
  // An outflow is a magnitude with exactly one minus, whatever its sign.
  const amount = outflow ? -Math.abs(Math.round(minor)) : Math.round(minor);
  const sign: Sign = outflow ? "auto" : (f.sign ?? "auto");
  const channel = o.channel ?? "text";
  const major = amount / 10 ** minorDigits(currency, o.locale);
  // Below a thousand, compact notation would drop the minor digits
  // (−€0.4 for 40 cents): the standard form is already short there.
  if (f.notation === "compact" && Math.abs(major) >= 1000) {
    return numberParts(
      major,
      o.locale,
      {
        style: "currency",
        currency,
        notation: "compact",
        signDisplay: SIGN_DISPLAY[sign],
      },
      channel,
    );
  }
  return moneyRuns(
    moneyParts(amount, { locale: o.locale, currency, sign, channel }),
  );
}

function dateParts(
  date: string,
  f: Extract<ValueFormat, { kind: "date" }>,
  locale: string,
): ValuePart[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  // setUTCFullYear, not Date.UTC: Date.UTC reads years 0–99 as 1900–1999.
  const back = new Date(0);
  if (m) back.setUTCFullYear(+m[1]!, +m[2]! - 1, +m[3]!);
  const at = m ? back.getTime() : NaN;
  if (
    !m ||
    Number.isNaN(at) ||
    back.getUTCFullYear() !== +m[1]! ||
    back.getUTCMonth() !== +m[2]! - 1 ||
    back.getUTCDate() !== +m[3]!
  )
    throw new RangeError(
      `formatValue: "${date}" is not a calendar date (YYYY-MM-DD).`,
    );
  // A date has no zone: format it in UTC so no offset moves it a day.
  const parts = new Intl.DateTimeFormat(locale, {
    dateStyle: f.dateStyle ?? "medium",
    timeZone: "UTC",
  }).formatToParts(at);
  return parts.map((p) => ({ type: p.type, value: p.value }));
}

/**
 * One value in its format, as runs (`integer`, `decimal`, `fraction`,
 * `currency`, `percentSign`, `minusSign`, `literal`, a date's `day`,
 * `month`, `year`, …): for a renderer that sets the fraction smaller or the
 * currency apart. `formatValue` is these runs joined.
 *
 * Throws `MissingCurrencyError` for money without a currency,
 * `ValueFormatNotWiredError` for `duration`, and a `RangeError` for a date
 * that is not `YYYY-MM-DD`, and a `TypeError` without a locale or for a kind
 * the vocabulary does not name.
 */
export function formatValueToParts<F extends ValueFormat>(
  value: ValueOf<F>,
  format: F,
  options: FormatValueOptions,
): ValuePart[] {
  if (typeof options?.locale !== "string" || !options.locale)
    throw new TypeError(
      "formatValue: pass the locale (`{ locale }`); Aurora does not guess one.",
    );
  const { locale } = options;
  const channel = options.channel ?? "text";
  const f = format as ValueFormat;
  switch (f.kind) {
    case "number":
      // No signed zero unless the caller asks for a sign display.
      return numberParts(
        value as number,
        locale,
        { signDisplay: "negative", ...f.options },
        channel,
      );
    case "count":
      return numberParts(
        Math.round(value as number),
        locale,
        { maximumFractionDigits: 0, signDisplay: "negative" },
        channel,
      );
    case "percent": {
      const digits = f.fractionDigits ?? 0;
      return numberParts(
        value as number,
        locale,
        {
          style: "percent",
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
          signDisplay: "negative",
        },
        channel,
      );
    }
    case "ratio": {
      const count: Intl.NumberFormatOptions = {
        maximumFractionDigits: 0,
        signDisplay: "negative",
      };
      return [
        ...numberParts(Math.round(value as number), locale, count, channel),
        { type: "literal", value: "/" },
        ...numberParts(Math.round(f.total), locale, count, channel),
      ];
    }
    case "money":
      return moneyValueParts(value as number, f, options);
    case "date":
      return dateParts(value as string, f, locale);
    case "duration":
      throw new ValueFormatNotWiredError("duration");
    default:
      throw new TypeError(
        `formatValue: unknown format kind "${(f as { kind: unknown }).kind}".`,
      );
  }
}

/**
 * One value in its format, as one string:
 *
 * ```ts
 * formatValue(-129900, { kind: "money", currency: "JPY" }, { locale: "ja-JP" });
 * // "−￥129,900"
 * formatValue(0.25, { kind: "percent" }, { locale: "en" }); // "25%"
 * formatValue("2026-12-14", { kind: "date" }, { locale: "en-GB" });
 * // "14 Dec 2026"
 * ```
 */
export function formatValue<F extends ValueFormat>(
  value: ValueOf<F>,
  format: F,
  options: FormatValueOptions,
): string {
  return formatValueToParts(value, format, options)
    .map((p) => p.value)
    .join("");
}
