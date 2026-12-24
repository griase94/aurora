/**
 * The docs site's growing budgets: a recorded baseline plus fixed room.
 *
 * Atlas's single file and CSS share and the Handbook's preview CSS, preview
 * entry and largest page chunk grow with every page, story and specimen, and they
 * protect only the docs site (what an app loads has its own budgets, one file
 * per entry in apps/docs/kit-entry-budgets/). So each of them is its baseline
 * in apps/docs/site-budgets.json plus HEADROOM: a pull request that adds pages
 * or specimens passes without a raise file, and only growth past the room
 * fails. Both checks print the room left on every line, and say when it is
 * nearly used up.
 *
 * When a change uses the room up, that change records a new baseline: the
 * failing line prints the value to write (CI's measure), and the
 * pull request says why. One re-baselining change, not a raise per pull
 * request.
 *
 * Read by check-atlas-budgets.mjs and check-handbook-budgets.mjs; the file's
 * shape is checked here.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Where the baselines live, from the repository root. */
export const BASELINE_PATH = "apps/docs/site-budgets.json";

/** The room over each baseline, as a share of it. */
export const HEADROOM = 0.1;

/** With less than this share of its room left, a line says so. */
export const NEARLY = 0.25;

const KB = 1000;

/** The budgets the file holds, and the fields each one has besides `bytes`. */
const SHAPE = /** @type {const} */ ({
  atlas: { singleShare: ["specimens"], cssShare: [] },
  handbook: { previewCss: [], previewJs: [], pageChunk: [] },
});
const TOP = ["about", ...Object.keys(SHAPE)];

/**
 * @typedef {{ bytes: number, specimens?: number }} Baseline
 * @typedef {{ atlas: { singleShare: Baseline & { specimens: number }, cssShare: Baseline }, handbook: { previewCss: Baseline, previewJs: Baseline, pageChunk: Baseline } }} Baselines
 */

/** @param {unknown} v */
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} n */
const isCount = (n) => typeof n === "number" && Number.isInteger(n) && n > 0;

/**
 * The baselines, checked: every budget of SHAPE with a positive whole `bytes`
 * (and `specimens` where it has one), no other key.
 * @param {string} text the file's content
 * @returns {Baselines}
 */
export function parseBaselines(text) {
  /** @type {string[]} */
  const problems = [];
  /** @type {unknown} */
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error(
      `${BASELINE_PATH}: not JSON (${/** @type {Error} */ (e).message})`,
      { cause: e },
    );
  }
  if (!isObject(json)) throw new Error(`${BASELINE_PATH}: not an object`);
  const o = /** @type {Record<string, unknown>} */ (json);
  for (const k of Object.keys(o))
    if (!TOP.includes(k)) problems.push(`unknown key "${k}"`);
  for (const [group, budgets] of Object.entries(SHAPE)) {
    const g = o[group];
    if (!isObject(g)) {
      problems.push(`"${group}" is missing or not an object`);
      continue;
    }
    const gv = /** @type {Record<string, unknown>} */ (g);
    for (const k of Object.keys(gv))
      if (!(k in budgets)) problems.push(`unknown budget "${group}.${k}"`);
    for (const [name, extra] of Object.entries(budgets)) {
      const b = gv[name];
      const fields = ["bytes", ...extra];
      if (!isObject(b)) {
        problems.push(`"${group}.${name}" is missing or not an object`);
        continue;
      }
      const bv = /** @type {Record<string, unknown>} */ (b);
      for (const k of Object.keys(bv))
        if (!fields.includes(k))
          problems.push(`unknown field "${group}.${name}.${k}"`);
      for (const f of fields)
        if (!isCount(bv[f]))
          problems.push(
            `"${group}.${name}.${f}" is not a positive whole number`,
          );
    }
  }
  if (problems.length)
    throw new Error(`${BASELINE_PATH}: ${problems.join("; ")}`);
  return /** @type {Baselines} */ (json);
}

/**
 * The baselines file under a repository root.
 * @param {string} repo
 */
export const readBaselines = (repo) =>
  parseBaselines(readFileSync(join(repo, BASELINE_PATH), "utf8"));

/**
 * The baselines for a check script: a missing or malformed file ends the
 * check with one `✗` line, as a missing build does, never a stack trace.
 * @param {string} repo
 * @returns {Baselines}
 */
export function baselinesOrExit(repo) {
  try {
    return readBaselines(repo);
  } catch (e) {
    console.error(`✗ ${/** @type {Error} */ (e).message}`);
    process.exit(1);
  }
}

/**
 * A baseline plus its room, in whole bytes.
 * @param {number} bytes the baseline
 */
export const grown = (bytes) => Math.floor(bytes * (1 + HEADROOM));

/** @param {number} bytes */
const kb = (bytes) => (bytes / KB).toFixed(1);

/**
 * What a line says about its room: the bytes left, and for a budget with a
 * baseline whether the room is nearly used up.
 * @param {number} bytes measured
 * @param {number} budget
 * @param {number} [baseline] the recorded baseline, for a budget that has one
 */
export function roomNote(bytes, budget, baseline) {
  const left = budget - bytes;
  if (left < 0) return `${kb(-left)} KB over`;
  const share = Math.round((left / budget) * 100);
  const nearly =
    baseline !== undefined && left < NEARLY * HEADROOM * baseline
      ? ": nearly used up, the next growth records a new baseline"
      : "";
  return `room ${kb(left)} KB (${share} % of the budget)${nearly}`;
}

/**
 * What a failing line with a baseline adds: the value to record and where.
 * @param {string} key e.g. `atlas.singleShare`
 * @param {Baseline} value the measure of the build that ran the check
 */
export const rebaselineHint = (key, value) =>
  `the room over the baseline is used up: record CI's measure as the new baseline (this line in CI's log; a local build measures a full clone's git data too), "${key}": ${JSON.stringify(value)} in ${BASELINE_PATH}, and say why in the pull request`;
