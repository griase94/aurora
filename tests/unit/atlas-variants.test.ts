/**
 * Every variant Atlas writes compiles to CSS.
 *
 * Tailwind drops a class it cannot parse without a word: `max-@[60rem]:block`
 * (the v3 plugin's spelling) compiles to nothing in v4, so the Status board's
 * stacked layout, Movement's phone order and three narrow-width fixes were
 * dead in the build while every test passed. This test hands each
 * variant chain to Tailwind's own design system with a known utility and fails
 * on the chains that produce no CSS.
 *
 * Checked: every token with a container variant (`@md:`, `@max-[60rem]:`) in
 * the showcase and the specimens, and every token of a static `class="…"`
 * attribute there.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { createRequire } from "node:module";
import { __unstable__loadDesignSystem } from "tailwindcss";
import { describe, expect, it } from "vitest";
import { ifApp } from "./helpers/scan-roots";

const ROOT = join(__dirname, "..", "..");
const require = createRequire(join(ROOT, "package.json"));

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === "node_modules" || name === "generated") continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".svelte")) out.push(p);
  }
  return out;
}

const files = [
  ...walk(join(ROOT, "apps/docs/src/lib/kit/showcase")),
  ...ifApp(() => walk(join(ROOT, "src/lib/components"))).filter((f) =>
    f.endsWith(".showcase.svelte"),
  ),
];

/** Split `a:[b:c]:d` at top-level colons. */
function segments(token: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of token) {
    if (ch === "[" || ch === "(") depth++;
    if (ch === "]" || ch === ")") depth--;
    if (ch === ":" && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const TOKEN = /[^\s"'`{}<>]+/g;
const CONTAINER = /(^|:)@(max-)?(\[[^\]]+\]|[a-z0-9]+)(\/[\w-]+)?:/;

function chains(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  const add = (chain: string, where: string) =>
    found.set(chain, [...(found.get(chain) ?? []), where]);
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    const rel = relative(ROOT, f);
    const lines = src.split("\n");
    lines.forEach((line, i) => {
      for (const m of line.matchAll(TOKEN)) {
        const t = m[0];
        if (/max-@/.test(t)) add(t, `${rel}:${i + 1}`);
        else if (CONTAINER.test(t)) {
          const seg = segments(t);
          if (seg.length > 1 && seg.at(-1))
            add(seg.slice(0, -1).join(":"), `${rel}:${i + 1}`);
        }
      }
      for (const attr of line.matchAll(/\bclass="([^"{}]*)"/g)) {
        for (const t of (attr[1] ?? "").split(/\s+/)) {
          const seg = segments(t);
          if (seg.length > 1 && seg.at(-1))
            add(seg.slice(0, -1).join(":"), `${rel}:${i + 1}`);
        }
      }
    });
  }
  return found;
}

describe("Atlas's Tailwind variants", () => {
  it("compile every variant chain it writes", async () => {
    const twDir = dirname(require.resolve("tailwindcss/package.json"));
    const ds = await __unstable__loadDesignSystem(
      `@import "tailwindcss";
       @custom-variant dark (&:is(.dark *));
       @custom-variant touch (@media (pointer: coarse));`,
      {
        base: ROOT,
        loadStylesheet: async (id: string, base: string) => {
          const path =
            id === "tailwindcss"
              ? join(twDir, "index.css")
              : join(twDir, id.replace(/^tailwindcss\//, ""));
          return { path, base, content: readFileSync(path, "utf8") };
        },
      } as never,
    );
    const found = chains();
    expect(found.size).toBeGreaterThan(20);
    const list = [...found.keys()];
    const css = ds.candidatesToCss(
      list.map((c) => (/max-@/.test(c) ? c : `${c}:block`)),
    );
    const dead = list
      .filter((_, i) => !css[i])
      .map((c) => `${c}  (${found.get(c)!.slice(0, 3).join(", ")})`);
    expect(
      dead,
      "these variants compile to nothing; Tailwind v4 spells a max container query @max-<size>:",
    ).toEqual([]);
  });
});
