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
 *   node scripts/kit-entry-size.mjs --raise <slug> --why "<reason>"
 *                                                 write apps/docs/budget-raises/<slug>.json
 *                                                 for every entry over its budget
 *                                                 without that file: measured
 *                                                 plus 5 %, minus that budget
 *
 * Base budgets live in `apps/docs/kit-entry-budgets/<entry>.json` as
 * `{ "bytes": n }`, one small file per entry: a pull request that adds an
 * entry adds a file and never touches a shared one. A pull request that
 * grows an entry past its budget adds a raise file of its own instead of
 * editing the base (scripts/budget-raises.mjs, format in
 * apps/docs/budget-raises/README.md): an entry's budget is its base plus
 * the raises that name it, so parallel pull requests do not conflict.
 * The aggregate is derived in memory; nothing commits it. A raise is a
 * review decision: its `why` and the pull request's text give the reason.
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
import {
  RAISES_DIR,
  parseRaise,
  readRaises,
  sumRaises,
} from "./budget-raises.mjs";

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
  // The production build, whoever calls this. Vite decides production from
  // NODE_ENV, not from `mode`, and vitest sets NODE_ENV to "test": the budget
  // test measured a build 100 to 200 B larger per entry than this script run
  // from a shell, so a raise written here fell short in CI. The variable is
  // process-wide: measure one entry at a time (measureEntries does), never
  // several of these calls at once.
  const before = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = "production";
  try {
    return await productionSize(build, svelte, file);
  } finally {
    if (before === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = before;
  }
}

/**
 * @param {typeof import("vite").build} build
 * @param {typeof import("@sveltejs/vite-plugin-svelte").svelte} svelte
 * @param {string} file
 */
