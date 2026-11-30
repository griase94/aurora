/**
 * Query understanding: what the search field offers under what was typed.
 *
 * A suggestion appears only for a recognised token: an amount, an amount
 * range, a date, a business ID, an option label of an enum facet, or the name
 * of an entity the page loaded. Plain text just filters, with no dropdown
 * noise. Accepting a suggestion turns the typed fragment into a visible,
 * removable filter (or opens the record for an exact ID), so there is no
 * syntax to learn and nothing is applied that the person cannot see.
 *
 * Pure and domain-free: a page passes runtime option labels and an ID
 * resolver; nothing here reads a route or the clock.
 */

import { foldDe } from "../../../engines/query/fold.js";
import {
  formatDateRange,
  formatMoneyRange,
  type FacetOptionsByKey,
} from "./labels.js";
import { LIST_FORMAT_EN, type ListFormat } from "./list-format.js";
import { readToken, type QueryToken } from "../../../engines/query/tokens.js";
import type {
  FacetDef,
  FacetOption,
  FacetValue,
  ListQueryContext,
  ListQueryDef,
  ListQueryState,
} from "../../../engines/query/types.js";

export const SUGGEST_MAX_DESKTOP = 6;
export const SUGGEST_MAX_PHONE = 5;
/** An option label needs this many typed letters before it is offered. */
export const SUGGEST_LABEL_MIN = 3;

interface SuggestionBase {
  /** Stable within one list: the testid suffix and the option id. */
  id: string;
  /** What the option says: „Betrag genau 12,50 €“. */
  label: string;
  /** The quiet second half: „als Filter“, „öffnen“. */
  hint: string;
  /**
   * A second line that tells two same-named records apart (an entity
   * option's `detail`: „seit 2019 · anna.mueller@example.net“).
   */
  detail?: string;
  /** The typed text this suggestion replaces when accepted. */
  consumes: string;
}

export type Suggestion =
  | (SuggestionBase & {
      kind: "facet";
      facetKey: string;
      value: FacetValue;
    })
  | (SuggestionBase & { kind: "open"; href: string });

