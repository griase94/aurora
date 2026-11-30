/**
 * The query row's decisions as pure functions, so they are unit-tested
 * rather than eyeballed: which facets stand in the row, which go into
 * `+ Filter`, how many triggers fit the measured width, and what accepting a
 * suggestion does.
 */

import type { ListQueryController } from "./controller.js";
import type { FilterRowAnatomy } from "./knobs.js";
import { lastWord, withoutFragment, type Suggestion } from "./suggest.js";
import { listMessagesEn, type ListMessages } from "./messages.js";
import { normaliseQ } from "../../../engines/query/codec.js";
import { minChars } from "../../../engines/query/matcher.js";
import { matchingTokens, tokenize } from "../../../engines/query/tokens.js";
import type {
  FacetDef,
  FacetOption,
  ListQueryContext,
  ListQueryDef,
  ListQueryState,
} from "../../../engines/query/types.js";

/** At most this many primary triggers (the preset may name fewer). */
export const PRIMARY_MAX = 4;
/** Before the row is measured (server render), this many triggers show. */
export const PRIMARY_SSR = 2;

export interface RowFacets {
  /** The quick chip row's facets (instant, under the search). */
  quick: FacetDef[];
  /** Trigger candidates, in the order they stand in the row. */
  inline: FacetDef[];
  /** The rest, for `+ Filter` (A and C: every non-quick facet). */
  menu: FacetDef[];
}

/**
 * Which facets go where. In B the preset's primaries stand first, then any
 * other ACTIVE facet in preset order (so a filter set from `+ Filter` shows
 * its value where it can be changed, and nothing jumps: an active facet
 * never moves ahead of a primary). A and C put every facet behind one button.
 */
export function rowFacets(
  def: ListQueryDef,
  state: ListQueryState,
  anatomy: FilterRowAnatomy,
  options: Readonly<Record<string, readonly FacetOption[] | undefined>> = {},
  /** Facets with nothing to give in the current scope (`deadFacets`). */
  dead: ReadonlySet<string> = new Set(),
): RowFacets {
  const quick = def.facets.filter((f) => f.kind === "enum" && f.quick);
  const rest = def.facets.filter(
    (f) =>
      !quick.includes(f) &&
      offersChoice(f, state, options) &&
      !dead.has(f.key),
  );
  if (anatomy !== "B") return { quick, inline: [], menu: rest };
  const primaryKeys = (def.primary ?? []).slice(0, PRIMARY_MAX);
  const named = primaryKeys
    .map((k) => rest.find((f) => f.key === k))
    .filter((f): f is FacetDef => f !== undefined);
  // A primary with nothing to give hands its slot to the next facet in
  // preset order („Projekt“ held a slot while every project counted 0).
  const lost = primaryKeys.filter((k) => dead.has(k)).length;
  const fill = lost ? rest.filter((f) => !named.includes(f)).slice(0, lost) : [];
  const primary = [...named, ...fill];
  const activeOthers = rest.filter(
    (f) => !primary.includes(f) && state.filters[f.key] !== undefined,
  );
  const inline = [...primary, ...activeOthers];
  return { quick, inline, menu: rest.filter((f) => !inline.includes(f)) };
}

/**
 * Whether a facet offers a choice: an enum facet with fewer than two options
 * (the Verein staffs one Mitgliedsart, has one project) cannot narrow and is
 * left out of the row, the menu, the sheet and the rail; a facet with a value
 * set always stays, so it can be seen and cleared. Runtime options come from
 * the page (`options`); without them a runtime facet keeps its place.
 */
export function offersChoice(
  facet: FacetDef,
  state: ListQueryState,
  options: Readonly<Record<string, readonly FacetOption[] | undefined>> = {},
): boolean {
  if (facet.kind !== "enum" || state.filters[facet.key] !== undefined) {
    return true;
  }
  const opts =
    options[facet.key] ?? (facet.options === "runtime" ? null : facet.options);
  // Runtime options the page did not hand in are unknown, not empty.
  return opts === null || opts.length >= 2;
}

/**
 * The facets with nothing to give in the list's current scope: every option
 * of a counted facet (enum, entity, flag) counts 0 there and none is picked.
 * Under the Inbox's Offen, Kategorie and Erstattung can only return nothing
 * (an Auslage has them once released), and a Verein whose Auslagen name no
 * project has a Projekt facet of zeros. They leave the row, the menu,
 * the sheet and the rail until the scope changes.
 *
 * `scopeCounts` are the counts of the quick row's scope alone (no search,
 * no other facet: the controller's `scopeCounts`), so a facet never comes
 * and goes while a question is typed. Unknown scope counts hide nothing.
 */
export function deadFacets(
  def: ListQueryDef,
  state: ListQueryState,
  scopeCounts: Readonly<Record<string, Readonly<Record<string, number>>>> | undefined,
): Set<string> {
  const out = new Set<string>();
  if (!scopeCounts) return out;
  for (const f of def.facets) {
    if (f.kind === "enum" && f.quick) continue;
    if (state.filters[f.key] !== undefined) continue;
    if (f.kind === "enum" && f.counts === false) continue;
    if (f.kind !== "enum" && f.kind !== "entity" && f.kind !== "flag") continue;
    const bucket = scopeCounts[f.key];
    if (!bucket) continue;
    if (Object.values(bucket).every((n) => !n)) out.add(f.key);
  }
  return out;
}

