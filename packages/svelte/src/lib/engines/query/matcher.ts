/**
 * The client-side matcher: filters, counts and sums a fully loaded collection.
 *
 * Client mode is allowed only when the WHOLE collection in scope is loaded,
 * never a page (at most 2,000 rows and a 100 KB gzip index); above that a
 * list is server mode and a server-side runner answers the same
 * state in SQL; it must fold and escape every token the same way. The shared match table runs both, so they cannot drift.
 *
 * Cost model: `buildIndex` folds every searchable value once per load; a
 * keystroke then compiles the query once and tests each pre-folded entry with
 * plain `includes` and number compares. No regex runs per row.
 */

import { foldDe, searchTextOf } from "./fold.js";
import { CONTINUATION, windowOf, type ContinuationForm } from "./paging.js";
import { matchingTokens, tokenize, type QueryToken } from "./tokens.js";
import type {
  FacetDef,
  FacetValue,
  ListQueryContext,
  ListQueryDef,
  ListQueryResult,
  ListQueryState,
  SearchFieldDef,
} from "./types.js";

/** Reads a field off a row; the default is `row[key]`. */
export type FieldGetter<T> = (row: T, key: string) => unknown;

export interface IndexOptions<T> {
  get?: FieldGetter<T>;
  /** Zone a timestamp is read in when a date field holds one. */
  timeZone?: string;
}

export interface ParsedId {
  prefix: string;
  year: number;
  seq: number;
}

/** One row with every searchable and filterable value pre-normalised. */
export interface IndexEntry<T> {
  row: T;
  /** Folded text fields joined by one space: equals SQL `search_text`. */
  text: string;
  /** Folded text per text field, in `def.search.fields` order. */
  texts: string[];
  /**
   * The text fields lower-cased but NOT folded, joined by one space: what
   * „as typed“ means for ranking (`search.rank` lists only).
   */
  lower?: string;
  ids: (ParsedId | null)[];
  money: (number | null)[];
  dates: (string | null)[];
  facets: Record<string, string[] | number | string | boolean | null>;
  sum: number | null;
  sumKind: string | null;
}

export interface ListIndex<T> {
  def: ListQueryDef;
  entries: IndexEntry<T>[];
  get: FieldGetter<T>;
}

const defaultGet = <T>(row: T, key: string): unknown =>
  (row as Record<string, unknown>)[key];

const BUSINESS_ID = /^([A-Za-z]+)-(\d{4})-(\d+)$/;

export function parseBusinessIdParts(
  v: string | null | undefined,
): ParsedId | null {
  if (!v) return null;
  const m = BUSINESS_ID.exec(v.trim());
  if (!m) return null;
  return { prefix: m[1]!.toUpperCase(), year: Number(m[2]), seq: Number(m[3]) };
}

/** Integer cents from a number, bigint or numeric string; null otherwise. */
export function toCents(v: unknown): number | null {
  if (typeof v === "number") return Number.isInteger(v) ? v : null;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "string" && /^-?\d+$/.test(v)) return Number(v);
  return null;
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

/**
 * An ISO date (`YYYY-MM-DD`) from a date string, a timestamp string or a Date.
 * A timestamp is read in `timeZone` (Europe/Berlin unless the caller says
 * otherwise), so 23:30 UTC on 31.10. is the 1.11. it was in Munich.
 */
export function toIsoDay(
  v: unknown,
  timeZone = "Europe/Berlin",
): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = v instanceof Date ? v : typeof v === "string" ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  let fmt = dayFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dayFormatters.set(timeZone, fmt);
  }
  return fmt.format(d);
}

function asText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  return typeof v === "string" ? v : String(v);
}

function facetValueOf(
  facet: FacetDef,
  v: unknown,
  timeZone: string | undefined,
): string[] | number | string | boolean | null {
  switch (facet.kind) {
    case "enum":
    case "entity":
      if (v === null || v === undefined) return [];
      return Array.isArray(v) ? v.map(String) : [String(v)];
    case "money-range":
      return toCents(v);
    case "date-range":
      return toIsoDay(v, timeZone);
    case "flag":
      return v === true;
  }
}

function fieldsOf(def: ListQueryDef, kind: SearchFieldDef["kind"]) {
  return (def.search?.fields ?? []).filter((f) => f.kind === kind);
}

