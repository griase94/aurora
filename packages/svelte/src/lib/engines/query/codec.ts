/**
 * The URL codec: one grammar for every list, so a filtered list is a link.
 *
 * | State       | Param               | Notes                                  |
 * |-------------|---------------------|----------------------------------------|
 * | search      | `q`                 | trimmed, at most 200 characters        |
 * | enum        | `<key>=a,b`         | OR within the facet                    |
 * | entity      | `<key>=<id>[,<id>]` | UUIDs unless the facet says otherwise  |
 * | money range | `<key>Min/<key>Max` | integer cents (`betragMin=1250`)       |
 * | date range  | `<key>From/<key>To` | ISO dates; `urlWords` renames them     |
 * | flag        | `<key>=true`        |                                        |
 * | view        | `ansicht=<id>`      | `view` stays Mitglieder's list/matrix  |
 * | sort        | `sort`, `dir`       |                                        |
 * | depth/page  | `page`              | 1-based; `page=0` reads as 1; A's run  |
 * |             |                     | of appended pages is `page=4-6`        |
 * | page size   | `pro`               | only a size the def offers, only when  |
 * |             |                     | it is not the default (`paging.ts`)    |
 *
 * Unknown params are ignored by `parse` and kept by `withState`, so a list
 * never eats a param it does not own (`?year=`, `?view=matrix`). Invalid values
 * are dropped, never guessed at. `parse(serialize(s))` equals `s` for every
 * normalised state, and `serialize` writes params in one canonical order, so
 * equal states give equal URLs.
 *
 * Date ranges are written as `<key>From` / `<key>To`. A def sets `urlWords`
 * (`{ from: "Von", to: "Bis" }`) to write other words. Reading always also
 * accepts the older German `Von` / `Bis`, so links written before stay valid:
 * for each key (the key, then its `legacyKeys`) the def's write words come
 * first, then the other known suffixes, and the first PRESENT one wins.
 * `ownedParams` lists every suffix read, so `withState` drops stale ones.
 *
 * A URL carries filters, never access: role checks stay on the server.
 */

import { Q_MAX } from "./tokens.js";
import {
  defaultPageSize,
  earliestFrom,
  pageSizeOf,
  pageSizesOf,
} from "./paging.js";
import { isValidDate } from "./tokens.js";
import type {
  FacetDef,
  FacetValue,
  ListQueryDef,
  ListQueryState,
} from "./types.js";

export const VIEW_PARAM = "ansicht";
/** `?pro=25`: rows per page. */
export const SIZE_PARAM = "pro";
export const PAGE_MAX = 1000;
/** Amounts beyond ±10 bn € are not amounts. */
const CENTS_LIMIT = 1_000_000_000_000;
const VALUE_MAX = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIEW_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
/**
 * The id ViewTabs uses for „Alle“ (no view). A view may never take it, or its
 * tab would read as „Alle“ and clicking it would drop the view.
 */
export const ALL_VIEW_ID = "all";
/**
 * The „Alle“ tab's id before it was `all`. Read-only: it stays reserved and
 * reads as the all view, so old links and saved prefs keep working.
 */
export const LEGACY_ALL_VIEW_ID = "alle";

/** Whether `id` names the all view, in its current or its legacy spelling. */
export function isAllViewId(id: string): boolean {
  const lower = id.toLowerCase();
  return lower === ALL_VIEW_ID || lower === LEGACY_ALL_VIEW_ID;
}

/** Whether `id` may name a view: the URL-safe shape, and never the all id. */
export function isViewId(id: string): boolean {
  return VIEW_ID.test(id) && !isAllViewId(id);
}

/** The date-range suffixes older URLs carry (read, never written by default). */
const LEGACY_RANGE_WORDS = { from: "Von", to: "Bis" } as const;

/**
 * The suffix pairs a date range reads, in precedence order: the def's write
 * words, the defaults, then the legacy German words.
 */
