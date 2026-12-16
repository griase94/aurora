/**
 * `createServerList`: how a server list moves between questions without
 * leaving its page.
 *
 * A page navigation (SvelteKit's `goto`) would re-run the route's load for
 * every refinement, and a failed load replaces the whole screen with the error
 * page: the head, the chips and the rows a person was reading are gone, which
 * is the opposite of what a refinement may do. A server list therefore writes
 * the URL as a history entry of its own (shallow `pushState`/`replaceState`,
 * handed in by the route) and asks its JSON endpoint for the answer:
 *
 * - the rows on screen stay at full opacity until the new answer lands (the
 *   controller's `pending` drives the busy dot and line);
 * - an answer that fails keeps the last good rows and turns the ResultLine
 *   into its error callout („Nochmal versuchen“); offline it says so and the
 *   query row goes inert until the device is back;
 * - only the newest question is answered: an older request still on its way
 *   is aborted, so a slow answer never overwrites a newer one;
 * - Back and Forward (`popstate`) and „Nochmal versuchen“ ask the endpoint
 *   for the URL they land on (`load`).
 *
 * Core and domain-free: the history writes, the fetch and the online check
 * come in from the route, so nothing here imports `$app/*`.
 */

import type { ListQueryController, ListQueryNavigate } from "./controller.js";
import type { ResultStatus } from "./row-model.js";
import { asURL, type ReadonlyURL } from "../_shared/readonly-url.js";
import type { ListQueryResult } from "../../../engines/query/types.js";

export interface ServerListOptions<T> {
  /** The page's origin, to resolve the controller's path-and-query URLs. */
  origin: string;
  /** A history entry for a commit (SvelteKit `pushState(url, {})`). */
  pushState: (url: string) => void;
  /** The same entry rewritten, for typing and continuation (`replaceState`). */
  replaceState: (url: string) => void;
  /** The list's answer for a URL (its JSON endpoint). Rejects on failure. */
  fetchResult: (url: URL, signal: AbortSignal) => Promise<ListQueryResult<T>>;
  /** Whether the device is offline now (`!navigator.onLine`). */
  isOffline?: () => boolean;
  /** The list's state changed: ok, a failed answer, or offline. */
  onStatus: (status: ResultStatus) => void;
}

export interface ServerList<T> {
  /** The controller's `navigate` option. */
  navigate: ListQueryNavigate;
  /** Wire the controller (created with `navigate`) and its first answer. */
  attach(
    controller: ListQueryController<T>,
    initial: ListQueryResult<T> | null,
    /** The question `initial` answers (the page's URL). */
    url?: ReadonlyURL,
  ): void;
  /** Ask the endpoint for `url` (Back/Forward, „Nochmal versuchen“). */
  load(url: ReadonlyURL): Promise<void>;
  /** A fresh answer from the page's own load (an invalidation, a link). */
  accept(url: ReadonlyURL, result: ListQueryResult<T>): void;
  destroy(): void;
}

export function createServerList<T>(
  options: ServerListOptions<T>,
): ServerList<T> {
  let controller: ListQueryController<T> | null = null;
  let lastGood: ListQueryResult<T> | null = null;
  /** The question `lastGood` answers: a failed answer goes back to it. */
  let lastGoodUrl: ReadonlyURL | null = null;
  let inflight: AbortController | null = null;

  async function load(url: ReadonlyURL): Promise<void> {
    inflight?.abort();
    const mine = new AbortController();
    inflight = mine;
    try {
      const result = await options.fetchResult(asURL(url), mine.signal);
      if (mine.signal.aborted) return;
      inflight = null;
      lastGood = result;
      lastGoodUrl = url;
      options.onStatus("ok");
      controller?.update(url, result);
    } catch {
      if (mine.signal.aborted) return;
      inflight = null;
      options.onStatus(options.isOffline?.() ? "offline" : "error");
      // The rows stay the last good answer, and so do the chips, the
      // triggers, the count and the sum that describe them (a pressed
      // „Abgelehnt“ over the Offen rows): the controls go back to the last
      // good question. The address bar keeps the new one, so „Nochmal
      // versuchen“ and a reload ask it again, and the search field keeps
      // what was typed. Without a good answer (the very first one failed)
      // the list holds nothing to keep.
      if (lastGood && lastGoodUrl) {
        controller?.update(lastGoodUrl, lastGood, { keepDraft: true });
      } else controller?.update(url, emptyResult<T>());
    }
  }

  return {
    navigate(url, { replace }) {
      if (replace) options.replaceState(url);
      else options.pushState(url);
      return load(new URL(url, options.origin));
    },
    attach(c, initial, url) {
      controller = c;
      lastGood = initial;
      lastGoodUrl = initial ? (url ?? null) : null;
    },
    load,
    accept(url, result) {
      inflight?.abort();
      inflight = null;
      lastGood = result;
      lastGoodUrl = url;
      options.onStatus("ok");
      controller?.update(url, result);
    },
    destroy() {
      inflight?.abort();
      inflight = null;
      controller = null;
    },
  };
}

/** No rows and no numbers: what a list holds before its first answer. */
export function emptyResult<T>(): ListQueryResult<T> {
  return { rows: [], total: 0, totalAll: 0, page: 1, hasMore: false };
}