/** What a page can tell the suggester that the def cannot. */
export interface SuggestOptions {
  ctx?: ListQueryContext;
  /** Runtime and entity option labels, by facet key. */
  options?: FacetOptionsByKey;
  /**
   * Resolves an exact business ID to the record it names (`AUS-2026-014`),
   * for the „öffnen“ suggestion. Called only for ID-shaped tokens.
   */
  resolveId?: (token: QueryToken) => { label: string; href: string } | null;
  /** The current state: an option already filtered on is not offered again. */
  state?: ListQueryState;
  max?: number;
  /** The words, locale and currency of the labels and hints; English without. */
  format?: ListFormat;
  /**
   * Facets that cannot narrow here (dead in the quick row's scope, or with
   * nothing to choose): they offer nothing, so an accepted suggestion never
   * leads to a list that is empty by construction („Fahrt“ under Offen offered three Kategorien, each one zero hits).
   */
  exclude?: ReadonlySet<string>;
  /**
   * The quick row's scope counts per facet option (`scopeCounts`): an
   * option known to hold nothing there is not offered either.
   */
  scopeCounts?: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

function facetsOf<K extends FacetDef["kind"]>(
  def: ListQueryDef,
  kind: K,
): Extract<FacetDef, { kind: K }>[] {
  return def.facets.filter(
    (f): f is Extract<FacetDef, { kind: K }> => f.kind === kind,
  );
}

function optionsOf(
  facet: FacetDef,
  given: FacetOptionsByKey,
): readonly FacetOption[] {
  const o = given[facet.key];
  if (o) return o;
  if (facet.kind === "enum" && facet.options !== "runtime")
    return facet.options;
  return [];
}

function isSelected(
  state: ListQueryState | undefined,
  key: string,
  value: string,
): boolean {
  const v = state?.filters[key];
  if (!v) return false;
  if (v.kind === "enum") return v.values.includes(value);
  if (v.kind === "entity") return v.ids.includes(value);
  return false;
}

/** The token the caret is in: the last whitespace-separated word, as typed. */
export function lastWord(draft: string): string {
  if (/\s$/.test(draft)) return "";
  const parts = draft.split(/\s+/);
  return parts[parts.length - 1] ?? "";
}

/**
 * The draft with one fragment taken out (an accepted suggestion's `consumes`),
 * whitespace tidied. The last occurrence goes, since that is the one typed last.
 */
export function withoutFragment(draft: string, fragment: string): string {
  if (!fragment) return draft;
  const at = draft.lastIndexOf(fragment);
  if (at === -1) return draft;
  return `${draft.slice(0, at)} ${draft.slice(at + fragment.length)}`
    .replace(/\s+/g, " ")
    .trim();
}

/** Suggestions for a draft, at most `max`, in a fixed kind order. */
export function suggest(
  def: ListQueryDef,
  draft: string,
  options: SuggestOptions = {},
): Suggestion[] {
  const max = options.max ?? SUGGEST_MAX_DESKTOP;
  const f = options.format ?? LIST_FORMAT_EN;
  const m = f.messages;
  const given = options.options ?? {};
  const live = <F extends FacetDef>(facets: F[]): F[] =>
    options.exclude ? facets.filter((f) => !options.exclude!.has(f.key)) : facets;
  const empty = (facetKey: string, value: string): boolean =>
    options.scopeCounts?.[facetKey]?.[value] === 0;
  const word = lastWord(draft);
  const out: Suggestion[] = [];
  if (!word && !draft.trim()) return out;

  const token = word ? readToken(word, options.ctx) : null;

  // 1. An exact ID opens its record.
  if (
    token &&
    options.resolveId &&
    token.interpretations.some((r) => r.kind === "id")
  ) {
    const hit = options.resolveId(token);
    if (hit) {
      out.push({
        kind: "open",
        id: `open-${hit.href}`,
        label: hit.label,
        hint: m.suggestOpen,
        href: hit.href,
        consumes: word,
      });
    }
  }

  // 2. Amounts and amount ranges become a money-range filter.
  const money = live(facetsOf(def, "money-range"));
  if (token && money.length > 0) {
    const facet = money[0]!;
    let range: { min?: number; max?: number } | null = null;
    if (token.range) range = token.range;
    else {
      const cents = token.interpretations.find((r) => r.kind === "money");
      if (cents && cents.kind === "money")
        range = { min: cents.cents, max: cents.cents };
    }
    if (range) {
      const exact = range.min !== undefined && range.min === range.max;
      out.push({
        kind: "facet",
        id: `${facet.key}-range`,
        label: m.amountSuggestion({ facet: facet.label, range: formatMoneyRange(range.min, range.max, f), exact }),
        hint: m.suggestAsFilter,
        facetKey: facet.key,
        value: { kind: "money-range", ...range },
        consumes: word,
      });
    }
  }

  // 3. Dates become a date-range filter, one per date facet.
  if (token) {
    const date = token.interpretations.find((r) => r.kind === "date");
    if (date && date.kind === "date") {
      for (const facet of live(facetsOf(def, "date-range"))) {
        out.push({
          kind: "facet",
          id: `${facet.key}-date`,
          label: m.labelled({ label: facet.label, value: formatDateRange(date.von, date.bis, f) }),
          hint: m.suggestAsFilter,
          facetKey: facet.key,
          value: { kind: "date-range", von: date.von, bis: date.bis },
          consumes: word,
        });
      }
    }
  }

  // 4. An enum option whose label starts with the word („offen“ offers „Status: Offen“).
  const folded = foldDe(word);
  if (folded.length >= SUGGEST_LABEL_MIN) {
    for (const facet of live(facetsOf(def, "enum"))) {
      for (const opt of optionsOf(facet, given)) {
        if (isSelected(options.state, facet.key, opt.value)) continue;
        if (empty(facet.key, opt.value)) continue;
        const words = foldDe(opt.label).split(/\s+/);
        if (!words.some((w) => w.startsWith(folded))) continue;
        const current = options.state?.filters[facet.key];
        const held = current?.kind === "enum" ? current.values : [];
        const values =
          facet.multiple === false ? [opt.value] : [...held, opt.value];
        out.push({
          kind: "facet",
          id: `${facet.key}-${opt.value}`,
          label: m.labelled({ label: facet.label, value: opt.label }),
          hint: m.suggestAsFilter,
          facetKey: facet.key,
          value: { kind: "enum", values },
          consumes: word,
        });
      }
    }
  }

  // 5. An entity whose name holds every word typed („anna mü“ offers „Anna Müller“).
  const words = draft
    .trim()
    .split(/\s+/)
    .map((w) => foldDe(w))
    .filter((w) => w.length >= 2);
  if (words.length > 0) {
    for (const facet of live(facetsOf(def, "entity"))) {
      for (const opt of optionsOf(facet, given)) {
        if (isSelected(options.state, facet.key, opt.value)) continue;
        if (empty(facet.key, opt.value)) continue;
        const name = foldDe(opt.label);
        if (!words.every((w) => name.includes(w))) continue;
        const current = options.state?.filters[facet.key];
        const ids =
          facet.multiple && current?.kind === "entity"
            ? [...current.ids, opt.value]
            : [opt.value];
        out.push({
          kind: "facet",
          id: `${facet.key}-${opt.value}`,
          label: m.labelled({ label: facet.label, value: opt.label }),
          hint: m.suggestAsFilter,
          ...(opt.detail ? { detail: opt.detail } : {}),
          facetKey: facet.key,
          value: { kind: "entity", ids },
          consumes: draft.trim(),
        });
      }
    }
  }

  return out.slice(0, max);
}