function rangeWords(
  def?: Pick<ListQueryDef, "urlWords">,
): { from: string; to: string }[] {
  const write = rangeWriteWords(def);
  const all = [write, { from: "From", to: "To" }, LEGACY_RANGE_WORDS];
  return all.filter(
    (w, i) => all.findIndex((x) => x.from === w.from && x.to === w.to) === i,
  );
}

function rangeWriteWords(def?: Pick<ListQueryDef, "urlWords">): {
  from: string;
  to: string;
} {
  return {
    from: def?.urlWords?.from ?? "From",
    to: def?.urlWords?.to ?? "To",
  };
}

type ViewSource = readonly { id: string; params: string }[];

export function emptyState(): ListQueryState {
  return { q: "", filters: {}, page: 1 };
}

/** An enum facet's home value (`default`), or null when it has none. */
function homeValue(facet: FacetDef): FacetValue | null {
  if (facet.kind !== "enum" || !facet.default?.length) return null;
  return { kind: "enum", values: [...facet.default] };
}

/** The facets a def's home state holds: every enum facet's `default`. */
function homeFilters(def: ListQueryDef): Record<string, FacetValue> {
  const out: Record<string, FacetValue> = {};
  for (const facet of def.facets) {
    const home = homeValue(facet);
    if (home) out[facet.key] = home;
  }
  return out;
}

/**
 * Where a list opens and where „Zurücksetzen“ returns: no search, no view,
 * every facet at its home value (none, unless the facet declares a
 * `default`). For most lists this is `emptyState()`.
 */
export function homeState(def: ListQueryDef): ListQueryState {
  return { ...emptyState(), filters: homeFilters(def) };
}

/** One facet value as a canonical string (option order ignored). */
function valueKey(v: FacetValue | undefined): string {
  if (!v) return "";
  switch (v.kind) {
    case "enum":
      return `e:${[...v.values].sort().join(",")}`;
    case "entity":
      return `i:${[...v.ids].sort().join(",")}`;
    case "money-range":
      return `m:${v.min ?? ""}:${v.max ?? ""}`;
    case "date-range":
      return `d:${v.von ?? ""}:${v.bis ?? ""}`;
    case "flag":
      return "f";
  }
}

/** Whether a facet holds its home value (no value, or its `default`). */
function atHome(facet: FacetDef, v: FacetValue | undefined): boolean {
  return valueKey(v) === valueKey(homeValue(facet) ?? undefined);
}

/**
 * True when the quick row stands on its home (the Inbox's Offen): what a
 * named home tab („Zu prüfen“) promises, whatever else narrows inside it.
 */
export function quickAtHome(def: ListQueryDef, state: ListQueryState): boolean {
  return def.facets
    .filter((f) => f.kind === "enum" && f.quick)
    .every((f) => atHome(f, state.filters[f.key]));
}

/**
 * True when the list shows what it opens on: no search and every facet at
 * its home value. The ResultLine reads „1.482 Mitglieder“ then, not „N von
 * M“, and there is nothing to reset.
 */
export function isHome(def: ListQueryDef, state: ListQueryState): boolean {
  if (state.q !== "") return false;
  for (const k of Object.keys(state.filters)) {
    if (!def.facets.some((f) => f.key === k)) return false;
  }
  return def.facets.every((f) => atHome(f, state.filters[f.key]));
}

/**
 * The facets that narrow beyond the list's home (the `Filter (n)` badge):
 * a facet resting on its `default` is not one.
 */
export function narrowingFacets(
  def: ListQueryDef,
  state: ListQueryState,
): string[] {
  return def.facets
    .filter((f) => state.filters[f.key] && !atHome(f, state.filters[f.key]))
    .map((f) => f.key);
}

/** A query says something only with a letter or a digit in it. */
const SAYS_SOMETHING = /[\p{L}\p{N}]/u;

/**
 * Control characters out, whitespace collapsed, trimmed, capped. A query of
 * punctuation alone (`%`, `_`, `„“`) narrows nothing (the tokenizer drops
 * it), so it is no query: the URL, the result line and „Zurücksetzen“ never
 * claim a search that filters nothing.
 */
