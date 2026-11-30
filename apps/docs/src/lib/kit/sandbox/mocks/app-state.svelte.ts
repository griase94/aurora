// $app/state stand-in. A rune-backed `page` so kit components that read
// page.url / page.state (FilterChips, SortButton, DatePicker sheets) react to
// the sandbox's own navigation mocks exactly as they do under SvelteKit.
// Types only: a sandbox that renders an older commit pairs these stand-ins with its
// src/lib, so nothing here may import Aurora at runtime.
import type { AuroraRouter } from "../../../../../../../packages/svelte/src/lib/components/ui/_shared/aurora-context";
import { sampleIllustration } from "../../empty-state/sample-illustration";
type PageShape = {
  url: URL;
  params: Record<string, string>;
  route: { id: string | null };
  status: number;
  error: null;
  data: Record<string, unknown>;
  form: unknown;
  state: Record<string, unknown>;
};

export const page: PageShape = $state({
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- replaced whole by goto(), never mutated
  url: new URL("https://kit-sandbox.local/app"),
  params: {},
  route: { id: "/app" },
  status: 200,
  error: null,
  data: {},
  form: null,
  state: {},
});

// SvelteKit's shape when nothing navigates: every field null. Without `to`,
// AdminShell read `navigating.to !== null` as a navigation in progress and
// drew its busy bar in every frame, caught mid-run.
export const navigating = $state({
  current: null as null | object,
  from: null as null | object,
  to: null as null | object,
  type: null as null | string,
  willUnload: null as null | boolean,
  delta: null as null | number,
  complete: null as null | Promise<void>,
});
export const updated = { current: false, check: async () => false };

// The sandbox's router, as Aurora sees it (app#648). Aurora components no
// longer import `$app/*`, so the stand-ins above would not reach them; a
// sandbox has no root component of its own to provide from either (a host
// mounts its frame from outside), so this module hands its router to Aurora
// as the fallback, through the realm slot `setAuroraFallback` writes
// (AURORA_FALLBACK_KEY in aurora-context.ts). It moves `page.url` and writes
// `page.state` exactly as the `$app/navigation` stand-in does (which calls
// these), and keeps nothing in browser history, so an overlay never goes
// Back out of the sandbox.
export const sandboxRouter: AuroraRouter = {
  get url() {
    return page.url;
  },
  get state() {
    return page.state;
  },
  async goto(href) {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- replaced whole, never mutated
    page.url = new URL(href, page.url);
  },
  pushState(href, state) {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- replaced whole, never mutated
    if (href) page.url = new URL(href, page.url);
    page.state = state ?? {};
  },
  replaceState(href, state) {
    sandboxRouter.pushState(href, state);
  },
  historyIndex: () => null,
  hasShallowEntry: () => false,
};

// A first-use EmptyState draws the docs' neutral sample illustration, as an
// app's root would set its own.
(globalThis as Record<symbol, unknown>)[Symbol.for("aurora.fallback")] = {
  router: sandboxRouter,
  emptyIllustration: sampleIllustration,
};
