// @vitest-environment node
/**
 * One dataset, one glob (HP-2).
 *
 * handbuch/generated.ts used to glob every JSON in generated/ eagerly, so each
 * docs page that imported it carried all of them, the Atlas's component record
 * (kit-components.json, 740 KB) and kit-callers.json included, which the
 * Handbook never reads: 1010 KB of JS on every page. The cure is structural:
 * each export names its own file and is read through a pure call, so a page
 * ships only the datasets its blocks import. This reads the file, because the
 * shape is the cure: a wildcard glob or a top-level pass over a dataset
 * silently brings the 1 MB back. The built size is held by
 * apps/docs/scripts/check-handbook-budgets.mjs.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = resolve("apps/docs/src/lib/kit/handbuch/data");
/** A module's code: comments dropped, but a pure-call annotation kept. */
const strip = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, (c) => (c.includes("@__PURE__") ? c : ""))
    .replace(/^\s*\/\/.*$/gm, "");
const modules = readdirSync(DIR)
  .filter((f) => f.endsWith(".ts") && f !== "types.ts" && f !== "pick.ts")
  .map((f) => ({ f, code: strip(readFileSync(join(DIR, f), "utf8")) }));
const globs = modules.flatMap((m) =>
  [...m.code.matchAll(/import\.meta\.glob\(\s*"([^"]+)"/g)].map((g) => g[1]!),
);

describe("handbuch/data loads one dataset per module", () => {
  it("names every file, never a wildcard", () => {
    expect(globs.length).toBeGreaterThan(5);
    for (const g of globs)
      expect(g, g).toMatch(/^\.\.\/\.\.\/generated\/kit-[a-z-]+\.json$/);
  });

  it("never reads the datasets only the Atlas uses", () => {
    expect(globs.join(" ")).not.toMatch(/kit-components|kit-callers/);
  });

  it("reads each file once, and no module reads two", () => {
    expect(new Set(globs).size).toBe(globs.length);
    for (const m of modules) {
      const own = [...m.code.matchAll(/import\.meta\.glob\(/g)].length;
      // choose.ts holds the chooser's two files (rows and the missing list).
      expect(own, m.f).toBeLessThanOrEqual(m.f === "choose.ts" ? 2 : 1);
    }
  });

  it("makes every dataset a pure read, so an unused export drops its data", () => {
    for (const m of modules) {
      const reads = m.code
        .split("\n")
        .filter((l) => /^export const \w+ = /.test(l));
      for (const l of reads) expect(l, m.f).toContain("/* @__PURE__ */");
    }
  });

  it("does no top-level work on a dataset", () => {
    // A statement at module level that touches a dataset keeps all of it in every importer.
    for (const m of modules) {
      const own = [...m.code.matchAll(/^export const (\w+) = /gm)].map(
        (x) => x[1]!,
      );
      const topLevel = m.code
        .split("\n")
        .filter((l) => /^(?:const|let|var)\s/.test(l));
      for (const l of topLevel)
        for (const name of own)
          expect(l, `${m.f}: ${name}`).not.toMatch(new RegExp(`\\b${name}\\b`));
    }
  });
});

describe("handbuch/generated.ts stays a barrel", () => {
  it("holds no glob of its own, so importing it costs nothing by itself", () => {
    const src = readFileSync(
      resolve("apps/docs/src/lib/kit/handbuch/generated.ts"),
      "utf8",
    );
    expect(strip(src)).not.toMatch(/import\.meta\.glob/);
  });
});
