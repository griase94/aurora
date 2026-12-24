/**
 * How MoneyRangeFacet writes and reads an amount: in the list format's
 * locale and currency, with the MoneyField's own operand reader, so
 * `1,250.50` typed in English and `1.250,50` typed in German are the same
 * number. An amount that could mean two (`1.250` in English, `0.250` in
 * German) is refused, not guessed.
 *
 * The rule for groups, in every locale: one to three digits that do not start
 * with a zero, then groups of exactly three, one mark throughout (India's
 * lakhs only where the locale writes them). Anything else with a group mark
 * is no amount.
 */
import {
  moneyConfig,
  readOperand,
  toMinor,
  type MoneyConfig,
} from "../money-field/money-expr.js";
import { moneyParts } from "../../../engines/money/format.js";
import { CENTS_LIMIT } from "../../../engines/query/limits.js";
import type { ListFormat } from "./list-format.js";

/** The mark in the field: the currency's symbol, on the side the locale writes it. */
export interface FacetMoneyMark {
  readonly text: string;
  readonly first: boolean;
}

export interface FacetMoney {
  /** None without a currency: the field holds a plain number. */
  readonly mark: FacetMoneyMark | undefined;
  /**
   * Minor units as the field writes them, without the symbol: `1,250.50`.
   * A fraction of a minor unit is rounded; a non-finite number is empty.
   */
  write(minor: number): string;
  /** `undefined` for an empty field, `null` for what is not one amount. */
  read(text: string): number | undefined | null;
}

