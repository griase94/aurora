/**
 * The Handbuch's router: the AuroraContext router (app#648) every story in the
 * docs Storybook runs under, in place of the SvelteKit framework's `$app`
 * mocks (app#663). `.storybook/preview.ts` makes it the fallback and starts each
 * story with `beginStory(parameters.auroraRouter)`.
 *
 * It behaves as the story saw SvelteKit under @storybook/sveltekit, so no
 * story or spec notices the switch:
 *
 * - the page starts at the preview's origin with no state, or where the
 *   story's `parameters.auroraRouter.page` says;
 * - `goto`, `pushState` and `replaceState` change nothing by themselves:
 *   each calls the story's function of that name, or logs a Storybook
 *   action. A story that needs its sheet to open hands over
 *   `statefulPushState`, which writes the state for real;
 * - there is no browser history entry of its own (`historyIndex` is null,
 *   `hasShallowEntry` false), so an overlay closes without going Back.
 *
 * Link clicks inside a story are the job of `.storybook/RouterProvider.svelte`
 * (`parameters.auroraRouter.hrefs`).
 *
 * For stories only. Nothing in the app or the packages imports this file.
 */
import { action } from "storybook/actions";
import type {
  AuroraNavigateOptions,
  AuroraPageState,
  AuroraRouter,
} from "@aurora/svelte/context";

/** What a link click inside a story does instead of navigating the preview. */
export type HrefHandler =
  | ((to: string, event: MouseEvent) => void)
  | { callback: (to: string, event: MouseEvent) => void; asRegex?: boolean };

/** `parameters.auroraRouter`: deep-merged from the preview, the file and the story. */
export interface RouterParameters {
  /** Where the story's page stands. Default: the preview's origin, no state. */
  page?: { url?: URL; state?: AuroraPageState };
  goto?: (href: string, options?: AuroraNavigateOptions) => void;
  pushState?: (href: string, state: Record<string, unknown>) => void;
  replaceState?: (href: string, state: Record<string, unknown>) => void;
  /** Link handlers by href (exact, or a pattern with `asRegex`). */
  hrefs?: Record<string, HrefHandler>;
}

let pageUrl = $state.raw(new URL(location.origin));
let pageState = $state.raw<AuroraPageState>({});
let current: RouterParameters = {};

/** Reset the page for a story that is about to render. */
export function beginStory(parameters: RouterParameters | undefined): void {
  current = parameters ?? {};
  // A plain URL, as SvelteKit's `page.url` is: the router replaces it whole
  // and never mutates it, so no part of it needs to be reactive.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  pageUrl = current.page?.url ?? new URL(location.origin);
  pageState = current.page?.state ?? {};
}

/** The parameters of the story on screen. */
export function storyRouterParameters(): RouterParameters {
  return current;
}

export const storybookRouter: AuroraRouter = {
  get url() {
    return pageUrl;
  },
  get state() {
    return pageState;
  },
  async goto(href, options) {
    (current.goto ?? action("goto"))(href, options);
  },
  pushState(href, state) {
    (current.pushState ?? action("pushState"))(href, state);
  },
  replaceState(href, state) {
    (current.replaceState ?? action("replaceState"))(href, state);
  },
  historyIndex() {
    return null;
  },
  hasShallowEntry() {
    return false;
  },
};

/**
 * A `pushState` that really pushes state. Wire it in as
 * `parameters.auroraRouter.pushState` (and `replaceState`) and a component's
 * `router.state.<key>` reads see what it wrote, so the sheet it gates opens.
 */
export function statefulPushState(
  _url: string,
  state: Record<string, unknown>,
): void {
  pageState = state;
}

/**
 * The dismissal half. A sheet closes itself with `history.back()`, which in
 * the preview iframe would pop Storybook's own entry and take the story with
 * it. This replaces the method for one story and clears the state instead,
 * which is what a real `back()` out of a pushed entry would do. Returns the
 * undo function; call it from the story's cleanup.
 */
export function mockHistoryBack(): () => void {
  const own = Object.getOwnPropertyDescriptor(history, "back");
  history.back = () => {
    pageState = {};
  };
  return () => {
    // Back to what `history.back` was: the History prototype's own method,
    // unless something had already put one on this object.
    if (own) Object.defineProperty(history, "back", own);
    else Reflect.deleteProperty(history, "back");
  };
}

/** Seed for `parameters.auroraRouter.page`: a URL and nothing else. */
export function pageAt(pathname: string): { url: URL } {
  // A seed the router stores whole (see beginStory), never mutated.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  return { url: new URL(pathname, "https://app.example.test") };
}