/** Pre-fold a collection for repeated matching. */
export function buildIndex<T>(
  def: ListQueryDef,
  rows: readonly T[],
  options: IndexOptions<T> = {},
): ListIndex<T> {
  const get = options.get ?? defaultGet;
  const textFields = fieldsOf(def, "text");
  const idFields = fieldsOf(def, "id");
  const moneyFields = fieldsOf(def, "money");
  const dateFields = fieldsOf(def, "date");
  const sum = def.sum;
  const rank = def.search?.rank === true;
  const entries = rows.map((row): IndexEntry<T> => {
    const rawTexts = textFields.map((f) => asText(get(row, f.key)));
    const facets: IndexEntry<T>["facets"] = {};
    for (const facet of def.facets) {
      facets[facet.key] = facetValueOf(
        facet,
        get(row, facet.key),
        options.timeZone,
      );
    }
    return {
      row,
      text: searchTextOf(rawTexts),
      texts: rawTexts.map((t) => foldDe(t)),
      ...(rank && { lower: rawTexts.join(" ").toLowerCase() }),
      ids: idFields.map((f) => parseBusinessIdParts(asText(get(row, f.key)))),
      money: moneyFields.map((f) => toCents(get(row, f.key))),
      dates: dateFields.map((f) => toIsoDay(get(row, f.key), options.timeZone)),
      facets,
      sum: sum ? toCents(get(row, sum.field)) : null,
      sumKind:
        sum && "split" in sum ? asText(get(row, sum.kindKey ?? "kind")) : null,
    };
  });
  // The def's default order, once: a state without a sort answers in it,
  // which is what the sort control names („Name A–Z“). Without it the rows
  // stood in fixture order under a pill that claimed otherwise;
  // sorting here, not per query, keeps the 8 ms budget.
  const ds = def.defaultSort;
  if (ds) {
    const sign = ds.dir === "desc" ? -1 : 1;
    entries.sort(
      (a, b) => compareValues(get(a.row, ds.key), get(b.row, ds.key)) * sign,
    );
  }
  return { def, entries, get };
}

/** Resolve a typed prefix through the field's aliases (`RE` -> `INV`). */
function prefixMatches(
  typed: string | undefined,
  stored: string,
  field: SearchFieldDef | undefined,
): boolean {
  if (typed === undefined) return true;
  if (typed === stored) return true;
  const alias = field?.prefixAliases?.[typed];
  return alias !== undefined && alias.toUpperCase() === stored;
}

type TokenTest = (entry: IndexEntry<unknown>) => boolean;

function compileToken(def: ListQueryDef, token: QueryToken): TokenTest {
  const idFields = fieldsOf(def, "id");
  const hasText = fieldsOf(def, "text").length > 0;
  const tests: TokenTest[] = [];
  for (const r of token.interpretations) {
    switch (r.kind) {
      case "text":
        if (hasText) tests.push((e) => e.text.includes(r.folded));
        break;
      case "money":
        tests.push((e) => e.money.includes(r.cents));
        break;
      case "id":
        tests.push((e) =>
          e.ids.some(
            (id, i) =>
              id !== null &&
              prefixMatches(r.prefix, id.prefix, idFields[i]) &&
              (r.year === undefined || r.year === id.year) &&
              (r.seq === undefined || r.seq === id.seq),
          ),
        );
        break;
      case "year": {
        const y = String(r.year);
        tests.push(
          (e) =>
            e.ids.some((id) => id !== null && id.year === r.year) ||
            e.dates.some((d) => d !== null && d.startsWith(y)),
        );
        break;
      }
      case "date":
        tests.push((e) =>
          e.dates.some((d) => d !== null && d >= r.von && d <= r.bis),
        );
        break;
      case "day-month": {
        const md = `-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}`;
        tests.push((e) => e.dates.some((d) => d !== null && d.endsWith(md)));
        break;
      }
      case "month": {
        const mm = `-${String(r.month).padStart(2, "0")}-`;
        tests.push((e) =>
          e.dates.some((d) => d !== null && d.slice(4, 8) === mm),
        );
        break;
      }
    }
  }
  return (e) => tests.some((t) => t(e));
}

