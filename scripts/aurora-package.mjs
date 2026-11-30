#!/usr/bin/env node
/**
 * The `exports` maps of Aurora's workspace packages, written from the
 * one entry table (scripts/aurora-entries.mjs).
 *
 *   node scripts/aurora-package.mjs           rewrite both package.json files
 *   node scripts/aurora-package.mjs --check   exit 1 when a map drifted from the table
 *
 * Each package carries two maps:
 *  - `exports` points at the sources (`src/lib`). Inside this repo the app,
 *    Vitest, Storybook, Atlas, the app's tools and svelte-check consume the
 *    packages from source, with no build step: a fresh `pnpm install` is
 *    enough, an edit shows at once, and Vercel's one build compiles them
 *    with the app.
 *  - `publishConfig.exports` points at svelte-package's output (`dist`).
 *    pnpm swaps it in when it packs, so the tarball, publint and attw see
 *    only built files.
 * Both maps carry the same subpaths; only the files differ.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LOCALES_PREFIX,
  LOCALES_ROOT,
  REPO,
  SVELTE_CSS_ENTRIES,
  SVELTE_DIR,
  SVELTE_LIB,
  SVELTE_PKG,
  TOKENS_DIR,
  TOKENS_ENTRIES,
  TOKENS_PKG,
  TOKENS_ROOT,
  familyStylesheets,
  publicEntries,
} from "./aurora-entries.mjs";

/**
 * One file's export in a map: a stylesheet or JSON file is a plain path, a module gets
 * `types`, `svelte` and `default` (in that order: `types` first, as
 * TypeScript and publint require).
 * @param {string} lib repo-relative `src/lib` of the package
 * @param {string} pkgDir repo-relative package folder
 * @param {string} file repo-relative source file
 * @param {"source" | "dist"} mode
 */
function target(lib, pkgDir, file, mode) {
  const inLib = file.slice(lib.length + 1);
  if (file.endsWith(".css") || file.endsWith(".json"))
    return mode === "source"
      ? `./${file.slice(pkgDir.length + 1)}`
      : `./dist/${inLib}`;
  if (mode === "source") {
    const src = `./${file.slice(pkgDir.length + 1)}`;
    return { types: src, svelte: src, default: src };
  }
  const js = `./dist/${inLib.replace(/\.ts$/, ".js")}`;
  return { types: js.replace(/\.js$/, ".d.ts"), svelte: js, default: js };
}

/** @param {string} spec @param {string} pkg */
const subpath = (spec, pkg) =>
  spec === pkg ? "." : `.${spec.slice(pkg.length)}`;

/**
 * `@aurora/svelte`'s map.
 * @param {"source" | "dist"} mode
 * @param {string} [repo]
 */
export function svelteExports(mode, repo = REPO) {
  /** @type {Record<string, unknown>} */
  const out = {};
  const entries = publicEntries(repo).filter((e) => e.kind !== "locale");
  for (const e of entries.sort((a, b) =>
    a.specifier.localeCompare(b.specifier),
  ))
    out[subpath(e.specifier, SVELTE_PKG)] = target(
      SVELTE_LIB,
      SVELTE_DIR,
      e.file,
      mode,
    );
  // Every locale pack under one pattern: a new pack needs no map edit.
  const locale = target(
    SVELTE_LIB,
    SVELTE_DIR,
    `${LOCALES_ROOT}/*/index.ts`,
    mode,
  );
  out[subpath(`${LOCALES_PREFIX}/*`, SVELTE_PKG)] = locale;
  for (const [spec, file] of Object.entries(SVELTE_CSS_ENTRIES))
    out[subpath(spec, SVELTE_PKG)] = target(SVELTE_LIB, SVELTE_DIR, file, mode);
  for (const s of familyStylesheets(repo))
    out[subpath(s.specifier, SVELTE_PKG)] = target(
      SVELTE_LIB,
      SVELTE_DIR,
      s.file,
      mode,
    );
  out["./package.json"] = "./package.json";
  return out;
}

/**
 * `@aurora/tokens`'s map.
 * @param {"source" | "dist"} mode
 */
export function tokensExports(mode) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [spec, file] of Object.entries(TOKENS_ENTRIES))
    out[subpath(spec, TOKENS_PKG)] = target(
      TOKENS_ROOT,
      TOKENS_DIR,
      file,
      mode,
    );
  out["./package.json"] = "./package.json";
  return out;
}

/** @param {string} dir */
const manifestPath = (dir, repo = REPO) => join(repo, dir, "package.json");

/**
 * The package.json text with both maps from the table.
 * @param {string} text
 * @param {Record<string, unknown>} source
 * @param {Record<string, unknown>} dist
 */
export function withExports(text, source, dist) {
  const pkg = JSON.parse(text);
  pkg.exports = source;
  pkg.publishConfig = { ...(pkg.publishConfig ?? {}), exports: dist };
  return JSON.stringify(pkg, null, 2) + "\n";
}

/** Each package's manifest as it is and as the table wants it. */
export function manifests(repo = REPO) {
  return [
    {
      dir: SVELTE_DIR,
      source: svelteExports("source", repo),
      dist: svelteExports("dist", repo),
    },
    {
      dir: TOKENS_DIR,
      source: tokensExports("source"),
      dist: tokensExports("dist"),
    },
  ].map((m) => {
    const now = readFileSync(manifestPath(m.dir, repo), "utf8");
    return { dir: m.dir, now, want: withExports(now, m.source, m.dist) };
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const check = process.argv.includes("--check");
  let drift = 0;
  for (const m of manifests()) {
    if (m.now === m.want) continue;
    drift += 1;
    if (check)
      console.error(
        `${m.dir}/package.json: exports drifted from scripts/aurora-entries.mjs`,
      );
    else {
      writeFileSync(manifestPath(m.dir), m.want);
      console.log(`wrote ${m.dir}/package.json`);
    }
  }
  if (check && drift) {
    console.error(
      "Run `node scripts/aurora-package.mjs` and commit the result.",
    );
    process.exit(1);
  }
}
