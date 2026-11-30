/**
 * A list query with no router: the Handbuch, component tests
 * drive the real controller against an in-memory URL over the fixture.
 *
 * `navigate` moves the in-memory URL and answers it with `runClientQuery`, as
 * a server list's `load` would. `latencyMs` delays that answer, so the
 * refining states (busy dot at 400 ms, the line at 1 s) can be seen; client
 * demos (`mode: "client"`) answer the draft at once through `compute`.
 */

import {
  createListQuery,
  type ListQueryController,
} from "../../../../../../../packages/svelte/src/lib/components/ui/list-query/controller.js";
import { parse } from "../../../../../../../packages/svelte/src/lib/engines/query/codec.js";
import {
  buildIndex,
  runClientQuery,
  type FieldGetter,
  type ListIndex,
} from "../../../../../../../packages/svelte/src/lib/engines/query/matcher.js";
import type { ContinuationForm } from "../../../../../../../packages/svelte/src/lib/components/ui/list-query/knobs.js";
import type {
  ListQueryContext,
  ListQueryDef,
  ListQueryResult,
  ListQueryState,
} from "../../../../../../../packages/svelte/src/lib/engines/query/types.js";

export interface DemoQueryOptions<T> {
  get?: FieldGetter<T>;
  ctx?: ListQueryContext;
  /** The starting query string, `?status=offen&q=anna`. */
  search?: string;
  /** Server demos: how long a "load" takes. Default 0. */
  latencyMs?: number;
  /**
   * The row's Buchungsjahr. With `ctx.scopeYear` the demo keeps only that
   * year's rows and answers the „In 2025: n Treffer“ offer from the others.
   */
  yearOf?: (row: T) => number;
  customViews?: readonly { id: string; params: string }[];
  /** Force the client path (compute) even for a server def. */
  client?: boolean;
  /** Which rows an answer carries and what `more()` does. Default CONTINUATION. */
  continuation?: ContinuationForm;
}

export interface DemoQuery<T> {
  query: ListQueryController<T>;
  index: ListIndex<T>;
  /** The current in-memory URL. */
  url(): URL;
  /** Every navigation the controller asked for, newest last (tests, the Handbuch log). */
  log: { url: string; replace: boolean; reason: string }[];
  destroy(): void;
}

const ORIGIN = "https://kit.invalid";

/**
 * One index per (rows, def, year) for the whole page: a docs page draws a
 * dozen screens over the same 2,000 members, and building each one's index
 * again is what made it slow. The rows are the kit's frozen fixtures.
 */
const INDEXES = new WeakMap<object, Map<string, ListIndex<unknown>>>();

function cachedIndex<T>(
  def: ListQueryDef,
  rows: readonly T[],
  yearOf: ((row: T) => number) | undefined,
  year: number | undefined,
  get: FieldGetter<T> | undefined,
): ListIndex<T> {
  const key = `${def.key}|${JSON.stringify(def.facets.map((f) => f.key))}|${def.views?.length ?? 0}|${yearOf && year !== undefined ? year : "all"}`;
  let byKey = INDEXES.get(rows);
  if (!byKey) INDEXES.set(rows, (byKey = new Map()));
  const hit = byKey.get(key);
  if (hit) return hit as ListIndex<T>;
  const scoped =
    yearOf && year !== undefined
      ? rows.filter((r) => yearOf(r) === year)
      : rows;
  const index = buildIndex(def, scoped, { get });
  byKey.set(key, index as ListIndex<unknown>);
  return index;
}

export function createDemoQuery<T>(
  def: ListQueryDef,
  rows: readonly T[],
  options: DemoQueryOptions<T> = {},
): DemoQuery<T> {
  const ctx = options.ctx ?? {};
  const scopeYear = ctx.scopeYear;
  const yearOf = options.yearOf;
  const index = cachedIndex(def, rows, yearOf, scopeYear, options.get);
  const others = new Map<number, ListIndex<T>>();
  if (yearOf && scopeYear !== undefined && def.scope) {
    for (const y of [scopeYear - 1, scopeYear + 1]) {
      const yr = cachedIndex(def, rows, yearOf, y, options.get);
      if (yr.entries.length) others.set(y, yr);
    }
  }

  function answer(state: ListQueryState): ListQueryResult<T> {
    const r = runClientQuery(index, state, {
      ctx,
      ...(options.continuation && { continuation: options.continuation }),
    });
    if (
      r.total === 0 &&
      others.size > 0 &&
      (state.q || Object.keys(state.filters).length)
    ) {
      const elsewhere: { year: number; count: number }[] = [];
      for (const [year, idx] of others) {
        const n = runClientQuery(
          idx,
          { ...state, page: 1 },
          { ctx: { ...ctx, scopeYear: year } },
        ).total;
        if (n > 0) elsewhere.push({ year, count: n });
      }
      if (elsewhere.length) r.scopeElsewhere = elsewhere;
    }
    return r;
  }

  let url = new URL(`${ORIGIN}/demo${options.search ?? ""}`);
  const log: DemoQuery<T>["log"] = [];
  const client = options.client ?? def.mode === "client";
  const customViews = options.customViews ?? [];
  const initial = answer(parse(def, url, { customViews }));
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const query: ListQueryController<T> = createListQuery(def, url, initial, {
    ctx,
    customViews,
    ...(options.continuation && { continuation: options.continuation }),
    compute: client ? answer : undefined,
    navigate(next, { replace, reason }) {
      url = new URL(next, url);
      log.push({ url: `${url.pathname}${url.search}`, replace, reason });
      const target = url;
      const land = () =>
        query.update(
          target,
          answer(parse(def, target, { customViews: query.customViews() })),
        );
      const ms = options.latencyMs ?? 0;
      if (ms > 0) {
        const t = setTimeout(() => {
          timers.delete(t);
          land();
        }, ms);
        timers.add(t);
      } else {
        queueMicrotask(land);
      }
    },
  });

  return {
    query,
    index,
    url: () => url,
    log,
    destroy() {
      for (const t of timers) clearTimeout(t);
      query.destroy();
    },
  };
}