export function normaliseQ(raw: string | null | undefined): string {
  if (!raw) return "";
  const q = raw
    // eslint-disable-next-line no-control-regex -- stripping control characters is the point
    .replace(/[\x00-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Q_MAX)
    .trim();
  return SAYS_SOMETHING.test(q) ? q : "";
}

/**
 * The URL params one facet owns, legacy names and every range suffix it
 * reads included. Pass `def` so its custom `urlWords` are listed too.
 */
export function facetParams(
  facet: FacetDef,
  def?: Pick<ListQueryDef, "urlWords">,
): string[] {
  const keys = [facet.key, ...(facet.legacyKeys ?? [])];
  switch (facet.kind) {
    case "money-range":
      return keys.flatMap((k) => [`${k}Min`, `${k}Max`]);
    case "date-range":
      return keys.flatMap((k) =>
        [...new Set(rangeWords(def).flatMap((w) => [w.from, w.to]))].map(
          (w) => `${k}${w}`,
        ),
      );
    default:
      return keys;
  }
}

/** Every param this def reads and writes. */
export function ownedParams(def: ListQueryDef): Set<string> {
  const owned = new Set(["q", VIEW_PARAM, "sort", "dir", "page", SIZE_PARAM]);
  for (const f of def.facets) for (const p of facetParams(f, def)) owned.add(p);
  return owned;
}

/**
 * The value of the first key PRESENT among a facet's key and its legacy
 * keys: `null` when none is in the URL, `""` when the first present one is
 * empty. The current key wins even when it is empty, so `?filter=offen&status=`
 * reads as „status cleared“, never as the legacy `filter`.
 */
function read(
  params: URLSearchParams,
  facet: FacetDef,
  suffix: string | readonly string[] = "",
): string | null {
  const suffixes = typeof suffix === "string" ? [suffix] : suffix;
  for (const k of [facet.key, ...(facet.legacyKeys ?? [])]) {
    for (const s of suffixes) {
      const v = params.get(`${k}${s}`);
      if (v !== null) return v;
    }
  }
  return null;
}

/** `read`, with an empty value treated as absent (ranges, flags, entities). */
function readValue(
  params: URLSearchParams,
  facet: FacetDef,
  suffix: string | readonly string[] = "",
): string | null {
  const v = read(params, facet, suffix);
  return v === "" ? null : v;
}

function parseCents(v: string | null): number | undefined {
  if (v === null || !/^-?\d{1,13}$/.test(v)) return undefined;
  const n = Number(v);
  return Math.abs(n) <= CENTS_LIMIT ? n : undefined;
}

function parseIso(v: string | null): string | undefined {
  if (v === null) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return undefined;
  return isValidDate(Number(m[1]), Number(m[2]), Number(m[3])) ? v : undefined;
}

function splitList(v: string): string[] {
  const out: string[] = [];
  for (const part of v.split(",")) {
    const t = part.trim();
    if (t && t.length <= VALUE_MAX && !out.includes(t)) out.push(t);
  }
  return out;
}

function parseFacet(
  facet: FacetDef,
  params: URLSearchParams,
  def: ListQueryDef,
): FacetValue | null {
  switch (facet.kind) {
    case "enum": {
      const raw = read(params, facet);
      // Absent: the facet's home value. Explicitly empty (`status=`): every
      // option, which is how a facet with a home value says „Alle“.
      if (raw === null) return homeValue(facet);
      if (raw === "") return null;
      let values = splitList(raw);
      if (facet.options !== "runtime") {
        const known = new Set(facet.options.map((o) => o.value));
        values = values.filter((v) => known.has(v));
      }
      if (facet.multiple === false) values = values.slice(0, 1);
      // Nothing valid (`?status=foo`): as if the param were not there.
      return values.length ? { kind: "enum", values } : homeValue(facet);
    }
    case "entity": {
      const raw = readValue(params, facet);
      if (raw === null) return null;
      const pattern = facet.idPattern ?? UUID;
      let ids = splitList(raw).filter((id) => pattern.test(id));
      if (!facet.multiple) ids = ids.slice(0, 1);
      return ids.length ? { kind: "entity", ids } : null;
    }
    case "money-range": {
      const min = parseCents(readValue(params, facet, "Min"));
      const max = parseCents(readValue(params, facet, "Max"));
      if (min === undefined && max === undefined) return null;
      if (min !== undefined && max !== undefined && min > max) return null;
      return {
        kind: "money-range",
        ...(min !== undefined && { min }),
        ...(max !== undefined && { max }),
      };
    }
    case "date-range": {
      const words = rangeWords(def);
      const von = parseIso(
        readValue(
          params,
          facet,
          words.map((w) => w.from),
        ),
      );
      const bis = parseIso(
        readValue(
          params,
          facet,
          words.map((w) => w.to),
        ),
      );
      if (von === undefined && bis === undefined) return null;
      if (von !== undefined && bis !== undefined && von > bis) return null;
      return {
        kind: "date-range",
        ...(von !== undefined && { von }),
        ...(bis !== undefined && { bis }),
      };
    }
    case "flag": {
      const raw = readValue(params, facet);
      return raw === "true" || raw === "1" ? { kind: "flag", on: true } : null;
    }
  }
}

function clampPage(n: number): number {
  return Math.min(Math.max(n, 1), PAGE_MAX);
}

/**
 * `page=5`, or A's run of appended pages `page=4-6` (from 4 to 6). A run
 * that is no run (`6-6`, `7-3`) reads as its last page; garbage as page 1.
 */
function parsePage(v: string | null): { page: number; from?: number } {
  if (v === null) return { page: 1 };
  if (/^\d{1,6}$/.test(v)) return { page: clampPage(Number(v)) };
  const m = /^(\d{1,6})-(\d{1,6})$/.exec(v);
  if (!m) return { page: 1 };
  const page = clampPage(Number(m[2]));
  const from = clampPage(Number(m[1]));
  return from < page ? { page, from } : { page };
}

/** `?pro=`: a size the def offers, kept only when it is not the default. */
function parseSize(def: ListQueryDef, v: string | null): number | undefined {
  if (v === null || !/^\d{1,4}$/.test(v)) return undefined;
  const n = Number(v);
  if (!pageSizesOf(def).includes(n) || n === defaultPageSize(def))
    return undefined;
  return n;
}

function toParams(input: URLSearchParams | string | URL): URLSearchParams {
  if (input instanceof URL) return new URLSearchParams(input.search);
  return new URLSearchParams(input);
}

/** Parse the def's own params, ignoring everything else. */
function parseOwn(def: ListQueryDef, params: URLSearchParams): ListQueryState {
  const state = emptyState();
  state.q = normaliseQ(params.get("q"));
  for (const facet of def.facets) {
    const value = parseFacet(facet, params, def);
    if (value) state.filters[facet.key] = value;
  }
  const sort = params.get("sort");
  if (sort && def.sort?.some((s) => s.key === sort)) {
    state.sort = sort;
    const dir = params.get("dir");
    state.dir =
      dir === "asc" || dir === "desc"
        ? dir
        : (def.sort.find((s) => s.key === sort)?.dir ?? "asc");
  }
  const size = parseSize(def, params.get(SIZE_PARAM));
  if (size !== undefined) state.size = size;
  const { page, from } = parsePage(params.get("page"));
  state.page = page;
  // A run holds at most WINDOW_MAX_ROWS rows: its earliest pages give way.
  if (from !== undefined) {
    const first = Math.max(from, earliestFrom(page, pageSizeOf(def, state)));
    if (first < page) state.from = first;
  }
  return state;
}

/**
 * URL params to state. A view (`?ansicht=`) supplies its params first and
 * explicit params win over them; the view tab then reads "geändert"
 * (`isViewDirty`). An explicit EMPTY param clears what the view set
 * (`?ansicht=zu-pruefen&status=` is the view without its status), which is
 * how `serialize` writes a removed view facet. An unknown view id is dropped.
 */
export function parse(
  def: ListQueryDef,
  input: URLSearchParams | string | URL,
  options: { customViews?: readonly { id: string; params: string }[] } = {},
): ListQueryState {
  let params = toParams(input);
  if (def.migrate) params = def.migrate(params);

  const viewId = params.get(VIEW_PARAM);
  const view =
    viewId && isViewId(viewId)
      ? findView(def, viewId, options.customViews)
      : undefined;
  if (!view) return parseOwn(def, params);

  const merged = new URLSearchParams(view.params);
  const explicit = new Set<string>();
  const owned = ownedParams(def);
  for (const [k, v] of params) {
    if (!owned.has(k) || k === VIEW_PARAM) continue;
    if (!explicit.has(k)) merged.delete(k);
    explicit.add(k);
    merged.append(k, v);
  }
  const state = parseOwn(def, merged);
  state.view = view.id;
  return state;
}

/**
 * The key a view param is written under: a date-range suffix (any word read,
 * on the key or a legacy key) maps to the facet's write key, so a view stored
 * with `Von`/`Bis` neither adds dead legacy params nor escapes its cancel.
 */
function writeKeyOf(def: ListQueryDef, param: string): string {
  const write = rangeWriteWords(def);
  for (const f of def.facets) {
    if (f.kind !== "date-range") continue;
    for (const k of [f.key, ...(f.legacyKeys ?? [])]) {
      for (const w of rangeWords(def)) {
        if (param === `${k}${w.from}`) return `${f.key}${write.from}`;
        if (param === `${k}${w.to}`) return `${f.key}${write.to}`;
      }
    }
  }
  return param;
}

function findView(
  def: ListQueryDef,
  id: string,
  customViews: ViewSource = [],
): { id: string; params: string } | undefined {
  return [...(def.views ?? []), ...customViews].find((v) => v.id === id);
}

/**
 * State to params, in canonical order, owning only the def's own keys.
 *
 * Under a view, every param the view sets and the state no longer holds is
 * written EMPTY after the rest (`status=`), so `parse` does not put the
 * view's value back: removing a view's facet or sort survives the URL.
 * Custom views need `customViews` for that; built-in ones come from the def.
 */
export function serialize(
  def: ListQueryDef,
  state: ListQueryState,
  options: { customViews?: ViewSource } = {},
): URLSearchParams {
  const out = new URLSearchParams();
  if (state.view) out.set(VIEW_PARAM, state.view);
  const q = normaliseQ(state.q);
  if (q) out.set("q", q);
  const write = rangeWriteWords(def);
  const view = state.view
    ? findView(def, state.view, options.customViews)
    : undefined;
  const viewKeys = new Set(
    view ? [...new URLSearchParams(view.params).keys()] : [],
  );
  for (const facet of def.facets) {
    const v = state.filters[facet.key];
    const k = facet.key;
    if (!v || v.kind !== facet.kind) {
      // A facet with a home value, cleared: the key written empty means
      // every option (an absent key would read back as the home value).
      if (homeValue(facet)) out.set(k, "");
      continue;
    }
    switch (v.kind) {
      case "enum":
        // At home the key is left out, unless a view sets it: then the
        // home value must stand in the URL, or the view's would come back.
        if (!v.values.length) break;
        if (atHome(facet, v) && !viewKeys.has(k)) break;
        out.set(k, v.values.join(","));
        break;
      case "entity":
        if (v.ids.length) out.set(k, v.ids.join(","));
        break;
      case "money-range":
        if (v.min !== undefined) out.set(`${k}Min`, String(v.min));
        if (v.max !== undefined) out.set(`${k}Max`, String(v.max));
        break;
      case "date-range":
        if (v.von) out.set(`${k}${write.from}`, v.von);
        if (v.bis) out.set(`${k}${write.to}`, v.bis);
        break;
      case "flag":
        out.set(k, "true");
        break;
    }
  }
  if (state.sort) {
    out.set("sort", state.sort);
    if (state.dir) out.set("dir", state.dir);
  }
  if (state.from !== undefined && state.from >= 1 && state.from < state.page) {
    out.set("page", `${state.from}-${state.page}`);
  } else if (state.page > 1) out.set("page", String(state.page));
  const size = state.size;
  if (
    size !== undefined &&
    size !== defaultPageSize(def) &&
    pageSizesOf(def).includes(size)
  ) {
    out.set(SIZE_PARAM, String(size));
  }
  if (state.view) {
    if (view) {
      const owned = ownedParams(def);
      for (const k of new URLSearchParams(view.params).keys()) {
        if (
          !owned.has(k) ||
          k === VIEW_PARAM ||
          k === "page" ||
          k === SIZE_PARAM
        )
          continue;
        const w = writeKeyOf(def, k);
        if (!out.has(w)) out.set(w, "");
      }
    }
  }
  return out;
}

/**
 * The search string for `state` on top of `base`: params the def does not own
 * stay as they were (`?year=2026`, `?view=matrix`), owned ones are replaced.
 * Returns `""` or `"?…"`.
 */
export function withState(
  def: ListQueryDef,
  state: ListQueryState,
  base: URLSearchParams | string | URL = "",
  options: { customViews?: ViewSource } = {},
): string {
  const kept = toParams(base);
  const owned = ownedParams(def);
  for (const k of [...kept.keys()]) if (owned.has(k)) kept.delete(k);
  for (const [k, v] of serialize(def, state, options)) kept.append(k, v);
  // A comma is legal in a query and reads better than %2C: `status=offen,geprueft`.
  const s = kept.toString().replaceAll("%2C", ",");
  return s ? `?${s}` : "";
}

/** `?count=1`: the phone sheet's live count asks for `{ total }` only. */
export function isCountOnly(input: URLSearchParams | string | URL): boolean {
  return toParams(input).get("count") === "1";
}

/** Number of active facets (the `Filter (n)` badge). Search is not one. */
export function activeFilterCount(state: ListQueryState): number {
  return Object.keys(state.filters).length;
}

/** True when nothing narrows the list (search, facets). */
export function isUnfiltered(state: ListQueryState): boolean {
  return state.q === "" && activeFilterCount(state) === 0;
}

/** Whether two states ask the same question (view, page and page size ignored). */
export function sameQuery(
  def: ListQueryDef,
  a: ListQueryState,
  b: ListQueryState,
): boolean {
  const strip = (s: ListQueryState) =>
    serialize(def, {
      ...s,
      view: undefined,
      page: 1,
      from: undefined,
      size: undefined,
    }).toString();
  return strip(a) === strip(b);
}

/** The state a view stands for, or null for an unknown id. */
export function viewState(
  def: ListQueryDef,
  viewId: string,
  customViews: ViewSource = [],
): ListQueryState | null {
  const view = findView(def, viewId, customViews);
  if (!view) return null;
  return { ...parseOwn(def, new URLSearchParams(view.params)), view: view.id };
}

/**
 * The view a state stands for when the URL names none: `?belegFehlt=true`
 * is exactly „Beleg fehlt“, so that tab lights (and nothing offers to save
 * it again). Page and sort aside, the first identical view wins.
 */
export function matchView(
  def: ListQueryDef,
  state: ListQueryState,
  customViews: readonly { id: string; params: string }[] = [],
): string | undefined {
  if (state.view) return state.view;
  for (const v of [...(def.views ?? []), ...customViews]) {
    const vs = viewState(def, v.id, customViews);
    if (
      vs &&
      sameQuery(def, { ...vs, sort: state.sort, dir: state.dir }, state)
    ) {
      return v.id;
    }
  }
  return undefined;
}

/** "geändert": the active view's question was edited. */
export function isViewDirty(
  def: ListQueryDef,
  state: ListQueryState,
  customViews: readonly { id: string; params: string }[] = [],
): boolean {
  if (!state.view) return false;
  const base = viewState(def, state.view, customViews);
  return base !== null && !sameQuery(def, base, state);
}
