/**
 * The SvelteKit adapter for Aurora's router seam: the one Aurora file
 * that imports `$app/*`. At the split it becomes the `@aurora/svelte/sveltekit`
 * subpath, with `@sveltejs/kit` an optional peer, so an app without SvelteKit
 * never loads it.
 *
 * Provide it once at the app root, together with the locale and the zone:
 *
 *   provideAurora({ locale: "de-DE", timeZone: "Europe/Berlin", router: sveltekitRouter });
 *
 * Every Aurora component below then reads `page.url` and `page.state` and
 * navigates with SvelteKit's `goto`, `pushState` and `replaceState`, exactly
 * as when the components imported `$app/*` themselves.
 */
import { DEV } from "esm-env";
import { createSubscriber } from "svelte/reactivity";
import { page } from "$app/state";
import { goto, pushState, replaceState } from "$app/navigation";
import { VERSION } from "@sveltejs/kit";
import type {
  AuroraNavigateOptions,
  AuroraPageState,
  AuroraRouter,
} from "./components/ui/_shared/aurora-context.js";
import { asURL } from "./components/ui/_shared/readonly-url.js";

/**
 * SvelteKit's own keys in `history.state` (its client router writes them).
 * Kit 2 keeps the entry index and the shallow states in two keys; kit 3 keeps
 * one record, `sveltekit:metadata`, whose `pageUrl` only a shallow entry
 * (`pushState`, `replaceState`) carries.
 */
const HISTORY_INDEX_KEY = "sveltekit:history";
const STATES_KEY = "sveltekit:states";
const METADATA_KEY = "sveltekit:metadata";

/** SvelteKit's record of the current entry, or `undefined` (SSR, no entry). */
function kitEntry(key: string): unknown {
  if (typeof history === "undefined") return undefined;
  const s: unknown = history.state;
  return typeof s === "object" && s !== null
    ? (s as Record<string, unknown>)[key]
    : undefined;
}

/** Kit 3's metadata record of the current entry, or `undefined`. */
function kitMetadata(): Record<string, unknown> | undefined {
  const m = kitEntry(METADATA_KEY);
  return typeof m === "object" && m !== null
    ? (m as Record<string, unknown>)
    : undefined;
}

/** The index of the entry the browser is on, or `null`. */
function entryIndex(): number | null {
  const index = kitMetadata()?.historyIndex ?? kitEntry(HISTORY_INDEX_KEY);
  return typeof index === "number" ? index : null;
}

/** The newest entry kit 3 was asked to write and has not finished with. */
let coming: { index: number | null; state: AuroraPageState } | null = null;
let notify: (() => void) | null = null;
/** Tells readers of `state` that `coming` changed; `page.state` tells the rest. */
const subscribe = createSubscriber((update) => {
  notify = update;
  return () => {
    notify = null;
  };
});

/**
 * Kit 2 has written the entry when `pushState` or `replaceState` returns. Kit
 * 3 resolves the route first and returns a promise. Aurora's router seam is
 * synchronous, so until that settles the router answers for the coming entry.
 * A rejection (route missing, external URL) brings the old entry back and, in
 * dev, is logged: no unhandled rejection.
 */
function settle(result: unknown, added: 0 | 1, state: AuroraPageState): void {
  if (result === undefined) return;
  const index = coming ? coming.index : entryIndex();
  const mine = { index: index === null ? null : index + added, state };
  coming = mine;
  notify?.();
  void Promise.resolve(result)
    .catch((error: unknown) => {
      if (DEV) console.warn("sveltekitRouter: navigation failed", error);
    })
    .then(() => {
      if (coming !== mine) return;
      coming = null;
      notify?.();
    });
}

/**
 * Aurora's navigate options as the installed SvelteKit major understands them.
 * Kit 2 takes them as they are. Kit 3 removed `keepFocus` and `noScroll`
 * (both became `reset: false`, which leaves focus and scroll alone) and
 * renamed `replaceState` to `replace`; it has no option for one without the
 * other, so either of the two keeps both.
 */
export function kitGotoOptions(
  options: AuroraNavigateOptions | undefined,
  major: number,
): Record<string, unknown> | undefined {
  // An interface has no index signature; the options are a plain record.
  if (options === undefined || !(major >= 3))
    return options as Record<string, unknown> | undefined;
  const { replaceState, keepFocus, noScroll } = options;
  const out: Record<string, unknown> = {};
  if (replaceState !== undefined) out.replace = replaceState;
  if (keepFocus || noScroll) out.reset = false;
  return out;
}

/** The router of the SvelteKit app it runs in. */
export const sveltekitRouter: AuroraRouter = {
  get url() {
    // Kit 3 types `page.url` as a read-only URL (no searchParams writers),
    // which is not a `URL`; at runtime it is one, and `asURL` hands back that
    // same object. `AuroraRouter.url` stays a `URL` for the code that reads it.
    return asURL(page.url);
  },
  get state(): AuroraPageState {
    subscribe();
    if (coming) return coming.state;
    // App.PageState is an interface of named optional keys; Aurora reads it
    // as the plain record it is at runtime.
    return page.state as AuroraPageState;
  },
  // Each caller hands over a finished in-app address (AuroraRouter.goto),
  // or "" for the current one; resolving it again here would add the base
  // path twice. Hence no resolve() in the three forwards below.
  goto(href, options) {
    // Cast: the kit 3 keys (`replace`, `reset`) are not in kit 2's types.
    const kitOptions = kitGotoOptions(
      options,
      Number.parseInt(VERSION, 10),
    ) as Parameters<typeof goto>[1];
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    return goto(href, kitOptions);
  },
  pushState(href, state) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    settle(pushState(href, state as App.PageState), 1, state);
  },
  replaceState(href, state) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    settle(replaceState(href, state as App.PageState), 0, state);
  },
  historyIndex() {
    return coming ? coming.index : entryIndex();
  },
  hasShallowEntry() {
    // Pushed but not there yet: Back would leave the entry below it.
    if (coming && coming.index !== entryIndex()) return false;
    // Kit 3: only a shallow entry carries `pageUrl`, and like kit 2 it only
    // counts when it holds state (a `replaceState` with `{}` leaves none).
    // Kit 2: SvelteKit's `pushState` leaves a non-empty `sveltekit:states`;
    // a stand-in that only writes `page.state` leaves none.
    const meta = kitMetadata();
    if (meta !== undefined) {
      return (
        typeof meta.pageUrl === "string" &&
        Object.keys((page.state as object | null) ?? {}).length > 0
      );
    }
    const states = kitEntry(STATES_KEY);
    return (
      typeof states === "object" &&
      states !== null &&
      Object.keys(states).length > 0
    );
  },
};
