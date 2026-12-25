/**
 * AuroraRouter: the one seam through which Aurora components read the URL,
 * keep an overlay's open state in history (shallow routing) and navigate
 * (the router slice). Core imports no `$app/*`: an app hands its router
 * in through the AuroraContext (`provideAurora({ router })`), and SvelteKit
 * apps use the adapter in `$lib/aurora/sveltekit.ts`.
 *
 * Without a provider, `historyRouter()` below is in effect: shallow state on
 * the History API, and navigation as a plain link would do it (a full page
 * load). That is the safe default for a host that has no client router.
 */
import { createSubscriber } from "svelte/reactivity";

/** The shallow-routing state of the current history entry. */
export type AuroraPageState = Readonly<Record<string, unknown>>;

export interface AuroraNavigateOptions {
  /** Replace the current history entry instead of adding one. */
  replaceState?: boolean;
  /** Keep the focused element focused across the navigation. */
  keepFocus?: boolean;
  /** Keep the scroll position. */
  noScroll?: boolean;
}

export interface AuroraRouter {
  /** The current URL. Reactive: a `$derived` that reads it follows navigation. */
  readonly url: URL;
  /**
   * The current history entry's shallow state (an open sheet's flag, a date
   * picker's id). Reactive. Empty when nothing was pushed.
   */
  readonly state: AuroraPageState;
  /**
   * Navigate to `href`. The caller passes a finished in-app address (base
   * path included); the router does not resolve it again.
   */
  goto(href: string, options?: AuroraNavigateOptions): Promise<void>;
  /**
   * Add a history entry carrying `state`; `href` "" keeps the URL. `state` and
   * `historyIndex()` answer for that entry as soon as this returns, also where
   * the host adds it later; if the host refuses it, for the old one again.
   */
  pushState(href: string, state: Record<string, unknown>): void;
  /** Rewrite the current entry's state; `href` "" keeps the URL. */
  replaceState(href: string, state: Record<string, unknown>): void;
  /**
   * Where the current entry sits in browser history as this router counts
   * it. The number stays put while the entry's state is replaced, so an
   * overlay can tell "my entry is still on top" and go Back only over an
   * entry it pushed. `null` when the router does not keep its shallow state
   * in browser history (a memory router or a stand-in): an overlay must then
   * never call `history.back()`, which would leave the page.
   */
  historyIndex(): number | null;
  /**
   * True when the current history entry is one this router pushed with
   * shallow state, so `history.back()` leaves that state and stays on the
   * page. False for a router that keeps no shallow state in browser history,
   * and while a pushed entry has not been added yet. A router whose
   * `historyIndex()` is a number has to report its entry here once it is
   * there: until then a surface neither goes Back nor takes a Back as its own.
   */
  hasShallowEntry(): boolean;
}

/** Where `historyRouter` keeps its state inside `history.state`. */
const STATE_KEY = "aurora:state";
const INDEX_KEY = "aurora:index";
const EMPTY: AuroraPageState = Object.freeze({});
/** The URL a router without a window reports (SSR, a Node test). */
const NO_WINDOW_URL = "http://localhost/";

type HistoryRecord = {
  [STATE_KEY]?: Record<string, unknown>;
  [INDEX_KEY]?: number;
};

function entry(): HistoryRecord | null {
  const s: unknown = history.state;
  return typeof s === "object" && s !== null ? (s as HistoryRecord) : null;
}

/**
 * The default router. Shallow state lives in `history.state` under its own
 * keys, and Back or Forward (popstate) updates every reader. `goto` is a
 * plain navigation: `location.assign`, or `location.replace` with
 * `replaceState`. A host with a client router of its own provides that
 * router instead; this one never pretends to be one.
 */
function createHistoryRouter(): AuroraRouter {
  let notify: (() => void) | null = null;
  const subscribe = createSubscriber((update) => {
    notify = update;
    window.addEventListener("popstate", update);
    return () => {
      window.removeEventListener("popstate", update);
      notify = null;
    };
  });
  const hasWindow = () => typeof window !== "undefined";

  function write(
    method: "pushState" | "replaceState",
    href: string,
    state: Record<string, unknown>,
  ): void {
    if (!hasWindow()) return;
    const current = entry()?.[INDEX_KEY] ?? 0;
    const index = method === "pushState" ? current + 1 : current;
    history[method](
      { ...entry(), [STATE_KEY]: state, [INDEX_KEY]: index },
      "",
      href === "" ? undefined : href,
    );
    notify?.();
  }

  return {
    get url() {
      if (!hasWindow()) return new URL(NO_WINDOW_URL);
      subscribe();
      return new URL(location.href);
    },
    get state() {
      if (!hasWindow()) return EMPTY;
      subscribe();
      return entry()?.[STATE_KEY] ?? EMPTY;
    },
    async goto(href, options = {}) {
      if (!hasWindow()) return;
      if (options.replaceState) location.replace(href);
      else location.assign(href);
    },
    pushState: (href, state) => write("pushState", href, state),
    replaceState: (href, state) => write("replaceState", href, state),
    historyIndex() {
      if (!hasWindow()) return null;
      return entry()?.[INDEX_KEY] ?? 0;
    },
    hasShallowEntry() {
      if (!hasWindow()) return false;
      const state = entry()?.[STATE_KEY];
      return state !== undefined && Object.keys(state).length > 0;
    },
  };
}

let shared: AuroraRouter | undefined;

/** The History API router, one per document. */
export function historyRouter(): AuroraRouter {
  return (shared ??= createHistoryRouter());
}

/** What `memoryRouter` was asked to do, oldest first. */
export type AuroraRouterCall =
  | { kind: "goto"; href: string; options: AuroraNavigateOptions }
  | {
      kind: "pushState" | "replaceState";
      href: string;
      state: Record<string, unknown>;
    };

export interface MemoryRouter extends AuroraRouter {
  /** Every navigation and state write, for a test to assert on. */
  readonly calls: readonly AuroraRouterCall[];
}

/**
 * A router that keeps its URL and shallow state in memory: `goto` moves the
 * URL, `pushState` and `replaceState` write the state, and nothing touches
 * browser history (`historyIndex` is null, so overlays never go Back). For
 * tests, specimens and hosts that render Aurora where the address bar is not
 * theirs. Reactive like any router.
 */
export function memoryRouter(start = NO_WINDOW_URL): MemoryRouter {
  let url = new URL(start);
  let state: AuroraPageState = EMPTY;
  const calls: AuroraRouterCall[] = [];
  let notify: (() => void) | null = null;
  const subscribe = createSubscriber((update) => {
    notify = update;
    return () => {
      notify = null;
    };
  });
  function write(
    kind: "pushState" | "replaceState",
    href: string,
    next: Record<string, unknown>,
  ): void {
    calls.push({ kind, href, state: next });
    if (href !== "") url = new URL(href, url);
    state = next;
    notify?.();
  }
  return {
    get url() {
      subscribe();
      return new URL(url);
    },
    get state() {
      subscribe();
      return state;
    },
    calls,
    async goto(href, options = {}) {
      calls.push({ kind: "goto", href, options });
      url = new URL(href, url);
      notify?.();
    },
    pushState: (href, next) => write("pushState", href, next),
    replaceState: (href, next) => write("replaceState", href, next),
    historyIndex: () => null,
    hasShallowEntry: () => false,
  };
}