/** Whether typed words narrow the list at all (a reading the list searches). */
export function searchNarrows(
  def: ListQueryDef,
  q: string,
  ctx: ListQueryContext = {},
): boolean {
  const t = normaliseQ(q);
  if (!t || !def.search || t.length < minChars(def)) return false;
  return matchingTokens(tokenize(t, ctx)).length > 0;
}

/**
 * What the field holds that the list does not search, in one quiet line for
 * the ResultLine's slot ("Q", "%" and ">100" showed the unfiltered list
 * dressed as an answer), in the list family's words `m` (English without).
 * `undefined` when everything typed is searched.
 */
export function unsearchedReason(
  def: ListQueryDef,
  draft: string,
  ctx: ListQueryContext = {},
  m: ListMessages = listMessagesEn,
): string | undefined {
  const typed = draft.trim();
  if (!typed || !def.search) return undefined;
  if (!normaliseQ(typed)) return m.onlySymbols;
  const min = minChars(def);
  if (normaliseQ(typed).length < min) {
    return m.minChars(min);
  }
  const tokens = tokenize(typed, ctx);
  const range = tokens.find((t) => t.range);
  if (!range) return undefined;
  const money = def.facets.some((f) => f.kind === "money-range");
  const last = range.raw === lastWord(typed);
  if (!money) return m.notSearched(range.raw);
  return last ? m.amountPressEnter(range.raw) : m.amountPickIt(range.raw);
}

/**
 * Which triggers stay in the row when `available` px hold fewer than all of
 * them, `gap` between neighbours. The row keeps its preset order (nothing
 * jumps); what folds into `+ Filter` is an INACTIVE trigger first, the last
 * one first, so an active facet never hides in the menu while an inactive
 * one still stands in the row. Only when every inactive one is gone do
 * actives fold, again from the end. Returns one flag per trigger.
 */
export function fitTriggers(
  widths: readonly number[],
  active: readonly boolean[],
  available: number,
  gap: number,
): boolean[] {
  const shown = widths.map(() => true);
  const used = () =>
    widths.reduce(
      (sum, w, i) => (shown[i] ? sum + w + (sum > 0 ? gap : 0) : sum),
      0,
    );
  const fold = (pickActive: boolean) => {
    for (let i = widths.length - 1; i >= 0; i--) {
      if (shown[i] && (active[i] ?? false) === pickActive) {
        shown[i] = false;
        return true;
      }
    }
    return false;
  };
  while (used() > available) {
    if (!fold(false) && !fold(true)) break;
  }
  return shown;
}

/**
 * {@link fitTriggers} with the search field as a lender: before ANY trigger
 * folds, active or not, the field gives back its growth beyond its basis
 * (`give`, px), and never more than the triggers that stay need. So the
 * preset's four stand while the field can still shrink (1440: Eingereicht folded beside a 400px field the moment Betrag
 * and Kategorie went active), and an active facet never hides in
 * `+ Filter` while the field stands wider than its basis.
 * `available` is the room WITHOUT any loan, so the answer does not feed
 * back into its own measurement. `take` is the loan.
 */
export function fitRow(
  widths: readonly number[],
  active: readonly boolean[],
  available: number,
  gap: number,
  give: number,
): { shown: boolean[]; take: number } {
  const width = (shown: readonly boolean[]) =>
    widths.reduce(
      (sum, w, i) => (shown[i] ? sum + w + (sum > 0 ? gap : 0) : sum),
      0,
    );
  const unborrowed = fitTriggers(widths, active, available, gap);
  if (give <= 0 || unborrowed.every(Boolean))
    return { shown: unborrowed, take: 0 };
  const shown = fitTriggers(widths, active, available + give, gap);
  // Borrow only what the triggers that stand need: when one still folds,
  // the room it leaves goes back to the field.
  const take = Math.min(
    give,
    Math.max(0, Math.ceil(width(shown) - available)),
  );
  return { shown, take };
}

/** How many triggers, in order, fit: {@link fitTriggers} with none active. */
export function fitCount(
  widths: readonly number[],
  available: number,
  gap: number,
): number {
  return fitTriggers(widths, [], available, gap).filter(Boolean).length;
}

/**
 * Accept a suggestion: the typed fragment leaves the search and becomes the
 * filter (one navigation, so Back undoes it), or an exact ID opens its record.
 */
export function acceptSuggestion<T>(
  query: ListQueryController<T>,
  s: Suggestion,
  onOpen?: (href: string) => void,
): void {
  if (s.kind === "open") {
    onOpen?.(s.href);
    return;
  }
  const draft = query.get().draft;
  query.setDraft(withoutFragment(draft, s.consumes));
  query.setFilter(s.facetKey, s.value);
}

/** What a server list's last load said: fine, failed, or no network. */
export type ResultStatus = "ok" | "error" | "offline";
