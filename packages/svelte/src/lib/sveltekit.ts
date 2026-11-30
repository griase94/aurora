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
import { page } from "$app/state";
import { goto, pushState, replaceState } from "$app/navigation";
import type {
  AuroraPageState,
  AuroraRouter,
} from "./components/ui/_shared/aurora-context.js";

/** SvelteKit's own keys in `history.state` (its client router writes them). */
const HISTORY_INDEX_KEY = "sveltekit:history";
const STATES_KEY = "sveltekit:states";

/** SvelteKit's record of the current entry, or `undefined` (SSR, no entry). */
function kitEntry(key: string): unknown {
  if (typeof history === "undefined") return undefined;
  const s: unknown = history.state;
  return typeof s === "object" && s !== null
    ? (s as Record<string, unknown>)[key]
    : undefined;
}

/** The router of the SvelteKit app it runs in. */
export const sveltekitRouter: AuroraRouter = {
  get url() {
    return page.url;
  },
  get state(): AuroraPageState {
    // App.PageState is an interface of named optional keys; Aurora reads it
    // as the plain record it is at runtime.
    return page.state as AuroraPageState;
  },
  // Each caller hands over a finished in-app address (AuroraRouter.goto),
  // or "" for the current one; resolving it again here would add the base
  // path twice. Hence no resolve() in the three forwards below.
  goto(href, options) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    return goto(href, options);
  },
  pushState(href, state) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    pushState(href, state as App.PageState);
  },
  replaceState(href, state) {
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    replaceState(href, state as App.PageState);
  },
  historyIndex() {
    const index = kitEntry(HISTORY_INDEX_KEY);
    return typeof index === "number" ? index : null;
  },
  hasShallowEntry() {
    // SvelteKit's `pushState` leaves a non-empty `sveltekit:states`; a
    // stand-in that only writes `page.state` leaves none.
    const states = kitEntry(STATES_KEY);
    return (
      typeof states === "object" &&
      states !== null &&
      Object.keys(states).length > 0
    );
  },
};
