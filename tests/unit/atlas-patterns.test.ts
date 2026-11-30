// @vitest-environment node
/**
 * The patterns' "Made of" lists link each part to its page. An id the
 * register does not have led to "Nothing on show here" (member-avatar on the Auslage review). Read as text: the module holds a $state rune.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildIndex } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
const entries = buildIndex(REPO).entries;
const known = new Set([
  ...entries.map((e) => e.id),
  ...entries.flatMap((e) => e.parts),
]);
const SRC = readFileSync(
  resolve(
    REPO,
    "apps/docs/src/lib/kit/showcase/pages/patterns/review.svelte.ts",
  ),
  "utf8",
);

function list(name: string): string[] {
  const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\]`).exec(SRC);
  return [...(m?.[1] ?? "").matchAll(/"([\w-]+)"/g)].map((x) => x[1]!);
}

describe("the Auslage review's Made of", () => {
  it("links only ids the register has", () => {
    const made = list("MADE");
    expect(made.length).toBeGreaterThan(4);
    expect(made.filter((id) => !known.has(id))).toEqual([]);
  });

  it("names its unlisted parts by a file that exists", () => {
    const files = [...SRC.matchAll(/source: "([^"]+)"/g)].map((x) => x[1]!);
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(existsSync(resolve(REPO, f)), f).toBe(true);
  });
});
