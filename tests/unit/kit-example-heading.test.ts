// @vitest-environment node
/**
 * A component page's minimal example (`<KitExample />`, an h3 "Minimal
 * example") sits under one of the page's h2 sections. Placed straight under
 * the page's h1 (`<KitHeader />`) it skips a level, and axe's heading-order
 * fails the whole docs page (ConnectionStatus in the Nightly of 24.11.2026,
 * apps/docs/tests/kit/docs-axe.spec.ts). This reads the page sources, so the
 * fast lane catches the placement before a Storybook build.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

/** Every MDX page under the kit's source folders. */
function pages(): string[] {
  const out: string[] = [];
  for (const dir of ["packages/svelte/src", "apps/docs/src"]) {
    const root = join(REPO, dir);
    for (const name of readdirSync(root, { recursive: true, encoding: "utf8" }))
      if (name.endsWith(".mdx") && !name.includes("node_modules"))
        out.push(join(dir, name));
  }
  return out;
}

/**
 * The defect, if any: a `<KitExample />` with no `## ` heading between the
 * page's start and itself (fenced code and MDX comments are not headings).
 */
export function exampleBeforeSection(source: string): boolean {
  const text = source
    .replace(/^```[\s\S]*?^```/gm, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  const at = text.search(/<KitExample\b/);
  if (at < 0) return false;
  return !/^##[ \t]+\S/m.test(text.slice(0, at));
}

describe("the minimal example sits under an h2", () => {
  it("on every page that shows one", () => {
    const pagesWithExample = pages().filter((f) =>
      readFileSync(join(REPO, f), "utf8").includes("<KitExample"),
    );
    expect(pagesWithExample.length).toBeGreaterThan(20);
    expect(
      pagesWithExample.filter((f) =>
        exampleBeforeSection(readFileSync(join(REPO, f), "utf8")),
      ),
    ).toEqual([]);
  });

  // The guard proved by inversion.
  it.each([
    [
      "the shape the Nightly found",
      "<KitHeader />\n\n<KitExample />\n\n## 01 Overview\n",
    ],
    ["with no blank line", "<KitHeader />\n<KitExample/>\n## 01 Overview\n"],
    ["after an h3 only", "<KitHeader />\n\n### Notes\n\n<KitExample />\n"],
    [
      "after a heading in a fence",
      "```md\n## 01 Overview\n```\n<KitExample />\n",
    ],
    [
      "after a heading in a comment",
      "{/* ## 01 Overview */}\n<KitExample />\n",
    ],
  ])("finds %s", (_kind, source) => {
    expect(exampleBeforeSection(source)).toBe(true);
  });

  it.each([
    [
      "under the Overview",
      "<KitHeader />\n\n## 01 Overview\n\n<KitExample />\n",
    ],
    [
      "after the Overview's story",
      "## 01 Overview\n\n<Canvas />\n\n<KitExample />\n",
    ],
    ["a page without one", "<KitHeader />\n\n## 01 Overview\n"],
  ])("passes %s", (_kind, source) => {
    expect(exampleBeforeSection(source)).toBe(false);
  });
});