function compileFacet(
  facet: FacetDef,
  value: FacetValue,
): ((entry: IndexEntry<unknown>) => boolean) | null {
  if (value.kind !== facet.kind) return null;
  const key = facet.key;
  switch (value.kind) {
    case "enum":
    case "entity": {
      const wanted = new Set(value.kind === "enum" ? value.values : value.ids);
      return (e) => {
        const v = e.facets[key];
        return Array.isArray(v) && v.some((x) => wanted.has(x));
      };
    }
    case "money-range": {
      const { min, max } = value;
      return (e) => {
        const v = e.facets[key];
        return (
          typeof v === "number" &&
          (min === undefined || v >= min) &&
          (max === undefined || v <= max)
        );
      };
    }
    case "date-range": {
      const { von, bis } = value;
      return (e) => {
        const v = e.facets[key];
        return (
          typeof v === "string" &&
          (von === undefined || v >= von) &&
          (bis === undefined || v <= bis)
        );
      };
    }
    case "flag":
      return (e) => e.facets[key] === true;
  }
}

export interface CompiledQuery {
  /** The search part: every constraining token must match. */
  search: (entry: IndexEntry<unknown>) => boolean;
  /** Active facets, in def order, each with its own test. */
  facets: { key: string; test: (entry: IndexEntry<unknown>) => boolean }[];
  tokens: QueryToken[];
}

/** The minimum query length a mode searches from. */
export function minChars(def: ListQueryDef): number {
  return def.search?.minChars ?? (def.mode === "server" ? 2 : 1);
}

/** Compile a state once; test many entries. */
export function compileQuery(
  def: ListQueryDef,
  state: ListQueryState,
  ctx: ListQueryContext = {},
): CompiledQuery {
  const q = state.q.trim();
  const tokens =
    def.search && q.length >= minChars(def) ? tokenize(q, ctx) : [];
  const tests = matchingTokens(tokens).map((t) => compileToken(def, t));
  const facets: CompiledQuery["facets"] = [];
  for (const facet of def.facets) {
    const value = state.filters[facet.key];
    if (!value) continue;
    const test = compileFacet(facet, value);
    if (test) facets.push({ key: facet.key, test });
  }
  return {
    search: (e) => tests.every((t) => t(e)),
    facets,
    tokens,
  };
}

/** Does one row match? For one-offs; lists should build an index. */
export function matches<T>(
  def: ListQueryDef,
  state: ListQueryState,
  row: T,
  options: IndexOptions<T> & { ctx?: ListQueryContext } = {},
): boolean {
  const entry = buildIndex(def, [row], options).entries[0]!;
  const c = compileQuery(def, state, options.ctx);
  return c.search(entry) && c.facets.every((f) => f.test(entry));
}

function bump(
  counts: Record<string, Record<string, number>>,
  key: string,
  value: string,
) {
  const bucket = (counts[key] ??= {});
  bucket[value] = (bucket[value] ?? 0) + 1;
}

/** Facets that get per-option counts: enum (unless `counts: false`), entity, flag. */
function countedFacets(def: ListQueryDef): FacetDef[] {
  return def.facets.filter(
    (f) =>
      (f.kind === "enum" && f.counts !== false) ||
      f.kind === "entity" ||
      f.kind === "flag",
  );
}

function addFacetCounts(
  counts: Record<string, Record<string, number>>,
  facet: FacetDef,
  entry: IndexEntry<unknown>,
) {
  const v = entry.facets[facet.key];
  if (facet.kind === "flag") {
    if (v === true) bump(counts, facet.key, "true");
  } else if (Array.isArray(v)) {
    for (const x of new Set(v)) bump(counts, facet.key, x);
  }
}

export interface ClientQueryOptions<T> {
  ctx?: ListQueryContext;
  /** Comparators per sort key; the default compares `get(row, key)`. */
  compare?: Record<string, (a: T, b: T) => number>;
  /**
   * Which rows the answer carries: A a page (or a run of pages), B and C
   * the depth. Default {@link CONTINUATION}. A caller that wants every
   * match asks for B at `PAGE_MAX`.
   */
  continuation?: ContinuationForm;
}

const collator = new Intl.Collator("de", {
  sensitivity: "base",
  numeric: true,
});

function compareValues(a: unknown, b: unknown): number {
  const an = a === null || a === undefined || a === "";
  const bn = b === null || b === undefined || b === "";
  if (an || bn) return an === bn ? 0 : an ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "bigint" && typeof b === "bigint")
    return a < b ? -1 : a > b ? 1 : 0;
  return collator.compare(String(a), String(b));
}

/**
 * Answer a state over an index: the same `ListQueryResult` a server list
 * returns. Counts are disjunctive (each facet counted with its own selection
 * removed), relax offers appear only at zero hits, and rows are cut to the
 * continuation's window (`paging.ts`: a page in A, the depth in B and C).
 */
