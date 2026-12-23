// Every page but Home is imported when it is first visited, so the first
// load carries the chrome, the index and the hero, not every chapter.
// A page already loaded comes back synchronously: an `{#await}` over it
// renders at once instead of flashing its pending state.
const cache = new Map<string, unknown>();

function lazy<T>(
  key: string,
  load: () => Promise<{ default: T }>,
): () => T | Promise<T> {
  return () => {
    const hit = cache.get(key) as T | undefined;
    if (hit) return hit;
    return load().then((m) => {
      cache.set(key, m.default);
      return m.default;
    });
  };
}

export const PAGES = {
  all: lazy("all", () => import("./All.svelte")),
  status: lazy("status", () => import("./Status.svelte")),
  component: lazy("component", () => import("./ComponentPage.svelte")),
  stub: lazy("stub", () => import("./StubPage.svelte")),
  colour: lazy("colour", () => import("./foundations/Colour.svelte")),
  duo: lazy("duo", () => import("./foundations/Duo.svelte")),
  type: lazy("type", () => import("./foundations/Type.svelte")),
  shape: lazy("shape", () => import("./foundations/Shape.svelte")),
  motion: lazy("motion", () => import("./foundations/Motion.svelte")),
  density: lazy("density", () => import("./foundations/Density.svelte")),
  icons: lazy("icons", () => import("./foundations/Icons.svelte")),
  adopt: lazy("adopt", () => import("./Adopt.svelte")),
  review: lazy("review", () => import("./patterns/AuslageReview.svelte")),
  compose: lazy("compose", () => import("./patterns/ComposeKasse.svelte")),
  templates: lazy(
    "templates",
    () => import("./templates/TemplatesIndex.svelte"),
  ),
  template: lazy("template", () => import("./templates/TemplatePage.svelte")),
  tour: lazy("tour", () => import("./Tour.svelte")),
};
