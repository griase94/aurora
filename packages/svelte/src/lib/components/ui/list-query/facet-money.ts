/**
 * How MoneyRangeFacet writes and reads an amount: in the list format's
 * locale and currency, with the MoneyField's own operand reader, so
 * `1,250.50` typed in English and `1.250,50` typed in German are the same
 * number. An amount that could mean two (`1.250` in English) is refused, not
 * guessed.
 */
import {
  formatAmountRaw,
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
  /** Minor units as the field writes them, without the symbol: `1,250.50`. */
  write(minor: number): string;
  /** `undefined` for an empty field, `null` for what is not one amount. */
  read(text: string): number | undefined | null;
}

/** `1 250`, `1'250`, `1’250`: a gap that only groups digits. */
const GROUP_GAPS = /(\d)[\s'’](?=\d{3}(?!\d))/g;

function withoutCurrency(text: string, cfg: MoneyConfig): string {
  for (const mark of [cfg.symbol, cfg.currency]) {
    if (text.toUpperCase().startsWith(mark.toUpperCase()))
      return text.slice(mark.length).trim();
    if (text.toUpperCase().endsWith(mark.toUpperCase()))
      return text.slice(0, -mark.length).trim();
  }
  return text;
}

export function facetMoney(
  f: Pick<ListFormat, "locale" | "currency">,
): FacetMoney {
  // Without a currency an amount has two decimals, as `formatPlainAmount` prints it.
  const cfg = moneyConfig({ locale: f.locale, currency: f.currency });
  return {
    mark: f.currency
      ? {
          text: cfg.symbol,
          first: moneyParts(0, { locale: f.locale, currency: f.currency })
            .currencyFirst,
        }
      : undefined,
    write: (minor) => formatAmountRaw(minor, cfg),
    read(text) {
      const typed = text.trim();
      if (!typed) return undefined;
      const s = (f.currency ? withoutCurrency(typed, cfg) : typed)
        .replace(/[.,]-{1,2}$/, "")
        .replace(GROUP_GAPS, "$1");
      const operand = readOperand(s, cfg);
      if (operand.kind !== "ok" || operand.decimals > cfg.minor) return null;
      const minor = Number(toMinor(operand.value, cfg.minor).minor);
      return Number.isSafeInteger(minor) ? minor : null;
    },
  };
}
