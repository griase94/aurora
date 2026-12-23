/**
 * Budget raises: one file per pull request under `apps/docs/budget-raises/`,
 * `{ "why": "...", "entries"?: { "<entry>": bytes }, "atlas"?: { "js" |
 * "cssShare" | "singleShare": bytes } }`. A budget is its base number plus
 * the sum of the raises that name it, so two pull requests that grow the
 * same budget add a file each and never edit the same line. Folding raises
 * into the base numbers is a pull request of its own.
 *
 * Read by scripts/kit-entry-size.mjs (the entries) and
 * apps/docs/scripts/check-atlas-budgets.mjs, which no longer counts the
 * `atlas` part (its budgets have room over a baseline, site-budgets.mjs) and
 * only lists the files that still carry one.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO } from "./lib/packages.mjs";

export const RAISES_DIR = join(REPO, "apps/docs/budget-raises");

/** The budgets of Atlas a raise may name. */
export const ATLAS_KEYS = /** @type {const} */ ([
  "js",
  "cssShare",
  "singleShare",
]);

const SLUG = /^[a-z0-9-]+$/;
const TOP_KEYS = ["why", "entries", "atlas"];

/**
 * @typedef {{ slug: string, why: string, entries: Record<string, number>, atlas: Record<string, number> }} Raise
 */

/** @param {unknown} v */
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * One raise file, checked.
 * @param {string} text the file's content
 * @param {string} name its file name, `<slug>.json`
 * @returns {{ raise: Raise | null, problems: string[] }}
 */
export function parseRaise(text, name) {
  /** @type {string[]} */
  const problems = [];
  const fail = (/** @type {string} */ why) =>
    problems.push(`budget-raises/${name}: ${why}`);
  const slug = name.replace(/\.json$/, "");
  if (!name.endsWith(".json") || !SLUG.test(slug))
    fail("the name is not <slug>.json with a slug of a-z, 0-9 and -");
  /** @type {unknown} */
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    fail(`not JSON (${/** @type {Error} */ (e).message})`);
    return { raise: null, problems };
  }
  if (!isObject(json)) {
    fail("not an object");
    return { raise: null, problems };
  }
  const o = /** @type {Record<string, unknown>} */ (json);
  for (const k of Object.keys(o))
    if (!TOP_KEYS.includes(k)) fail(`unknown key "${k}"`);
  const why = typeof o["why"] === "string" ? o["why"].trim() : "";
  if (!why) fail('"why" is missing or empty');
  /**
   * @param {string} key
   * @param {readonly string[] | null} allowed
   * @returns {Record<string, number>}
   */
  const amounts = (key, allowed) => {
    /** @type {Record<string, number>} */
    const out = {};
    if (!(key in o)) return out;
    const v = o[key];
    if (!isObject(v) || !Object.keys(/** @type {object} */ (v)).length) {
      fail(`"${key}" is not an object with at least one budget`);
      return out;
    }
    for (const [k, n] of Object.entries(/** @type {object} */ (v))) {
      if (allowed && !allowed.includes(k))
        fail(`"${key}.${k}" is not one of ${allowed.join(", ")}`);
      else if (!Number.isInteger(n) || n <= 0)
        fail(`"${key}.${k}" is not a positive whole number of bytes`);
      else out[k] = n;
    }
    return out;
  };
  const entries = amounts("entries", null);
  const atlas = amounts("atlas", ATLAS_KEYS);
  if (!("entries" in o) && !("atlas" in o))
    fail('names no budget: give "entries", "atlas" or both');
  return {
    raise: problems.length ? null : { slug, why, entries, atlas },
    problems,
  };
}

/**
 * Every raise of a directory, in file order. README.md is not one.
 * @param {string} [dir]
 * @param {{ exclude?: string }} [opts] exclude: a slug to leave out
 * @returns {{ raises: Raise[], problems: string[] }}
 */
export function readRaises(dir = RAISES_DIR, { exclude } = {}) {
  /** @type {Raise[]} */
  const raises = [];
  /** @type {string[]} */
  const problems = [];
  if (!existsSync(dir)) return { raises, problems };
  for (const name of readdirSync(dir).sort()) {
    if (name === "README.md") continue;
    if (exclude && name === `${exclude}.json`) continue;
    const r = parseRaise(readFileSync(join(dir, name), "utf8"), name);
    if (r.raise) raises.push(r.raise);
    problems.push(...r.problems);
  }
  return { raises, problems };
}

/**
 * The raises summed per budget, with the slugs that raise it.
 * @param {Raise[]} raises
 * @param {"entries" | "atlas"} part
 * @returns {Record<string, { bytes: number, slugs: string[] }>}
 */
export function sumRaises(raises, part) {
  /** @type {Record<string, { bytes: number, slugs: string[] }>} */
  const out = {};
  for (const r of raises)
    for (const [k, n] of Object.entries(r[part])) {
      const sum = (out[k] ??= { bytes: 0, slugs: [] });
      sum.bytes += n;
      sum.slugs.push(r.slug);
    }
  return out;
}

/**
 * Atlas's raises: the bytes per Atlas budget (0 when none) and the slugs
 * that raise it. Throws on a malformed file.
 * @param {string} [dir]
 * @returns {Record<(typeof ATLAS_KEYS)[number], { bytes: number, slugs: string[] }>}
 */
export function atlasRaises(dir = RAISES_DIR) {
  const { raises, problems } = readRaises(dir);
  if (problems.length) throw new Error(problems.join("\n"));
  const sums = sumRaises(raises, "atlas");
  return /** @type {Record<(typeof ATLAS_KEYS)[number], { bytes: number, slugs: string[] }>} */ (
    Object.fromEntries(
      ATLAS_KEYS.map((k) => [
        k,
        { bytes: sums[k]?.bytes ?? 0, slugs: sums[k]?.slugs ?? [] },
      ]),
    )
  );
}
