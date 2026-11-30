// @vitest-environment node
/**
 * The doc blocks' stylesheet only names tokens that exist. A `var(--x)` that
 * resolves to nothing is not an error anywhere: the declaration is dropped and
 * the element loses its colour (the status badge lost its green pill this
 * way, R1). A renamed token must fail here, not in a screenshot.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const REPO = resolve(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(REPO, p), "utf8");

const BLOCKS_CSS = "apps/docs/.storybook/blocks/blocks.css";
const DECLARING = [
  "packages/tokens/src/lib/aurora.css",
  "packages/tokens/src/lib/tailwind.css",
  "apps/docs/.storybook/preview.css",
  BLOCKS_CSS,
];

describe("blocks.css custom properties", () => {
  it("every var(--x) without a fallback is declared somewhere the docs app loads", () => {
    const declared = new Set<string>();
    for (const file of DECLARING) {
      for (const m of read(file).matchAll(/(--[a-z0-9-]+)\s*:/gi))
        declared.add(m[1]!);
    }
    const missing = new Set<string>();
    for (const m of read(BLOCKS_CSS).matchAll(
      /var\((--[a-z0-9-]+)\s*([,)])/gi,
    )) {
      if (m[2] === ",") continue; // has a fallback, may be intentionally optional
      if (!declared.has(m[1]!)) missing.add(m[1]!);
    }
    expect([...missing]).toEqual([]);
  });
});
