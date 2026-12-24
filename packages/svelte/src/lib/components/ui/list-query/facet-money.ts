/**
 * How MoneyRangeFacet writes and reads an amount: in the list format's
 * locale and currency, with the MoneyField's own operand reader, so
 * `1,250.50` typed in English and `1.250,50` typed in German are the same
 * number. An amount that could mean two (`1.250` in English) is refused, not
 * guessed.
 */
import {
  moneyConfig,
  readOperand,
  toMinor,
  type MoneyConfig,
} from "../money-field/money-expr.js";
import { moneyParts } from "../../../engines/money/format.js";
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

/** `1 250`, `1'250`, `1’250`: a gap that only groups digits. */
const GROUP_GAPS = /(\d)[\s'’](?=\d{3}(?!\d))/g;

/** The reader takes Western digits only, so the writer uses no others. */
const LATIN: Intl.NumberFormatOptions & { numberingSystem: "latn" } = {
  numberingSystem: "latn",
};

/** Digits grouped by `mark`: in threes, or in lakhs (`12,34,567`). */
function isGrouped(digits: string, mark: string, lakh: boolean): boolean {
  const m = `\\${mark}`;
  return (
    new RegExp(`^\\d{1,3}(${m}\\d{3})*$`).test(digits) ||
    (lakh && new RegExp(`^\\d{1,2}(${m}\\d{2})*${m}\\d{3}$`).test(digits))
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
  return [cfg.symbol, narrow ?? cfg.symbol, cfg.currency]
    .map((mark) => mark.normalize("NFKC").toUpperCase())
    .flatMap((mark) => [mark, mark.replace(/\.$/, "")])
    .sort((a, b) => b.length - a.length);
}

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
  const sample = new Intl.NumberFormat(f.locale, LATIN).formatToParts(100000.5);
  const decimal =
    sample.find((p) => p.type === "decimal")?.value === "," ? "," : ".";
  const lakh = sample.filter((p) => p.type === "integer").length > 2;
  const cfg: MoneyConfig = {
    ...base,
    decimal,
    other: decimal === "," ? "." : ",",
  };
  const format = new Intl.NumberFormat(f.locale, {
    ...LATIN,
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
          .map((p) => (p.type === "fraction" ? fraction : p.value))
          .join("")
      );
    },
    read(text) {
      // NFKC: a half-width `¥` is the full-width one, a narrow space a space.
      const typed = text.normalize("NFKC").trim();
      if (!typed) return undefined;
      let s = withoutCurrency(typed, marks)
        .replace(/[.,]-{1,2}$/, "")
        .replace(GROUP_GAPS, "$1");
      const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
      if (s.includes(".") && s.includes(",")) {
        // The reader drops every mark before the last one: `1.2,50` would
        // pass as 12,50 unless the groups are checked first.
        const group = s[last] === "," ? "." : ",";
        if (!isGrouped(s.slice(0, last), group, lakh)) return null;
      } else if (lakh && isGrouped(s, cfg.other, lakh)) {
        s = s.replaceAll(cfg.other, "");
      }
      const operand = readOperand(s, cfg);
      if (operand.kind !== "ok" || operand.decimals > cfg.minor) return null;
      const minor = Number(toMinor(operand.value, cfg.minor).minor);
      return Number.isSafeInteger(minor) ? minor : null;
    },
  };
}
