/**
 * `createListQuery`: the one controller a list's query row talks to.
 *
 * The URL is the committed state; the search text the person is typing is a
 * draft on top of it. That split is FilterBar's anti-clobber pattern, now
 * shared: a navigation that lands while someone is still typing never resets
 * their caret, and the draft re-syncs only when the URL changes for a reason
 * other than our own last write (Back, a reset, a view).
 *
 * - Typing updates the draft at once (client lists match on `live`), then
 *   writes the URL after `debounceMs` (200) with `replace: true`, so typing is
 *   not a trail of history entries.
 * - A facet, view, sort or reset commit is ONE `replace: false` navigation, so
 *   Back undoes the last filter. A pending search rides along in it.
 * - Every commit starts again at page 1 and keeps the page size; `more()`
 *   deepens (B, C) or appends the next page (A) with `replace`.
 * - The page size (`setPageSize`, `?pro=`) is a commit of its own, back to
 *   page 1, remembered per list in this browser (`listKey`); a list restores
 *   it once its first navigation has landed (`restorePageSize`), never in
 *   the server render.
 * - A commit that changes nothing (clearing a facet that is not set, a blur
 *   that keeps the same amount) navigates nowhere: no load, no Back entry.
 *
 * A plain-TS store (`svelte/store` contract, consumed as `$q`), not a
 * `.svelte.ts` rune module: the phase-1 probe showed `.svelte.ts` files still
 * fail this repo's ESLint parser. Core and domain-free: navigation comes in
 * as a callback (the route passes `goto`, or `replaceState` for a shallow
 * client list), so nothing here imports `$app/*`.
 */

import {
  isUnfiltered,
  isViewDirty,
  parse,
  serialize,
  viewState,
  withState,
  homeState,
  normaliseQ,
} from "../../../engines/query/codec.js";
import { tierFor } from "./tier.js";
import type { ReadonlyURL } from "../_shared/readonly-url.js";
import { CONTINUATION, type ContinuationForm } from "./knobs.js";
import { pageSizeOf, pageSizesOf } from "../../../engines/query/paging.js";
import { readPageSize, writePageSize } from "./prefs.js";
import type {
  FacetValue,
  ListQueryContext,
  ListQueryDef,
  ListQueryResult,
  ListQueryState,
  QueryTier,
} from "../../../engines/query/types.js";

export type NavigateReason = "search" | "commit" | "more";

export type ListQueryNavigate = (
  url: string,
  options: { replace: boolean; reason: NavigateReason },
) => unknown;

export interface ListQueryOptions<T = unknown> {
  navigate: ListQueryNavigate;
  /** Search debounce. Default 200 ms. */
  debounceMs?: number;
  customViews?: readonly { id: string; params: string }[];
  ctx?: ListQueryContext;
  /**
   * Client lists: answers a state over the loaded collection
   * (`runClientQuery(index, state)`). The snapshot's `result` is then the
   * answer for `live` (the draft as typed), so a keystroke repaints without
   * waiting for the URL. Server lists leave it out and pass each load's
   * result to `update`.
   */
  compute?: (state: ListQueryState) => ListQueryResult<T>;
  /**
   * How the list goes on past its first page: what `more()` does
   * („Weitere“ deepens in B and C, „Mehr anzeigen“ appends a page in A).
   * Default {@link CONTINUATION}.
   */
  continuation?: ContinuationForm;
  /**
   * The list's name for this browser's preferences: its page size is
   * remembered under it (`prefs.ts`). Without it nothing is stored.
   */
  listKey?: string;
  /**
   * Client lists: a typed draft is answered one frame later, after the
   * keystroke has painted its letter (on 2,000 members at 4× CPU the
   * second letter waited 290 ms for the filter and the rows it redrew).
   * Keystrokes inside that frame coalesce into one answer. Until it lands
   * the snapshot keeps the last answer and says `pending`. Default true
   * with `compute`.
   */
  deferDraft?: boolean;
}

