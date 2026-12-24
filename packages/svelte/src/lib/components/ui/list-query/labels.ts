/**
 * How a filter reads in words: on its trigger ("Status: Open, Checked"), as a
 * removable chip, in the phone summary line ("Open · Member · 2026") and in
 * an accessible name. One place, so the trigger, the chip and the sheet never
 * describe the same filter in three ways.
 *
 * Every helper that says something takes a `ListFormat` last (the list
 * family's words, the locale, the currency; `useListFormat()` in a
 * component) and speaks English without one. Amounts go through the money
 * engine (integer cents); a day is written in the locale's numeric form
 * (de-DE `31.10.2026`), a whole month by name ("October 2026"), a whole year
 * as the year.
 */

import {
  formatMoney,
  formatPlainAmount,
  type MoneySign,
} from "../../../engines/money/format.js";
import { activeFilterCount } from "../../../engines/query/codec.js";
import type {
  FacetDef,
  FacetOption,
  FacetValue,
  ListQueryDef,
  ListQueryState,
} from "../../../engines/query/types.js";
import { LIST_FORMAT_EN, type ListFormat } from "./list-format.js";
import { nounForms, type ListNoun } from "./messages.js";

export { LIST_FORMAT_EN, type ListFormat } from "./list-format.js";

/** Option labels a facet knows: its own, or the runtime ones a page passes. */
export type FacetOptionsByKey = Readonly<
  Record<string, readonly FacetOption[] | undefined>
>;

const dayFormats = new Map<string, Intl.DateTimeFormat>();
const monthFormats = new Map<string, Intl.DateTimeFormat>();

function cached(
  cache: Map<string, Intl.DateTimeFormat>,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  let f = cache.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    cache.set(locale, f);
  }
  return f;
}

function utcDay(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d));
}

/** `2026-10-31` in the locale's numeric form: de-DE `31.10.2026`, en `10/31/2026`. */
export function formatIsoDay(iso: string, locale = LIST_FORMAT_EN.locale): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return cached(dayFormats, locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(utcDay(y, m, d));
}

