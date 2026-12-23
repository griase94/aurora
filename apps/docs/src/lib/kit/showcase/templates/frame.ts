// The code a template's frame needs, loaded once. A template already loaded
// comes back synchronously, so an `{#await}` over it renders at once: the
// frame's root element changes its tag when it learns whether the screen
// brings its own <main>, and a promise would empty the root again, which reads
// as "no <main>" and swaps the tag back, without end.
import type { Component } from "svelte";
import type { LoadedTemplate } from "./registry";

export interface TemplateView {
  Frame: Component<{
    template: LoadedTemplate;
    state?: string;
    density?: string;
  }>;
  template: LoadedTemplate;
}

const cache = new Map<string, TemplateView>();

export function templateView(id: string): TemplateView | Promise<TemplateView> {
  const hit = cache.get(id);
  if (hit) return hit;
  return Promise.all([
    import("./TemplateFrame.svelte"),
    import("./registry").then((r) => r.loadTemplate(id)),
  ]).then(([m, template]) => {
    const view = { Frame: m.default, template };
    cache.set(id, view);
    return view;
  });
}