async function productionSize(build, svelte, file) {
  const out = /** @type {any} */ (
    await build({
      root: REPO,
      configFile: false,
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

/** @typedef {import("./budget-raises.mjs").Raise} Raise */

/**
 * What is wrong between the measured sizes, the budget files and the raises.
 * @param {{ name: string, specifier: string, bytes: number }[]} rows
 * @param {Record<string, number>} budgets the base budgets
 * @param {{ raises: Raise[], problems: string[] }} [raises] readRaises()
 * @returns {string[]}
 */
export function budgetProblems(
  rows,
  budgets,
  raises = { raises: [], problems: [] },
) {
  const problems = [...raises.problems];
  const sums = sumRaises(raises.raises, "entries");
  for (const r of rows) {
    const base = budgets[r.name];
    const raise = sums[r.name.replace(/\.json$/, "")];
    if (base === undefined || Number.isNaN(base))
      problems.push(
        `${r.specifier}: no budget; a new entry adds apps/docs/kit-entry-budgets/${r.name} (now ${r.bytes} B; \`node scripts/kit-entry-size.mjs --seed\` writes it)`,
      );
    else if (r.bytes > base + (raise?.bytes ?? 0))
      problems.push(
        `${r.specifier}: ${r.bytes} B is over its budget of ${base + (raise?.bytes ?? 0)} B${raise ? ` (${base} + raises ${raise.bytes}: ${raise.slugs.join(", ")})` : ""}; a raise is a file of this pull request's own: \`node scripts/kit-entry-size.mjs --raise <slug> --why "<reason>"\``,
      );
  }
  for (const [entry, raise] of Object.entries(sums))
    if (budgets[`${entry}.json`] === undefined)
      problems.push(
        `budget-raises/${raise.slugs.join(", ")}: raises "${entry}", which has no apps/docs/kit-entry-budgets/${entry}.json`,
      );
  const known = new Set(rows.map((r) => r.name));
  for (const name of Object.keys(budgets))
    if (!known.has(name))
      problems.push(
        `${name}: a budget for an entry that does not exist; remove it`,
      );
  return problems;
}

/**
 * The raise one pull request needs: for each entry over its budget without
 * that pull request's own raise file, the bytes that bring the budget to the
 * seeded size of what it measures now.
 * @param {{ name: string, specifier: string, bytes: number }[]} rows
 * @param {Record<string, number>} budgets the base budgets
 * @param {Raise[]} others every raise but this pull request's
 * @returns {{ entry: string, specifier: string, budget: number, measured: number, raise: number, next: number }[]}
 */
export function raiseFor(rows, budgets, others) {
  const sums = sumRaises(others, "entries");
  const out = [];
  for (const r of rows) {
    const base = budgets[r.name];
    if (base === undefined || Number.isNaN(base)) continue;
    const entry = r.name.replace(/\.json$/, "");
    const budget = base + (sums[entry]?.bytes ?? 0);
    if (r.bytes <= budget) continue;
    const next = seedBytes(r.bytes);
    out.push({
      entry,
      specifier: r.specifier,
      budget,
      measured: r.bytes,
      raise: next - budget,
      next,
    });
  }
  return out;
}

/**
 * `--raise <slug> --why "<reason>"`: writes the pull request's raise file.
 * @param {string[]} args
 * @param {string[] | undefined} only
 */
async function cmdRaise(args, only) {
  const value = (/** @type {string} */ name) => {
    const v = args[args.indexOf(name) + 1];
    return v === undefined || v.startsWith("--") ? "" : v;
  };
  const slug = value("--raise");
  const why = value("--why").trim();
  if (!/^[a-z0-9-]+$/.test(slug) || !why) {
    console.error(
      'kit-entry-size: --raise <slug> --why "<reason>" (slug: a-z, 0-9 and -)',
    );
    process.exit(2);
  }
  const { raises, problems } = readRaises(RAISES_DIR, { exclude: slug });
  const file = join(RAISES_DIR, `${slug}.json`);
  /** @type {Record<string, number>} */
  let keep = {};
  /** @type {Record<string, number> | null} */
  let atlas = null;
  if (existsSync(file)) {
    const own = parseRaise(readFileSync(file, "utf8"), `${slug}.json`);
    problems.push(...own.problems);
    if (own.raise) {
      if (Object.keys(own.raise.atlas).length) atlas = own.raise.atlas;
      keep = own.raise.entries;
    }
  }
  if (problems.length) {
    for (const p of problems) console.error(p);
    process.exit(1);
  }
  const rows = await measureEntries(only);
  const plan = raiseFor(rows, readBudgets(), raises);
  // With --only, the raises of the entries not measured stay as they were.
  const measured = new Set(rows.map((r) => r.name.replace(/\.json$/, "")));
  /** @type {Record<string, number>} */
  const entries = Object.fromEntries(
    Object.entries(keep).filter(([e]) => !measured.has(e)),
  );
  for (const p of plan) entries[p.entry] = p.raise;
  if (!Object.keys(entries).length && !atlas) {
    console.log(
      `kit-entry-size: no entry is over its budget without ${slug}.json; nothing written`,
    );
    return;
  }
  const sorted = Object.fromEntries(
    Object.keys(entries)
      .sort()
      .map((e) => [e, /** @type {number} */ (entries[e])]),
  );
  mkdirSync(RAISES_DIR, { recursive: true });
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        why,
        ...(Object.keys(sorted).length ? { entries: sorted } : {}),
        ...(atlas ? { atlas } : {}),
      },
      null,
      2,
    )}\n`,
  );
  for (const p of plan)
    console.log(
      `${p.specifier.padEnd(48)} budget ${p.budget} B, measured ${p.measured} B, new budget ${p.next} B (+${p.raise})`,
    );
  console.log(`kit-entry-size: wrote ${file}`);
}

async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf("--only");
  const only = i >= 0 ? String(args[i + 1]).split(",") : undefined;
  if (args.includes("--raise")) return cmdRaise(args, only);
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
  const raises = readRaises();
  const sums = sumRaises(raises.raises, "entries");
  for (const r of rows) {
    const raise = sums[r.name.replace(/\.json$/, "")];
    const base = budgets[r.name];
    console.log(
      `${r.specifier.padEnd(48)} ${String(r.bytes).padStart(7)} B  budget ${base === undefined ? "-" : raise ? `${base} + raises ${raise.bytes} (${raise.slugs.join(", ")})` : base}`,
    );
  }
  if (args.includes("--check")) {
    const measured = (/** @type {string} */ n) =>
      rows.some((r) => r.name === n);
    const problems = budgetProblems(
      rows,
      only
        ? Object.fromEntries(
            Object.entries(budgets).filter(([n]) => measured(n)),
          )
        : budgets,
      only
        ? {
            problems: raises.problems,
            raises: raises.raises.map((r) => ({
              ...r,
              entries: Object.fromEntries(
                Object.entries(r.entries).filter(([e]) =>
                  measured(`${e}.json`),
                ),
              ),
            })),
          }
        : raises,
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
