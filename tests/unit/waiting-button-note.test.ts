// The look that the note on the waiting button keeps. `aurora-upgrade` writes it
// into the layer of button.css, often before that file, so its rules have to
// outweigh the recipe, not to follow it.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

/** Every rule that sets a part of the waiting look (`--gate-*`): its selector, on one line. */
const setsGate = (css: string): string[] =>
  [
    ...css
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .matchAll(/([^{}]+)\{[^{}]*--gate-[a-z]+:[^{}]*\}/g),
  ].map((m) => m[1]!.replace(/\s+/g, " ").trim());

/** Attributes, classes and pseudo-classes; `:is()` counts as one of its own. */
const weight = (selector: string): number =>
  (
    selector
      .replace(/:is\(\s*(\[[^\]]+\])[^)]*\)/g, "$1")
      .match(/\[|\.|:(?!:)/g) ?? []
  ).length;

it("keeps every look it changed, and wins wherever the app's stylesheet stands", () => {
  const entry = JSON.parse(
    /```json aurora-entry\n([\s\S]*?)\n```/.exec(
      read("packages/svelte/upgrade-notes/waiting-button-look.md"),
    )![1]!,
  ) as { changes: { keep?: { css?: string } }[] };
  const kept = setsGate(entry.changes.find((c) => c.keep?.css)!.keep!.css!);
  expect(kept.map((s) => /data-look="([\w-]+)"/.exec(s)?.[1])).toEqual([
    "primary",
    "critical",
    "success",
    "critical-subtle",
    "warn-subtle",
  ]);

  const recipe = setsGate(
    read("packages/svelte/src/lib/components/ui/button/button.css"),
  );
  expect(recipe.length).toBeGreaterThan(3);
  const heaviest = Math.max(...recipe.map(weight));
  for (const s of kept) expect(weight(s), s).toBeGreaterThan(heaviest);
});
