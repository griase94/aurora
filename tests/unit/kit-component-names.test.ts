// @vitest-environment node
/**
 * Every component a Handbuch page or a kit doc comment names exists.
 *
 * A page that says "use `SelectionBar`" or "→ SegmentedControl" is a promise
 * that the thing is there. After a rename or a deletion the sentence keeps
 * pointing at nothing, and a builder (or an agent) goes looking for a
 * component that is gone. apps/docs/scripts/kit-citations.ts `unresolvedNames()` reads
 * every backticked PascalCase name (single-hump too: `Button`,
 * `Badge`) and every "Instead" arrow target in the MDX pages, in DESIGN.md
 * and in the doc comments of ui/** and apps/docs/src/lib/kit/**, and resolves it
 * against src/lib (file names, folders, declared symbols).
 *
 * EXTERNAL names come from a library or the platform and never resolve under
 * src/lib; that list is a fact, not a debt. STALE is the debt: it can only
 * shrink, and each entry names the lane that owns the file.
 */
import { describe, expect, it } from "vitest";
import {
  knownNames,
  unresolvedNames,
} from "../../apps/docs/scripts/kit-citations";
import { itApp } from "./helpers/scan-roots";

/** Library and platform names a page may legitimately name. */
const EXTERNAL = new Set([
  "MediaQuery", // svelte/reactivity
  "ModeWatcher", // mode-watcher
  "ResizeObserver", // DOM
  "ToasterProps", // svelte-sonner
  "IntersectionObserver", // DOM
  "MutationObserver", // DOM
  "AbortSignal", // DOM (a request with a time limit)
  "CloseWatcher", // DOM (the platform Back for modals)
  "Intl", // ECMAScript
  "Number", // ECMAScript
  "CanvasText", // CSS system colour (forced colours)
  "Highlight", // CSS system colour (forced colours)
  "HighlightText", // CSS system colour (forced colours)
  "ChevronDown", // @lucide/svelte (the Select chevron)
  "ComponentProps", // svelte
  "Parameters", // TypeScript utility type
  "NaN", // ECMAScript
  "Infinity", // ECMAScript
]);

/**
 * Kit files that name a component of the application, not of the kit: today's
 * debt, which resolves only where `src/` exists. The kit's own run reads the
 * kit's files against the kit's names and lists each one here, so it cannot
 * hide behind the application. Keys are `file: Name`; the value is the lane
 * that rewrites the sentence (a kit component, or words). Shrink only, and
 * EMPTY before the split (S1).
 */
const POINTS_AT_APP: Record<string, string> = {};

/** Names that point at nothing today. Shrink only. */
// SmartFieldState resolved once the smart fields landed (29.10.2026).
const STALE: { name: string; owner: string }[] = [];

describe("component names in the Handbuch resolve", () => {
  it("knows the kit at all", () => {
    const known = knownNames();
    expect(known.has("EntityList")).toBe(true);
    expect(known.has("SegmentedControl")).toBe(true);
  });

  it("every name a kit file uses is a kit name, external, or on the points-at-app list", () => {
    // Kit files against the kit's own names, in either tree.
    const missing = unresolvedNames(true)
      .filter(
        (f) =>
          !EXTERNAL.has(f.name) && !(`${f.page}: ${f.name}` in POINTS_AT_APP),
      )
      .map((f) => `${f.page}:${f.line} names \`${f.name}\``);
    expect(
      missing,
      `Name a kit component: the split carries no reference into the application:\n${missing.join("\n")}`,
    ).toEqual([]);
  });

  it("the points-at-app list only shrinks", () => {
    const still = new Set(
      unresolvedNames(true).map((f) => `${f.page}: ${f.name}`),
    );
    const done = Object.keys(POINTS_AT_APP).filter((k) => !still.has(k));
    expect(
      done,
      `Fixed, delete from POINTS_AT_APP:\n${done.join("\n")}`,
    ).toEqual([]);
  });

  itApp(
    "every named component exists under src/lib, or is external, or is on the stale list",
    () => {
      const stale = new Set(STALE.map((s) => s.name));
      const missing = unresolvedNames()
        .filter((f) => !EXTERNAL.has(f.name) && !stale.has(f.name))
        .map((f) => `${f.page}:${f.line} names \`${f.name}\``);
      expect(
        missing,
        `Rename the reference to the component that exists, or remove it:\n${missing.join("\n")}`,
      ).toEqual([]);
    },
  );

  it("the stale list only shrinks", () => {
    const still = new Set(unresolvedNames().map((f) => f.name));
    const done = STALE.filter((s) => !still.has(s.name)).map((s) => s.name);
    expect(done, `Fixed — delete from STALE: ${done.join(", ")}`).toEqual([]);
  });
});

it("the points-at-app list stays empty: the split carries no reference into the application", () => {
  expect(Object.keys(POINTS_AT_APP)).toEqual([]);
});
