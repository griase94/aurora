/**
 * A specimen (`*.showcase.svelte`) reaches the Atlas authoring contract and
 * the Atlas demo helpers through the `$atlas/*` alias, never through a
 * repo-relative path into `apps/docs/src/lib/kit/showcase/`.
 *
 * The alias namespace is the one seam a packaging step can rewrite; a
 * relative path into the docs app would bind every specimen to the layout of
 * this repository. `atlasAliases` (apps/docs/src/lib/kit/sandbox/app-css.ts)
 * defines the alias for every config that compiles specimens.
 */
import { describe, expect, it } from "vitest";
import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO = resolve(__dirname, "..", "..");
const SPECIMENS = "packages/**/*.showcase.svelte";

/** The failure message: what is wrong and what to write instead. */
const CONVENTION =
  "A specimen imports the Atlas contract as `$atlas/contract` and the demo helpers as " +
  "`$atlas/demo/<File>.svelte`, never by a relative path into apps/docs/src/lib/kit/showcase/.";

/**
 * Specimens that still import other docs-app modules by repo path (fixtures,
 * the list-query screen), pending their own change. Each entry is removed by
 * the change that fixes it; the list only shrinks.
 */
const PENDING_REPO_PATHS = new Set([
  "packages/svelte/src/lib/components/ui/FilterChips.showcase.svelte",
  "packages/svelte/src/lib/components/ui/callout/Callout.showcase.svelte",
  "packages/svelte/src/lib/components/ui/combobox/Combobox.showcase.svelte",
  "packages/svelte/src/lib/components/ui/entity-row/EntityList.showcase.svelte",
  "packages/svelte/src/lib/components/ui/entity-row/EntityRow.showcase.svelte",
  "packages/svelte/src/lib/components/ui/facts-table/FactsTable.showcase.svelte",
  "packages/svelte/src/lib/components/ui/field-group/FieldGroup.showcase.svelte",
  "packages/svelte/src/lib/components/ui/field-messages/ErrorSummary.showcase.svelte",
  "packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.showcase.svelte",
  "packages/svelte/src/lib/components/ui/list-query/QueryRow.showcase.svelte",
  "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.showcase.svelte",
  "packages/svelte/src/lib/components/ui/quiet-action/QuietAction.showcase.svelte",
  "packages/svelte/src/lib/components/ui/stat-card/StatCard.showcase.svelte",
  "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.showcase.svelte",
  "packages/svelte/src/lib/components/ui/sticky-action-bar/StickyActionBar.showcase.svelte",
  "packages/svelte/src/lib/components/ui/tabs/Tabs.showcase.svelte",
]);

/** Every `from "…"`, `import("…")` or bare `import "…"` specifier that reaches into apps/docs. */
function docsImports(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(
    /(?:from\s*|import\s*\(\s*|^\s*import\s*)["']([^"']+)["']/gm,
  )) {
    if (m[1]!.includes("apps/docs/")) found.push(m[1]!);
  }
  return found;
}

const files = globSync(SPECIMENS, { cwd: REPO })
  .filter((f) => !f.includes("node_modules"))
  .sort();
const imports = new Map(
  files.map((f) => [f, docsImports(readFileSync(resolve(REPO, f), "utf8"))]),
);

describe("specimen imports of the Atlas", () => {
  it("finds a repo-path import and ignores an alias", () => {
    expect(
      docsImports(
        'import { a } from "../../../apps/docs/src/lib/kit/showcase/contract";\n' +
          'import { b } from "$atlas/contract";',
      ),
    ).toEqual(["../../../apps/docs/src/lib/kit/showcase/contract"]);
  });

  it("no specimen imports the Atlas contract or demo helpers by repo path", () => {
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.flatMap((f) =>
      imports
        .get(f)!
        .filter((i) => i.includes("apps/docs/src/lib/kit/showcase/"))
        .map((i) => `${f}: ${i}`),
    );
    expect(offenders, CONVENTION).toEqual([]);
  });

  it("only the listed specimens import another docs module by repo path", () => {
    const withRepoPath = files.filter((f) => imports.get(f)!.length > 0);
    expect(
      withRepoPath,
      "A new repo-path import into apps/docs: use an alias, or ask for one.",
    ).toEqual([...PENDING_REPO_PATHS].sort());
  });
});