/** `1 250`, `1'250`, `1’250`: whole units in threes, one kind of gap throughout. */
const GAP_GROUPED = /^[1-9]\d{0,2}([ '’])\d{3}(?:\1\d{3})*$/;

/** Characters without a width: some apps and Aurora's own amounts carry them. */
const NO_WIDTH = /[\u200b-\u200f\u2060\ufeff]/g;

/** The reader takes Western digits only, so the writer uses no others. */
const LATIN: Intl.NumberFormatOptions & { numberingSystem: "latn" } = {
  numberingSystem: "latn",
};

/** Digits grouped by `mark`: in threes, or in lakhs (`12,34,567`), never from a zero on. */
function isGrouped(digits: string, mark: string, lakh: boolean): boolean {
  const m = `\\${mark}`;
  return (
    new RegExp(`^[1-9]\\d{0,2}(${m}\\d{3})+$`).test(digits) ||
    (lakh && new RegExp(`^[1-9]\\d?(${m}\\d{2})*${m}\\d{3}$`).test(digits))
  );
}

/**
 * Every way the currency is commonly typed here, longest first: the symbol,
 * the narrow symbol (`$` for `US$`), both without an abbreviation's dot
 * (`kr` for `kr.`), and the code. Never another currency's own symbol.
 */
function currencyMarks(cfg: MoneyConfig): string[] {
  const narrow = new Intl.NumberFormat(cfg.locale, {
    style: "currency",
    currency: cfg.currency,
    currencyDisplay: "narrowSymbol",
  })
    .formatToParts(1)
    .find((p) => p.type === "currency")?.value;
  // Swiss francs are written with these two as often as by their code.
  const spoken = cfg.currency === "CHF" ? ["Fr.", "SFr."] : [];
  return [cfg.symbol, narrow ?? cfg.symbol, cfg.currency, ...spoken]
    // Some engines count a direction mark to an Arabic symbol; the text read
    // has none left.
    .map((mark) => mark.normalize("NFKC").replace(NO_WIDTH, "").toUpperCase())
    .flatMap((mark) => [mark, mark.replace(/\.$/, "")])
    .sort((a, b) => b.length - a.length);
}

/** What of a formatted amount is the figure, without symbol and spacing. */
const FIGURE_PARTS = new Set(["integer", "group", "decimal", "fraction"]);

function withoutCurrency(text: string, marks: readonly string[]): string {
  const upper = text.toUpperCase();
  for (const mark of marks) {
    if (upper.startsWith(mark)) return text.slice(mark.length).trim();
    if (upper.endsWith(mark)) return text.slice(0, -mark.length).trim();
  }
  return text;
}

export function facetMoney(
  f: Pick<ListFormat, "locale" | "currency">,
): FacetMoney {
  // Without a currency an amount has two decimals, as `formatPlainAmount` prints it.
  const base = moneyConfig({ locale: f.locale, currency: f.currency });
  // The marks of the currency's own format, which can differ from those of
  // a plain number (`1'250.50 CHF` beside `1 250,50` in French Switzerland).
  const style: Intl.NumberFormatOptions = f.currency
    ? { ...LATIN, style: "currency", currency: base.currency }
    : LATIN;
  const sample = new Intl.NumberFormat(f.locale, {
    ...style,
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).formatToParts(100000.5);
  const decimal =
    sample.find((p) => p.type === "decimal")?.value === "," ? "," : ".";
  const lakh = sample.filter((p) => p.type === "integer").length > 2;
  const cfg: MoneyConfig = {
    ...base,
    decimal,
    other: decimal === "," ? "." : ",",
  };
  const format = new Intl.NumberFormat(f.locale, {
    ...style,
    minimumFractionDigits: cfg.minor,
    maximumFractionDigits: cfg.minor,
  });
  const marks = f.currency ? currencyMarks(cfg) : [];
  return {
    mark: f.currency
      ? {
          text: cfg.symbol,
          first: moneyParts(0, { locale: f.locale, currency: f.currency })
            .currencyFirst,
        }
      : undefined,
    write(minor) {
      if (!Number.isFinite(minor)) return "";
      let m = BigInt(Math.round(minor));
      const sign = m < 0n ? "-" : "";
      if (m < 0n) m = -m;
      const unit = 10n ** BigInt(cfg.minor);
      // Intl groups the whole units; the fraction is set in exactly, never
      // through a float division.
      const fraction = (m % unit).toString().padStart(cfg.minor, "0");
      return (
        sign +
        format
          .formatToParts(Number(m / unit))
          .filter((p) => FIGURE_PARTS.has(p.type))
          .map((p) => (p.type === "fraction" ? fraction : p.value))
          .join("")
      );
    },
    read(text) {
      // `1250²` and `½`: normalising would turn the mark into a digit.
      if (/\p{No}/u.test(text)) return null;
      // NFKC: a half-width `¥` is the full-width one, a narrow space a space.
      const typed = text.normalize("NFKC").replace(NO_WIDTH, "").trim();
      if (!typed) return undefined;
      // `12,-` and `12.–`: no cents.
      let s = withoutCurrency(typed, marks).replace(/[.,][-–—]{1,2}$/, "");
      const mark = s.search(/[.,]/);
      const whole = mark < 0 ? s : s.slice(0, mark);
      if (GAP_GROUPED.test(whole))
        s = whole.replace(/\D/g, "") + s.slice(whole.length);
      // Any other gap (two cells of a table, a stray quote) is not one amount.
      if (/[\s'’]/.test(s)) return null;
      const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
      if (s.includes(".") && s.includes(",")) {
        // The reader drops every mark before the last one: `1.2,50` would
        // pass as 12,50 unless the groups are checked first.
        const group = s[last] === "," ? "." : ",";
        if (!isGrouped(s.slice(0, last), group, lakh)) return null;
      } else if (lakh && isGrouped(s, cfg.other, lakh)) {
        s = s.replaceAll(cfg.other, "");
      } else if (new RegExp(`^0\\d*(\\${cfg.other}\\d{3})+$`).test(s)) {
        // `0.250` in German: a quarter or a slip, never 250.
        return null;
      }
      const operand = readOperand(s, cfg);
      if (operand.kind !== "ok" || operand.decimals > cfg.minor) return null;
      const minor = Number(toMinor(operand.value, cfg.minor).minor);
      return minor <= CENTS_LIMIT ? minor : null;
    },
  };
}
