#!/usr/bin/env node
/**
 * The size of each public entry of `@aurora/svelte`: its own code, minified
 * and gzipped. Every bare import (Svelte's runtime, bits-ui, a dependency)
 * stays external, so a number moves only when the entry's own sources do.
 *
 *   node scripts/kit-entry-size.mjs               print one row per entry
 *   node scripts/kit-entry-size.mjs --check       exit 1 over budget or without one
 *   node scripts/kit-entry-size.mjs --seed        write the budget file of each
 *                                                 entry that has none, at its
 *                                                 size plus 5 % (rounded up)
 *   node scripts/kit-entry-size.mjs --only a,b    only these entries
 *
 * Budgets live in `apps/docs/kit-entry-budgets/<entry>.json` as
 * `{ "bytes": n }`, one small file per entry: a pull request that adds an
 * entry adds a file and never touches a shared one, so parallel pull
 * requests do not conflict. The aggregate is derived in memory; nothing
 * commits it. Raising a number is a review decision and goes in the pull
 * request's text.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from "node:fs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { REPO, SVELTE_PKG, publicEntries } from "./aurora-entries.mjs";

export const BUDGET_DIR = join(REPO, "apps/docs/kit-entry-budgets");

/** Headroom a freshly seeded budget gets over today's size. */
export const HEADROOM = 1.05;

/** The budget file's name for an entry specifier (`parse/iban` is `parse--iban`). */
export function budgetName(/** @type {string} */ specifier) {
  return `${specifier.slice(SVELTE_PKG.length + 1).replaceAll("/", "--")}.json`;
}

/** The budget of every entry that has a file: `{ [specifier file name]: bytes }`. */
export function readBudgets(/** @type {string} */ dir = BUDGET_DIR) {
  /** @type {Record<string, number>} */
  const out = {};
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith(".json")) continue;
    out[f] = Number(JSON.parse(readFileSync(join(dir, f), "utf8")).bytes);
  }
  return out;
}

/** The seeded budget for a measured size. */
export function seedBytes(/** @type {number} */ size) {
  return Math.ceil(size * HEADROOM);
}

/**
 * Min+gzip bytes of one entry's own code.
 * @param {string} file repo-relative entry file
 */
export async function entrySize(file) {
  const { build } = await import("vite");
  const { svelte } = await import("@sveltejs/vite-plugin-svelte");
  const out = /** @type {any} */ (
    await build({
      root: REPO,
      configFile: false,
      // Production whatever calls this: under vitest NODE_ENV is "test", and
      // Svelte would compile its dev build.
      mode: "production",
      logLevel: "silent",
      plugins: [
        svelte({
          configFile: false,
          compilerOptions: { runes: true, dev: false },
          emitCss: false,
        }),
      ],
      build: {
        write: false,
        minify: true,
        lib: { entry: join(REPO, file), formats: ["es"], fileName: "e" },
        rollupOptions: { external: [/^[^./\\]/, /^\$/] },
      },
    })
  );
  const outputs = Array.isArray(out)
    ? out.flatMap((o) => o.output)
    : out.output;
  let bytes = 0;
  for (const chunk of outputs)
    if (chunk.type === "chunk")
      bytes += gzipSync(chunk.code, { level: 9 }).length;
  return bytes;
}

/**
 * Every entry with its size, in entry order.
 * @param {string[]} [only] budget names (without `.json`) to measure
 */
export async function measureEntries(only) {
  /** @type {{ name: string, specifier: string, bytes: number }[]} */
  const rows = [];
  for (const e of publicEntries()) {
    const name = budgetName(e.specifier);
    if (only && !only.includes(name.replace(/\.json$/, ""))) continue;
    rows.push({ name, specifier: e.specifier, bytes: await entrySize(e.file) });
  }
  return rows;
}

/**
 * What is wrong between the measured sizes and the budget files.
 * @param {{ name: string, specifier: string, bytes: number }[]} rows
 * @param {Record<string, number>} budgets
 * @returns {string[]}
 */
export function budgetProblems(rows, budgets) {
  const problems = [];
  for (const r of rows) {
    const budget = budgets[r.name];
    if (budget === undefined || Number.isNaN(budget))
      problems.push(
        `${r.specifier}: no budget; add apps/docs/kit-entry-budgets/${r.name} (now ${r.bytes} B; \`node scripts/kit-entry-size.mjs --seed\` writes it)`,
      );
    else if (r.bytes > budget)
      problems.push(
        `${r.specifier}: ${r.bytes} B is over its budget of ${budget} B`,
      );
  }
  const known = new Set(rows.map((r) => r.name));
  for (const name of Object.keys(budgets))
    if (!known.has(name))
      problems.push(
        `${name}: a budget for an entry that does not exist; remove it`,
      );
  return problems;
}

async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf("--only");
  const only = i >= 0 ? String(args[i + 1]).split(",") : undefined;
  const rows = await measureEntries(only);
  if (args.includes("--seed")) {
    mkdirSync(BUDGET_DIR, { recursive: true });
    const have = readBudgets();
    for (const r of rows)
      if (have[r.name] === undefined)
        writeFileSync(
          join(BUDGET_DIR, r.name),
          `${JSON.stringify({ bytes: seedBytes(r.bytes) }, null, 2)}\n`,
        );
    console.log(`kit-entry-size: seeded budgets in ${BUDGET_DIR}`);
    return;
  }
  const budgets = readBudgets();
  for (const r of rows)
    console.log(
      `${r.specifier.padEnd(48)} ${String(r.bytes).padStart(7)} B  budget ${budgets[r.name] ?? "-"}`,
    );
  if (args.includes("--check")) {
    const problems = budgetProblems(
      rows,
      only
        ? Object.fromEntries(
            Object.entries(budgets).filter(([n]) =>
              rows.some((r) => r.name === n),
            ),
          )
        : budgets,
    );
    for (const p of problems) console.error(p);
    if (problems.length) process.exit(1);
  }
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  await main();
