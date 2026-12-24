/**
 * The docs site's size budgets: a recorded baseline plus fixed room, or a fixed limit.
 *
 * Atlas's single file and CSS share and the Handbook's preview CSS, preview entry
 * and largest page chunk grow with every page, story and specimen, and they
 * protect only the docs site (what an app loads has its own budgets, one file
 * per entry in apps/docs/kit-entry-budgets/). So each of them is its baseline
 * in apps/docs/site-budgets.json plus HEADROOM: a pull request that adds pages
 * or specimens passes without a raise file, and only growth past the room
 * fails. Both checks print the room left on every line, and say when it is
 * nearly used up.
 *
 * When a change uses the room up, that change records a new baseline: the
 * failing line prints the entry to write (CI's measure). One re-baselining
 * change, not a raise per pull request. The other budgets are fixed limits in the
 * same file, with more room; one that fails gets a baseline the same way
 * (`bytes` in place of `limit`).
 *
 * Every entry carries its reason: `why` begins with what the entry holds (number,
 * kind, specimens) and names the file, or a folder at least three levels down,
 * the bytes come from. So an entry cannot change unless its `why` is edited too,
 * and a failing check asks for what grew at the moment someone raises a number.
 * It cannot tell a true reason from an old or an invented one: that is for the
 * review. Rules in prose alone did not hold: a budget someone asked to "just
 * bump" was raised with nobody knowing what had grown.
 *
 * Read by check-atlas-budgets.mjs and check-handbook-budgets.mjs; the file's
 * shape is checked here.
 */
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Where the baselines live, from the repository root. */
export const BASELINE_PATH = "apps/docs/site-budgets.json";

/** The room over each baseline, as a share of it. */
export const HEADROOM = 0.1;

/** With less than this share of its room left, a line says so. */
export const NEARLY = 0.25;

const KB = 1000;

/** The budgets the file holds, and the fields each one has besides its number and `why`. */
const SHAPE = /** @type {const} */ ({
  atlas: {
    singleShare: ["specimens"],
    perSpecimen: [],
    cssShare: [],
    initialJs: [],
    frameJs: [],
    frameFiles: [],
    frameCss: [],
  },
  handbook: {
    managerCss: [],
    previewCss: [],
    previewJs: [],
    pageChunk: [],
    dataChunk: [],
  },
});
const TOP = ["about", ...Object.keys(SHAPE)];

/** What stands in a printed entry where the reason belongs. */
const PLACEHOLDER = "<what grew, with its file or folder, and why it has to>";

/**
 * @typedef {{ bytes?: number, limit?: number, specimens?: number, why: string }} Budget
 *   either `bytes`, a baseline, or `limit`, a fixed number
 * @typedef {{ atlas: Record<keyof typeof SHAPE.atlas, Budget>, handbook: Record<keyof typeof SHAPE.handbook, Budget> }} Baselines
 */

/**
 * What an entry holds, in the words its reason begins with.
 * @param {Record<string, unknown>} budget
 */
const holds = ({ bytes, limit, specimens }) =>
  (limit === undefined
    ? `${bytes} + ${HEADROOM * 100} %`
    : `at most ${limit}`) +
  (specimens === undefined ? "" : `, ${specimens} specimens`);

/** The budgets' own files are no reason for one. */
const OWN = /(^|\/)(site-budgets\.(json|mjs)|check-\w+-budgets\.mjs)$/;

/**
 * What is wrong with a budget's reason, or null.
 * @param {Record<string, unknown>} budget
 * @param {string} repo the root its paths start from
 */
function reasonProblem(budget, repo) {
  const { why } = budget;
  const start = `${holds(budget)}: `;
  if (typeof why !== "string") return "has no reason";
  if (!why.startsWith(start))
    return `was changed, but not its reason (it begins "${why.slice(0, 32)}")`;
  const words =
    why.slice(start.length).match(/[\w@.+-]+(?:\/[\w@.+-]+)*/g) ?? [];
  return words
    .map((word) => word.replace(/\.+$/, ""))
    .some((path) => !OWN.test(path) && isPlace(repo, path))
    ? null
    : "has a reason that names no file (or folder three levels down) the repository has; if one was moved, write its new path";
}

/**
 * Whether a word of a reason is a place to look at: a file, or a folder deep
 * enough to say more than "the packages".
 * @param {string} repo
 * @param {string} path
 */
function isPlace(repo, path) {
  const parts = path.split("/");
  if (parts.some((part) => /^\.*$/.test(part))) return false;
  const found = statSync(join(repo, path), { throwIfNoEntry: false });
  return !!found && (found.isFile() || parts.length > 2);
}

/** @param {unknown} v */
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} n */
const isCount = (n) => typeof n === "number" && Number.isInteger(n) && n > 0;

/**
 * The budgets, checked: every one of SHAPE with a positive whole `bytes` or
 * `limit` (and `specimens` where it has one) and the reason for it, no other key.
 * @param {string} text the file's content
 * @param {string} [repo] the root its reasons' paths start from
 * @returns {Baselines}
 */
export function parseBaselines(
  text,
  repo = fileURLToPath(new URL("../../..", import.meta.url)),
) {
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
      if (!isObject(b)) {
        problems.push(`"${group}.${name}" is missing or not an object`);
        continue;
      }
      const bv = /** @type {Record<string, unknown>} */ (b);
      if ("bytes" in bv && "limit" in bv) {
        problems.push(`"${group}.${name}" has both a baseline and a limit`);
        continue;
      }
      const number = "limit" in bv ? "limit" : "bytes";
      const fields = [number, ...extra];
      for (const k of Object.keys(bv))
        if (k !== "why" && !fields.includes(k))
          problems.push(`unknown field "${group}.${name}.${k}"`);
      for (const f of fields)
        if (!isCount(bv[f]))
          problems.push(
            `"${group}.${name}.${f}" is not a positive whole number`,
          );
      const reason = fields.every((f) => isCount(bv[f]))
        ? reasonProblem(bv, repo)
        : null;
      if (reason)
        problems.push(
          `"${group}.${name}" ${reason}: find what grew first, then write "why": "${holds(bv)}: ${PLACEHOLDER}"`,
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
  parseBaselines(readFileSync(join(repo, BASELINE_PATH), "utf8"), repo);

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

/**
 * The number a build is held to: a fixed limit, or a baseline plus its room.
 * @param {Budget} budget
 */
export const budgetOf = (budget) => budget.limit ?? grown(budget.bytes ?? 0);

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
 * What a failing line adds: first the question, then the entry to record.
 * @param {string} key e.g. `atlas.singleShare`
 * @param {{ bytes?: number, limit?: number, specimens?: number }} value the measure of the build that ran the check
 */
export const rebaselineHint = (key, value) =>
  `find what grew first: compare the built files with main's. If the growth has to be, record CI's measure (this line in CI's log; a local build measures a full clone's git data too) in ${BASELINE_PATH}, "${key}": ${JSON.stringify({ ...value, why: `${holds(value)}: ${PLACEHOLDER}` })}. Without that reason the check stays red`;