export function runClientQuery<T>(
  index: ListIndex<T>,
  state: ListQueryState,
  options: ClientQueryOptions<T> = {},
): ListQueryResult<T> {
  const { def, entries, get } = index;
  const c = compileQuery(def, state, options.ctx);
  const counted = countedFacets(def);
  // Every counted facet gets a bucket, empty or not, as the server answers.
  const facetCounts: Record<
    string,
    Record<string, number>
  > = Object.fromEntries(counted.map((f) => [f.key, {}]));
  const relaxBy: Record<string, number> = {};
  const matched: IndexEntry<T>[] = [];
  /** Rows the search lets through, facets aside. */
  let searchAlone = 0;

  for (const entry of entries) {
    if (!c.search(entry)) continue;
    searchAlone++;
    let failed: string | null = null;
    let failures = 0;
    for (const f of c.facets) {
      if (!f.test(entry)) {
        failures++;
        failed = f.key;
        if (failures > 1) break;
      }
    }
    if (failures === 0) {
      matched.push(entry);
      for (const facet of counted) addFacetCounts(facetCounts, facet, entry);
    } else if (failures === 1 && failed !== null) {
      // Matches everything but `failed`: it counts toward that facet's
      // options (disjunctive) and toward dropping it (relax).
      relaxBy[failed] = (relaxBy[failed] ?? 0) + 1;
      const facet = counted.find((f) => f.key === failed);
      if (facet) addFacetCounts(facetCounts, facet, entry);
    }
  }

  // No sort in the URL: the index already stands in the def's default
  // order (`buildIndex`), and `matched` keeps it, unless the host compares
  // the default key its own way (`compare`). Then the default order is
  // that comparator's too, so „Name A–Z“ opened and „Name A–Z“ picked are
  // one order.
  const ds = def.defaultSort;
  const sortKey =
    state.sort ?? (ds && options.compare?.[ds.key] ? ds.key : undefined);
  if (sortKey) {
    const key = sortKey;
    const custom = options.compare?.[key];
    const dir = state.sort ? state.dir : ds?.dir;
    const sign = dir === "desc" ? -1 : 1;
    matched.sort((a, b) => {
      const r = custom
        ? custom(a.row, b.row)
        : compareValues(get(a.row, key), get(b.row, key));
      return r * sign;
    });
  }

  // Typed words with no sort in the URL: the best matches lead, the order
  // above breaks ties (a stable sort). Only the matches are scored, so a
  // keystroke pays for its hits, not for the roster.
  const rankBy = !state.sort && def.search?.rank ? rankTerms(c.tokens) : [];
  if (rankBy.length > 0) {
    const score = new Map(matched.map((e) => [e, relevance(e, rankBy)]));
    matched.sort((a, b) => score.get(b)! - score.get(a)!);
  }

  // The rows the continuation shows: a page or a run of pages (A), the
  // depth (B, C); a page past the end shows the last one.
  const w = windowOf(
    def,
    state,
    options.continuation ?? CONTINUATION,
    matched.length,
  );
  const result: ListQueryResult<T> = {
    rows: matched.slice(w.start, w.end).map((e) => e.row),
    total: matched.length,
    totalAll: entries.length,
    facetCounts,
    page: w.page,
    ...(w.from < w.page && { from: w.from }),
    offset: w.start,
    hasMore: matched.length > w.end,
    ...(rankBy.length > 0 && { ranked: true }),
  };
  // The quick row's own scope, for the line's „von“: only when something
  // beyond it narrows (otherwise it is `total` or `totalAll` already).
  const quickKeys = new Set(
    def.facets.filter((f) => f.kind === "enum" && f.quick).map((f) => f.key),
  );
  const quickTests = c.facets.filter((f) => quickKeys.has(f.key));
  if (quickTests.length > 0) {
    const beyond =
      tokensNarrow(c) || c.facets.some((f) => !quickKeys.has(f.key));
    if (!beyond) result.totalScope = matched.length;
    else {
      let n = 0;
      for (const e of entries) if (quickTests.every((f) => f.test(e))) n++;
      result.totalScope = n;
    }
  }

  if (def.sum) {
    if ("split" in def.sum) {
      const plusKinds = new Set(def.sum.plus);
      let plus = 0;
      let minus = 0;
      for (const e of matched) {
        if (e.sum === null) continue;
        if (e.sumKind !== null && plusKinds.has(e.sumKind)) plus += e.sum;
        else minus += e.sum;
      }
      result.sumCents = { plus, minus };
    } else {
      let total = 0;
      for (const e of matched) total += e.sum ?? 0;
      result.sumCents = total;
    }
  }

  if (matched.length === 0 && c.facets.length > 0) {
    result.relax = relaxOffers(def, relaxBy);
  }
  if (matched.length === 0 && state.q) {
    // Every row the search let through failed a facet, so „without the
    // search“ counts the others that pass every facet. A second pass, only
    // at zero hits: a keystroke with results never pays for it.
    let without = 0;
    for (const e of entries) {
      if (c.facets.every((f) => f.test(e))) without++;
    }
    result.search = { alone: searchAlone, without };
  }
  return result;
}