export interface ListQuerySnapshot<T> {
  def: ListQueryDef;
  /** What the URL says. */
  state: ListQueryState;
  /** What the search field shows. */
  draft: string;
  /** `state` with the draft as its search: what a client list matches on. */
  live: ListQueryState;
  result: ListQueryResult<T>;
  tier: QueryTier;
  /**
   * A write is debounced or on its way and the URL does not show it yet;
   * on a client list, a typed draft whose answer lands in the next frame.
   */
  pending: boolean;
  viewDirty: boolean;
  /**
   * The facet counts of the quick row's current scope alone (no search, no
   * other facet), once an answer for that scope has been seen: what a facet
   * can give at all here (`deadFacets`), steady while a question is typed.
   */
  scopeCounts?: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

export interface ListQueryController<T> {
  subscribe(run: (value: ListQuerySnapshot<T>) => void): () => void;
  get(): ListQuerySnapshot<T>;
  /** Typing in the search field. */
  setDraft(text: string): void;
  /** Write the draft now (Enter), skipping the rest of the debounce. */
  flushSearch(): void;
  setFilter(key: string, value: FacetValue | null): void;
  /**
   * Replace every facet at once (the phone sheet's „N Treffer anzeigen“):
   * one navigation, so one Back undoes the whole batch. `replace` writes it
   * over the current history entry (the open sheet's own, so Back lands on
   * the list as it was before the sheet). Returns whether it navigated: an
   * unchanged batch does not.
   */
  setFilters(
    filters: Readonly<Record<string, FacetValue>>,
    options?: { replace?: boolean },
  ): boolean;
  toggleEnum(key: string, value: string): void;
  /**
   * „Zurücksetzen“: the search, every facet (back to its home value) and
   * the view. The sort stays: it is how the person reads the list, not a
   * filter.
   */
  reset(): void;
  setView(id: string | null): void;
  setSort(key: string | null, dir?: "asc" | "desc"): void;
  /**
   * The next rows below the ones shown, over the same history entry: B and C
   * deepen („Weitere 100 anzeigen“), A appends the next page („Mehr
   * anzeigen“, `page=4-5`).
   */
  more(): void;
  /** Go to page n (1-based) alone, as its own history entry. */
  setPage(page: number): void;
  /**
   * „Einträge pro Seite“: back to page 1 with every filter kept, as one
   * history entry; remembered for this list when it has a `listKey`. A size
   * the list does not offer is ignored.
   */
  setPageSize(size: number): void;
  /**
   * Apply the size remembered for this list when the URL names none, over
   * the same history entry. Call once the first navigation has landed (a
   * route: `afterNavigate`): the server render cannot see this browser's
   * storage, and SvelteKit refuses a shallow `replaceState` while it still
   * hydrates.
   */
  restorePageSize(): void;
  /**
   * A client list's count for a state that is not committed (the phone
   * sheet's draft). `undefined` on a server list: there the page answers
   * with `?count=1`.
   */
  countFor(state: ListQueryState): number | undefined;
  /**
   * A client list's per-option counts for a state that is not committed (the
   * phone sheet's chips under its draft). `undefined` on a server list.
   */
  countsFor(
    state: ListQueryState,
  ): Record<string, Record<string, number>> | undefined;
  /**
   * The route's data changed (call from the page's `$effect`). `keepDraft`:
   * the state goes back to `url` (a failed answer's last good question) while
   * the search field keeps what the person typed, for the retry.
   */
  update(
    url: ReadonlyURL,
    result: ListQueryResult<T>,
    options?: {
      keepDraft?: boolean;
      /**
       * A client list's collection is the same as before (only the address
       * moved): its computed answer stays, and an address that asks what the
       * state already asks emits nothing (every committed question ran the full query twice, once for the commit and once for its echo).
       */
      sameData?: boolean;
    },
  ): void;
  /** A link to `state` on this page, keeping params the list does not own. */
  hrefFor(state: ListQueryState): string;
  /** Custom views changed (saved, renamed, deleted): re-read „geändert“. */
  setCustomViews(views: readonly { id: string; params: string }[]): void;
  /** The custom views the controller knows. */
  customViews(): readonly { id: string; params: string }[];
  destroy(): void;
}

/** `next` with the sort `from` holds (none when it holds none). */
function withSort(next: ListQueryState, from: ListQueryState): ListQueryState {
  if (!from.sort) return next;
  return { ...next, sort: from.sort, ...(from.dir && { dir: from.dir }) };
}

/** `next` with the page size `from` holds: a size is how one reads, never a filter. */
function withSize(next: ListQueryState, from: ListQueryState): ListQueryState {
  return from.size === undefined ? next : { ...next, size: from.size };
}

/** `s` on its first page, without a run of appended pages. */
function firstPage(s: ListQueryState): ListQueryState {
  const { from: _from, ...rest } = s;
  return { ...rest, page: 1 };
}

export function createListQuery<T>(
  def: ListQueryDef,
  url: ReadonlyURL,
  result: ListQueryResult<T>,
  options: ListQueryOptions<T>,
): ListQueryController<T> {
  const debounceMs = options.debounceMs ?? 200;
  const continuation = options.continuation ?? CONTINUATION;
  let customViews = options.customViews ?? [];
  const subscribers = new Set<(v: ListQuerySnapshot<T>) => void>();

  let currentUrl = url;
  let state = parse(def, url, { customViews });
  let lastResult = result;
  let draft = state.q;
  /** The q our last own write carried; an incoming URL with another q is foreign. */
  let lastSentQ = state.q;
  /** Serialized state we navigated to and have not seen come back yet. */
  let expected: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** `compute`'s last answer, keyed by the live state it answered. */
  let computedKey: string | null = null;
  let computed: ListQueryResult<T> | null = null;
  /** A quiet list was opened filtered: it stays `search` (see `build`). */
  let promoted = false;
  /** A client draft whose answer waits for the next frame (`deferDraft`). */
  let provisional = false;
  /** `emit` from `setDraft`: keep the draft provisional. */
  let deferring = false;
  let frame: ReturnType<typeof setTimeout> | null = null;
  const deferDraft = !!options.compute && (options.deferDraft ?? true);
  function cancelFrame() {
    if (frame !== null) {
      clearTimeout(frame);
      frame = null;
    }
  }
  /** After the next paint: a frame, then a task (a rAF alone runs before it). */
  function afterPaint(run: () => void) {
    cancelFrame();
    const later = () => {
      frame = setTimeout(() => {
        frame = null;
        run();
      }, 0);
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(later);
    else later();
  }
  /** Facet counts per quick-row scope (`ListQuerySnapshot.scopeCounts`). */
  const scopeCounts = new Map<string, ListQueryResult<T>["facetCounts"]>();
  const quickKeys = def.facets
    .filter((f) => f.kind === "enum" && f.quick)
    .map((f) => f.key);
  /** The quick row's own part of a state, as a key; null beyond it. */
  function scopeKey(s: ListQueryState): string | null {
    if (s.q !== "") return null;
    const keys = Object.keys(s.filters);
    if (keys.some((k) => !quickKeys.includes(k))) return null;
    return quickKeys.map((k) => `${k}=${JSON.stringify(s.filters[k] ?? null)}`).join("&");
  }
  function recordScope(s: ListQueryState, r: ListQueryResult<T>) {
    const k = scopeKey(s);
    if (k !== null && r.facetCounts) scopeCounts.set(k, r.facetCounts);
  }
  function scopeOf(s: ListQueryState) {
    const k = scopeKey({ ...s, q: "", filters: Object.fromEntries(Object.entries(s.filters).filter(([f]) => quickKeys.includes(f))) });
    return k === null ? undefined : scopeCounts.get(k);
  }
  if (!options.compute) recordScope(state, result);
  let snapshot = build();

  function resultFor(live: ListQueryState): ListQueryResult<T> {
    if (!options.compute) return lastResult;
    const liveKey = serialize(def, live).toString();
    if (computed === null || liveKey !== computedKey) {
      computed = options.compute(live);
      computedKey = liveKey;
    }
    return computed;
  }

  function build(): ListQuerySnapshot<T> {
    const live = { ...state, q: normaliseQ(draft) };
    // A draft still waiting for its frame shows the last answer.
    const result = provisional && computed ? computed : resultFor(live);
    // A client answer is the live state's own; a server answer is recorded
    // when it arrives (`update`), never against a state still on its way.
    if (options.compute) recordScope(live, result);
    // Saved views promote a list past quiet like declared ones: a view the
    // person made never vanishes while its filters stay applied.
    let tier = tierFor(result.totalAll, {
      tier: def.tier,
      views: [...(def.views ?? []), ...customViews],
    });
    // A quiet list that arrives filtered (a dashboard link `?status=…`, an
    // old bookmark with `?q=`, a saved view) would show 2 of 7 rows with no
    // sign of a filter and no way back: the filter promotes it to `search`,
    // so its ResultLine says „2 von 7“ beside „Zurücksetzen“.
    // Decided here, so the server render and the client agree. Once
    // promoted it stays, so clearing the last filter never pulls the field
    // out from under the focus that cleared it.
    if (
      tier === "quiet" &&
      (promoted || !isUnfiltered(state) || !!state.view)
    ) {
      promoted = true;
      tier = "search";
    }
    return {
      def,
      state,
      draft,
      live,
      result,
      tier,
      // A client list answers the draft at once: nothing is pending for it.
      pending: options.compute ? provisional : timer !== null || expected !== null,
      viewDirty: isViewDirty(def, state, customViews),
      scopeCounts: scopeOf(state),
    };
  }

  function emit() {
    if (provisional && !deferring) {
      // Anything but the draft itself (a commit, new data) answers now.
      provisional = false;
      cancelFrame();
    }
    snapshot = build();
    for (const run of subscribers) run(snapshot);
  }

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  const key = (s: ListQueryState) =>
    serialize(def, s, { customViews }).toString();

  function go(
    next: ListQueryState,
    replace: boolean,
    reason: NavigateReason,
  ): boolean {
    const nextKey = key(next);
    if (nextKey === key(state)) {
      // Same question, same depth: nothing to load and nothing to undo.
      emit();
      return false;
    }
    lastSentQ = next.q;
    expected = nextKey;
    state = next;
    void options.navigate(
      `${currentUrl.pathname}${withState(def, next, currentUrl.search, { customViews })}`,
      {
        replace,
        reason,
      },
    );
    emit();
    return true;
  }

  /** The committed state with any pending draft folded in, at page 1. */
  function base(): ListQueryState {
    clearTimer();
    return firstPage({ ...state, q: normaliseQ(draft) });
  }

  /**
   * An answer that showed another page than the URL asks (a page past the
   * end, clamped to the last one) writes the page it shows, over the same
   * entry, so the address names what is on screen.
   */
  function followPage(shown: ListQueryResult<T>) {
    if (expected !== null || timer !== null) return;
    if (shown.total <= 0 || shown.page >= state.page) return;
    const next: ListQueryState = { ...state, page: Math.max(1, shown.page) };
    delete next.from;
    if (shown.from !== undefined && shown.from < next.page) next.from = shown.from;
    go(next, true, "more");
  }

  function commit(next: ListQueryState) {
    go(next, false, "commit");
  }

  function setFilter(key: string, value: FacetValue | null) {
    const next = base();
    const filters = { ...next.filters };
    const facet = def.facets.find((f) => f.key === key);
    if (!facet) return;
    if (value && value.kind === facet.kind) filters[key] = value;
    else delete filters[key];
    commit({ ...next, filters });
  }

  function setFilters(
    filters: Readonly<Record<string, FacetValue>>,
    opts: { replace?: boolean } = {},
  ): boolean {
    const next = base();
    const kept: Record<string, FacetValue> = {};
    for (const facet of def.facets) {
      const v = filters[facet.key];
      if (v && v.kind === facet.kind) kept[facet.key] = v;
    }
    return go({ ...next, filters: kept }, opts.replace ?? false, "commit");
  }

  return {
    subscribe(run) {
      subscribers.add(run);
      run(snapshot);
      return () => subscribers.delete(run);
    },
    get: () => snapshot,

    setDraft(text) {
      draft = text;
      clearTimer();
      if (deferDraft) {
        provisional = true;
        afterPaint(() => {
          provisional = false;
          emit();
        });
      }
      timer = setTimeout(() => {
        timer = null;
        const q = normaliseQ(draft);
        if (q === state.q) {
          emit();
          return;
        }
        go(firstPage({ ...state, q }), true, "search");
      }, debounceMs);
      deferring = deferDraft;
      emit();
      deferring = false;
    },

    flushSearch() {
      const q = normaliseQ(draft);
      clearTimer();
      if (q !== state.q) go(firstPage({ ...state, q }), true, "search");
      else emit();
    },

    setFilter,
    setFilters,

    toggleEnum(key, value) {
      const cur = state.filters[key];
      const values = cur?.kind === "enum" ? cur.values : [];
      const facet = def.facets.find((f) => f.key === key);
      const single = facet?.kind === "enum" && facet.multiple === false;
      const nextValues = values.includes(value)
        ? values.filter((v) => v !== value)
        : single
          ? [value]
          : [...values, value];
      setFilter(
        key,
        nextValues.length ? { kind: "enum", values: nextValues } : null,
      );
    },

    reset() {
      clearTimer();
      draft = "";
      commit(withSize(withSort(homeState(def), state), state));
    },

    setView(id) {
      clearTimer();
      // „Alle“ (no view) is the list's home, read in the current sort.
      const picked = id
        ? viewState(def, id, customViews)
        : withSort(homeState(def), state);
      if (!picked) return;
      const next = withSize(picked, state);
      draft = next.q;
      commit(next);
    },

    setSort(key, dir) {
      const next = base();
      if (!key) {
        delete next.sort;
        delete next.dir;
      } else {
        next.sort = key;
        next.dir = dir ?? def.sort?.find((s) => s.key === key)?.dir ?? "asc";
      }
      commit(next);
    },

    more() {
      if (continuation === "A") {
        go(
          { ...state, from: state.from ?? state.page, page: state.page + 1 },
          true,
          "more",
        );
      } else go({ ...state, page: state.page + 1 }, true, "more");
    },

    setPage(page) {
      const next: ListQueryState = { ...state, page: Math.max(1, Math.floor(page)) };
      delete next.from;
      go(next, false, "more");
    },

    setPageSize(size) {
      if (!pageSizesOf(def).includes(size)) return;
      if (options.listKey) writePageSize(options.listKey, def, size);
      const next = base();
      if (pageSizeOf(def, next) === size) {
        // The same size: nothing to load, but a pending search still lands.
        if (key(next) !== key(state)) commit(next);
        else emit();
        return;
      }
      commit({ ...next, size });
    },

    restorePageSize() {
      if (!options.listKey || state.size !== undefined) return;
      if (new URLSearchParams(currentUrl.search).has("pro")) return;
      const size = readPageSize(options.listKey, def);
      if (size === undefined || size === pageSizeOf(def, state)) return;
      go(firstPage({ ...state, size }), true, "commit");
    },

    countFor(draft) {
      return options.compute ? options.compute(draft).total : undefined;
    },

    countsFor(draft) {
      return options.compute ? options.compute(draft).facetCounts : undefined;
    },

    update(nextUrl, nextResult, updateOptions = {}) {
      const nextState = parse(def, nextUrl, { customViews });
      if (
        updateOptions.sameData &&
        options.compute &&
        !updateOptions.keepDraft &&
        key(nextState) === key(state)
      ) {
        // Our own write's echo (or an address that asks the same): nothing
        // to recompute and nothing new to say.
        currentUrl = nextUrl;
        expected = null;
        followPage(snapshot.result);
        return;
      }
      currentUrl = nextUrl;
      state = nextState;
      lastResult = nextResult;
      // New data: a client answer computed over the old collection is stale,
      // and so is what its scopes counted.
      if (options.compute && !updateOptions.sameData) {
        computed = null;
        scopeCounts.clear();
      }
      // A server answer is the counts of the question it answers.
      if (!options.compute) recordScope(state, nextResult);
      // Our write arrived, or someone else navigated (Back, a link) and it
      // is no longer coming: either way nothing is expected any more.
      expected = null;
      if (updateOptions.keepDraft) {
        // The typed text stays in the field; the state is the last good one.
        lastSentQ = state.q;
      } else if (state.q !== lastSentQ) {
        lastSentQ = state.q;
        clearTimer();
        draft = state.q;
      }
      emit();
      // A failed answer keeps the last good rows: their page is no news.
      if (!updateOptions.keepDraft) followPage(snapshot.result);
    },

    setCustomViews(views) {
      customViews = views;
      // A view id the controller did not know yet (`?ansicht=<custom>` before
      // the store was read) resolves now. Not while our own write is on its
      // way: the URL we hold is older than the state.
      if (expected === null) {
        const before = state.q;
        state = parse(def, currentUrl, { customViews });
        if (timer === null && draft === before) draft = state.q;
        lastSentQ = state.q;
      }
      emit();
    },

    customViews: () => customViews,

    hrefFor(next) {
      return `${currentUrl.pathname}${withState(def, next, currentUrl.search, { customViews })}`;
    },

    destroy() {
      clearTimer();
      cancelFrame();
      subscribers.clear();
    },
  };
}
