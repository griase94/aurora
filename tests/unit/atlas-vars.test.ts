// @vitest-environment node
/**
 * Every custom property Atlas reads resolves. An
 * undefined var() fails no build: it silently falls back to nothing, which is
 * how a deprecated token removed in a later version would turn a specimen
 * transparent. Reads: `var(--x)` and Tailwind's `-(--x)` / `(--x)` in the
 * shell and every specimen. Definitions: any declaration of `--x` in the
 * app's CSS, the themes, the styles, the showcase's own CSS, or inside a
 * component, specimen or shell file (style blocks, `style:--x`, `[--x:…]`),
 * and what a component publishes with `style.setProperty("--x", …)`.
 * Tailwind's and bits-ui's runtime properties (`--tw-*`, `--bits-*`) and the
 * per-instance properties a component sets on itself at runtime are theirs.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { KIT_SRC, TOKENS_SRC } from "./helpers/source-dirs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ifApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");

function walk(dir: string, keep: (f: string) => boolean, out: string[] = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, keep, out);
    else if (keep(p)) out.push(p);
  }
  return out;
}

const readers = [
  ...ifApp(() =>
    walk(join(REPO, "src/lib/components"), (f) =>
      f.endsWith(".showcase.svelte"),
    ),
  ),
  // Aurora's specimens, in its package.
  ...walk(join(REPO, KIT_SRC, "lib/components"), (f) =>
    f.endsWith(".showcase.svelte"),
  ),
  ...walk(join(REPO, "apps/docs/src/lib/kit/showcase"), (f) =>
    /\.(svelte|ts|css)$/.test(f),
  ),
];
const definers = [
  ...ifApp(() => [join(REPO, "src/app.css")]),
  ...ifApp(() =>
    walk(join(REPO, "src/lib"), (f) => /\.(css|svelte|ts)$/.test(f)),
  ),
  // Atlas's own chrome defines its --sc-* properties, in the docs app
  // now.
  ...walk(join(REPO, "apps/docs/src/lib"), (f) => /\.(css|svelte|ts)$/.test(f)),
  // Aurora's tokens and components define most of them.
  ...[KIT_SRC, TOKENS_SRC].flatMap((d) =>
    walk(join(REPO, d, "lib"), (f) => /\.(css|svelte|ts)$/.test(f)),
  ),
];

const DECL = /(?:^|[\s{;"'`[(,])(--[a-zA-Z][\w-]*)\s*[:=]/g;
const STYLE_DIRECTIVE = /style:(--[a-zA-Z][\w-]*)/g;
// A property a component publishes at runtime: `style.setProperty("--x", …)`.
const SET_PROPERTY = /setProperty\(\s*["'`](--[a-zA-Z][\w-]*)/g;
const READ = /(?:var\(|-\(|\[|\()\s*(--[a-zA-Z][\w-]*)/g;
const RUNTIME = /^--(tw|bits|radix|sonner|toast|vaul)-/;

describe("every custom property Atlas reads is defined", () => {
  const defined = new Set<string>();
  for (const f of definers) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(DECL)) defined.add(m[1]!);
    for (const m of src.matchAll(STYLE_DIRECTIVE)) defined.add(m[1]!);
    for (const m of src.matchAll(SET_PROPERTY)) defined.add(m[1]!);
  }

  it("finds the readers and the definitions", () => {
    expect(readers.length).toBeGreaterThan(50);
    expect(defined.size).toBeGreaterThan(200);
  });

  it("no var() points at a property nothing defines", () => {
    const missing = new Map<string, string[]>();
    for (const f of readers) {
      const src = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of src.matchAll(READ)) {
        const name = m[1]!;
        if (defined.has(name) || RUNTIME.test(name)) continue;
        const at = relative(REPO, f);
        missing.set(name, [...(missing.get(name) ?? []), at]);
      }
    }
    expect(
      [...missing].map(([n, at]) => `${n} (${[...new Set(at)].join(", ")})`),
    ).toEqual([]);
  });
});

// Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the
// tests/unit/atlas-*.test.ts fence in src/app.css). This file is its only
// writer and the app's CSS must never contain it: rotate-[47deg]