/** Whether the compiled search narrows at all (a recognised token). */
interface RankTerm {
  /** As typed, lower-cased, outer punctuation trimmed („mül“). */
  typed: string;
  /** Folded, as the search matched it („mul“). */
  folded: string;
}

const OUTER_PUNCT = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/** The typed words that search text, in the forms ranking compares. */
function rankTerms(tokens: readonly QueryToken[]): RankTerm[] {
  const terms: RankTerm[] = [];
  for (const t of matchingTokens(tokens)) {
    const text = t.interpretations.find((r) => r.kind === "text");
    if (!text || text.kind !== "text") continue;
    const typed = t.raw.toLowerCase().replace(OUTER_PUNCT, "");
    if (typed) terms.push({ typed, folded: text.folded });
  }
  return terms;
}

/** Does `needle` start a word in `hay` (its start, or after a non-letter)? */
function startsWord(hay: string, needle: string): boolean {
  let i = hay.indexOf(needle);
  while (i !== -1) {
    if (i === 0 || !/[\p{L}\p{N}]/u.test(hay[i - 1]!)) return true;
    i = hay.indexOf(needle, i + 1);
  }
  return false;
}

/**
 * How well a matched row answers the typed words, summed per word. A word
 * start outweighs the spelling: as typed at a word start 4, folded at a
 * word start 3, as typed inside a word 2, folded inside a word 1 (it
 * matched, so at least that). So „Anna Mül“ reads Müller, Anna (8), then
 * every Mueller or Muller, Anna (7), then Müller, Hannah (6).
 */
function relevance(e: IndexEntry<unknown>, terms: readonly RankTerm[]): number {
  const lower = e.lower ?? "";
  let score = 0;
  for (const t of terms) {
    if (startsWord(lower, t.typed)) score += 4;
    else if (startsWord(e.text, t.folded)) score += 3;
    else if (lower.includes(t.typed)) score += 2;
    else score += 1;
  }
  return score;
}

function tokensNarrow(c: CompiledQuery): boolean {
  return matchingTokens(c.tokens).length > 0;
}

/** At most two offers, the most hits first, preset order breaking ties. */
export function relaxOffers(
  def: ListQueryDef,
  counts: Record<string, number>,
): { facetKey: string; count: number }[] {
  return def.facets
    .map((f) => ({ facetKey: f.key, count: counts[f.key] ?? 0 }))
    .filter((o) => o.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 2);
}

/**
 * Text fields a row matched in that the row does not show, for the one meta
 * line "Treffer in E-Mail: anna.mueller@…" (generalises ⌘K's
 * `matched_payer`). `visible` lists the field keys the row renders.
 */
export function hiddenMatches<T>(
  index: ListIndex<T>,
  entry: IndexEntry<T>,
  tokens: readonly QueryToken[],
  visible: readonly string[],
): { key: string; label: string; value: string }[] {
  const textFields = fieldsOf(index.def, "text");
  const words = matchingTokens(tokens).flatMap((t) =>
    t.interpretations.flatMap((r) => (r.kind === "text" ? [r.folded] : [])),
  );
  if (words.length === 0) return [];
  const shown = textFields
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => visible.includes(f.key));
  const out: { key: string; label: string; value: string }[] = [];
  textFields.forEach((f, i) => {
    if (visible.includes(f.key)) return;
    const folded = entry.texts[i] ?? "";
    // Only when some word is found here and in none of the visible fields.
    const explains = words.some(
      (w) =>
        folded.includes(w) &&
        !shown.some(({ i: j }) => (entry.texts[j] ?? "").includes(w)),
    );
    if (explains) {
      out.push({
        key: f.key,
        label: f.label,
        value: asText(index.get(entry.row, f.key)) ?? "",
      });
    }
  });
  return out;
}
