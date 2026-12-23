// Aurora's screen templates, found by a glob of `template.json` under
// packages/svelte/templates. Adding a folder is the whole registration.
//
// The manifests are read at once (the sidebar, the search and the routes list
// the templates); a screen and its fixtures load only in the frame that shows
// them.
import type { Component, Snippet } from "svelte";

/** The manifest's shape: packages/svelte/templates/template.schema.json. */
export interface TemplateManifest {
  id: string;
  title: string;
  purpose: string;
  status: "beta" | "stable" | "deprecated";
  /** Where the screen sits in an app. */
  frame: "app" | "public" | "stage";
  useWhen: string[];
  /** Search words: what `aurora-templates list <words>` ranks by. */
  keywords: string[];
  /** The named places an app changes first, in order. */
  adapt: { place: string; change: string }[];
  notFor: { case: string; instead: string }[];
  files: {
    path: string;
    role: "screen" | "part" | "layout" | "module" | "fixtures";
    to?: string;
  }[];
  /** Every `@aurora/svelte/<entry>` the template imports. */
  entries: string[];
  /** The props of the screen component. */
  data: { prop: string; type: string; required?: boolean; meaning: string }[];
  states: { id: string; title: string; note?: string }[];
  decisions: {
    id: string;
    question: string;
    default: string;
    options?: string[];
  }[];
  gaps: { what: string; standIn: string; issue?: string }[];
}

export type ScreenProps = Record<string, unknown>;
/** What a fixture may ask of its host: show another state in place. */
export interface Demo {
  go(state: string): void;
}
export type Fixtures = (demo: Demo) => Record<string, ScreenProps>;

/** From this folder to the templates. Vite reads a glob as a literal, so the globs below repeat it. */
const TEMPLATES_ROOT = "../../../../../../../packages/svelte/templates";

const manifests = import.meta.glob<TemplateManifest>(
  "../../../../../../../packages/svelte/templates/*/template.json",
  { eager: true, import: "default" },
);
const components = import.meta.glob<unknown>(
  "../../../../../../../packages/svelte/templates/*/*.svelte",
  { import: "default" },
);
const fixtures = import.meta.glob<Fixtures>(
  "../../../../../../../packages/svelte/templates/*/fixtures.ts",
  { import: "states" },
);

export const TEMPLATES: TemplateManifest[] = Object.values(manifests).sort(
  (a, b) => a.title.localeCompare(b.title),
);
export const TEMPLATE_BY_ID = new Map(TEMPLATES.map((m) => [m.id, m]));

export interface LoadedTemplate {
  manifest: TemplateManifest;
  Screen: Component<ScreenProps>;
  /** The frame the template brings for an app that has none (role `layout`). */
  Layout?: Component<{ children: Snippet }>;
  states: Fixtures;
}

/** A template's screen, its layout and its fixtures, loaded when a frame shows it. */
export async function loadTemplate(id: string): Promise<LoadedTemplate> {
  const manifest = TEMPLATE_BY_ID.get(id);
  const dir = `${TEMPLATES_ROOT}/${id}`;
  const loader = (role: "screen" | "layout") => {
    const file = manifest?.files.find((f) => f.role === role);
    return file && components[`${dir}/${file.path}`];
  };
  const loadScreen = loader("screen");
  const loadStates = fixtures[`${dir}/fixtures.ts`];
  if (!manifest || !loadScreen || !loadStates)
    throw new Error(`No screen template "${id}" with a screen and fixtures`);
  const [Screen, Layout, states] = await Promise.all([
    loadScreen(),
    loader("layout")?.(),
    loadStates(),
  ]);
  return {
    manifest,
    Screen: Screen as LoadedTemplate["Screen"],
    Layout: Layout as LoadedTemplate["Layout"],
    states,
  };
}