function lastDay(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * A date range in the shortest honest words: one day, a whole month, a
 * quarter or a half year by name, a whole year, open on one side ("from
 * 10/1/2026", "up to 10/31/2026"), or both ends.
 */
export function formatDateRange(
  von?: string,
  bis?: string,
  f: ListFormat = LIST_FORMAT_EN,
): string {
  const t = f.messages;
  const day = (iso: string) => formatIsoDay(iso, f.locale);
  if (von && bis) {
    if (von === bis) return day(von);
    const [vy, vm, vd] = von.split("-").map(Number) as [number, number, number];
    const [by, bm, bd] = bis.split("-").map(Number) as [number, number, number];
    if (vy === by && vd === 1 && bd === lastDay(by, bm)) {
      if (vm === 1 && bm === 12) return String(vy);
      if (vm === bm)
        return cached(monthFormats, f.locale, { month: "long", year: "numeric" }).format(
          utcDay(vy, vm, 1),
        );
      // A quarter or a half year reads as its name, the way a treasurer
      // says it.
      if ((vm - 1) % 3 === 0 && bm === vm + 2) return t.quarter({ q: (vm + 2) / 3, year: vy });
      if ((vm === 1 && bm === 6) || (vm === 7 && bm === 12)) {
        return t.halfYear({ h: vm === 1 ? 1 : 2, year: vy });
      }
    }
    return `${day(von)} – ${day(bis)}`;
  }
  if (von) return t.rangeFrom(day(von));
  if (bis) return t.rangeTo(day(bis));
  return "";
}

/** One amount in the format's locale and currency, or a plain number without a currency. */
export function formatListAmount(
  cents: number,
  f: ListFormat = LIST_FORMAT_EN,
  sign: MoneySign = "auto",
): string {
  return f.currency
    ? formatMoney(cents, { locale: f.locale, currency: f.currency, sign })
    : formatPlainAmount(cents, { locale: f.locale, sign });
}

/** A money range: "12.50", "from 50.00", "up to 100.00", "50.00 – 100.00". */
export function formatMoneyRange(
  min?: number,
  max?: number,
  f: ListFormat = LIST_FORMAT_EN,
): string {
  const t = f.messages;
  const amount = (c: number) => formatListAmount(c, f);
  if (min !== undefined && max !== undefined) {
    if (min === max) return amount(min);
    return `${amount(min)} – ${amount(max)}`;
  }
  if (min !== undefined) return t.rangeFrom(amount(min));
  if (max !== undefined) return t.rangeTo(amount(max));
  return "";
}

/**
 * A figure is never cut: a range of large amounts or dates wraps where a name
 * may end in an ellipsis. A figure has at least as many digits as letters
 * ("from $1,234.50", "5 Oct 2026"), a currency code (`CHF`, `CFPF`) not
 * counted; a list of picked years is none.
 */
export function isFigure(text: string): boolean {
  const digits = text.match(/\p{Nd}/gu)?.length ?? 0;
  const letters =
    text.replace(/(?<!\p{L})\p{Lu}{2,4}(?!\p{L})/gu, "").match(/\p{L}/gu)
      ?.length ?? 0;
  return digits > 0 && digits >= letters && !/^\d+(, \d+)+$/.test(text);
}

function optionsOf(
  facet: FacetDef,
  options: FacetOptionsByKey,
): readonly FacetOption[] {
  const given = options[facet.key];
  if (given) return given;
  if (facet.kind === "enum" && facet.options !== "runtime")
    return facet.options;
  return [];
}

function labelFor(
  value: string,
  facet: FacetDef,
  options: FacetOptionsByKey,
): string {
  return (
    optionsOf(facet, options).find((o) => o.value === value)?.label ?? value
  );
}

/**
 * The value half of a filter's words, without the facet label: "Open,
 * Checked", "from 50.00", "October 2026". A flag has no value half (its
 * label is the whole statement), so it returns "".
 */
export function facetValueLabel(
  facet: FacetDef,
  value: FacetValue,
  options: FacetOptionsByKey = {},
  f: ListFormat = LIST_FORMAT_EN,
): string {
  switch (value.kind) {
    case "enum":
      return value.values.map((v) => labelFor(v, facet, options)).join(", ");
    case "entity":
      return value.ids.map((v) => labelFor(v, facet, options)).join(", ");
    case "money-range":
      return formatMoneyRange(value.min, value.max, f);
    case "date-range":
      return formatDateRange(value.von, value.bis, f);
    case "flag":
      return "";
  }
}

/** "Status: Open, Checked"; a flag reads as its label alone ("Receipt missing"). */
export function facetChipLabel(
  facet: FacetDef,
  value: FacetValue,
  options: FacetOptionsByKey = {},
  f: ListFormat = LIST_FORMAT_EN,
): string {
  const v = facetValueLabel(facet, value, options, f);
  return v ? f.messages.labelled({ label: facet.label, value: v }) : facet.label;
}

export interface ActiveFilterItem {
  /** The facet key, or `q` for the search term. */
  key: string;
  label: string;
  /** The value's words; empty for a flag, whose label is the statement. */
  value: string;
  /** The whole statement, for an accessible name or a tooltip. */
  full: string;
  /**
   * A flag facet ("Receipt missing"): its chip and its summary are the
   * label alone. Keyed on the facet's kind, never on a value's words: an
   * enum with the options "yes" and "no" is no flag.
   */
  flag?: true;
}

/**
 * Every active filter as a chip, in the preset's facet order (never the order
 * they were set, so nothing jumps), the search term first when there is one.
 * `format` is the list format (`useListFormat()` in a component; English
 * without one):
 *
 *   activeFilterItems(def, state, options, { includeSearch: true, format: useListFormat() })
 */
export function activeFilterItems(
  def: ListQueryDef,
  state: ListQueryState,
  options: FacetOptionsByKey = {},
  { includeSearch = false, format }: { includeSearch?: boolean; format?: ListFormat } = {},
  /** @deprecated Use the `format` option. */
  legacyFormat?: ListFormat,
): ActiveFilterItem[] {
  const f = format ?? legacyFormat ?? LIST_FORMAT_EN;
  const t = f.messages;
  const out: ActiveFilterItem[] = [];
  if (includeSearch && state.q) {
    const value = t.quoted(state.q);
    out.push({
      key: "q",
      label: t.search,
      value,
      full: t.labelled({ label: t.search, value }),
    });
  }
  for (const facet of def.facets) {
    const v = state.filters[facet.key];
    if (!v) continue;
    const flag = facet.kind === "flag";
    out.push({
      key: facet.key,
      label: facet.label,
      value: flag ? "" : facetValueLabel(facet, v, options, f),
      full: facetChipLabel(facet, v, options, f),
      ...(flag ? { flag: true as const } : {}),
    });
  }
  return out;
}

/** A fact this short never breaks inside: "October 2026", "from 50.00". */
const FACT_KEEP = 24;

/**
 * Facts joined by a middle dot for running text that may wrap: a short fact
 * keeps its words together (its spaces become no-break spaces), and each dot
 * holds on to the fact before it, so a line ends on " · " and never starts
 * with one. A long fact (a list of categories) still wraps at its spaces. A
 * screen reader and `toHaveText` read U+00A0 as a space.
 */
export function joinFacts(facts: readonly string[]): string {
  return facts
    .filter(Boolean)
    .map((f) => (f.length <= FACT_KEEP ? f.replace(/ /g, "\u00a0") : f))
    .join("\u00a0· ");
}

/**
 * The phone's one-line reading of what is filtered: the values only, joined by
 * a middle dot ("Open · Member · 2026", {@link joinFacts}). A flag
 * contributes its label.
 */
export function filterSummary(
  def: ListQueryDef,
  state: ListQueryState,
  options: FacetOptionsByKey = {},
  f: ListFormat = LIST_FORMAT_EN,
): string {
  return joinFacts(
    activeFilterItems(def, state, options, { format: f }).map((i) =>
      i.flag ? i.label : i.value,
    ),
  );
}

/** "Filter", or "Filter (3)" when three facets are active. */
export function filterButtonLabel(
  state: ListQueryState,
  f: ListFormat = LIST_FORMAT_EN,
): string {
  return f.messages.filterButton(activeFilterCount(state));
}

const counts = new Map<string, Intl.NumberFormat>();

/** A count with the locale's grouping: en `1,482`, de-DE `1.482`. */
export function formatCount(n: number, locale = LIST_FORMAT_EN.locale): string {
  let f = counts.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale);
    counts.set(locale, f);
  }
  return f.format(n);
}

/**
 * "1 member" / "1,482 members", with the list's own noun: the list family's
 * `countNoun` picks the noun's form for `n` through the locale's plural rules.
 */
export function countNoun(
  n: number,
  noun: ListNoun,
  f: ListFormat = LIST_FORMAT_EN,
): string {
  return f.messages.countNoun({ n, count: formatCount(n, f.locale), noun: nounForms(noun) });
}

/** "1 result" / "37 results" / "No results" (the announcement and the sheet button). */
export function hitsLabel(n: number, f: ListFormat = LIST_FORMAT_EN): string {
  return f.messages.hits({ n, count: formatCount(n, f.locale) });
}
