/**
 * The rules of `check-screen`: one file per rule, here in `rules/` and in an
 * app's own `.aurora/screen-rules/`. This module loads them, runs them over a
 * file and proves each one on the examples it brings along. How to write a
 * rule: references/checks.md.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readScreen } from "./screen-file.mjs";

/** @typedef {import("./screen-file.mjs").ScreenFile} ScreenFile */
/** @typedef {import("./screen-file.mjs").OldNames} OldNames */
/** @typedef {{ line: number, level: "error" | "review", id: string, message: string }} Finding */
/** @typedef {{ index: number, message?: string }} Hit `message` says it in place of `finds` */
/** @typedef {string | { text: string, path?: string, oldNames?: OldNames, gapRecords?: string[] }} Example */
/** @typedef {{ waived: (index: number) => boolean, lineOf: (index: number) => number }} Help */

/**
 * @typedef {object} ScreenRule
 * @property {string} id the name of its file
 * @property {"error" | "review"} level error: always wrong; review: a person decides
 * @property {"svelte" | "css" | "script" | "any"} files which files it reads
 * @property {string} finds what it found, in the words of the finding
 * @property {string} todo what to do about it
 * @property {string} from where the rule is explained, or what taught it
 * @property {{ bad: Example[], good: Example[] }} examples what it must find and what it must leave alone
 * @property {(file: ScreenFile, help: Help) => Hit[]} check
 */

/** Where an app keeps rules of its own, from its root. */
export const APP_RULES = join(".aurora", "screen-rules");

const PATHS = {
  svelte: "Page.svelte",
  any: "Page.svelte",
  css: "page.css",
  script: "page.ts",
};
const text = (/** @type {unknown} */ v) =>
  typeof v === "string" && v.trim() !== "";
/** What was thrown, in words: a rule may throw anything. */
const said = (/** @type {unknown} */ e) =>
  e instanceof Error ? e.message : String(e);

/** What is missing or wrong in the shape of a rule, one line each. */
function shapeProblems(
  /** @type {Partial<ScreenRule> | undefined} */ rule,
  /** @type {string} */ id,
) {
  if (!rule || typeof rule !== "object") return ["has no default export"];
  const wrong = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))
    wrong.push("the file's name is lower-case words joined by hyphens");
  if (rule.id !== id) wrong.push(`its id is not the file's name, ${id}`);
  if (rule.level !== "error" && rule.level !== "review")
    wrong.push("level is error or review");
  if (!Object.hasOwn(PATHS, rule.files ?? ""))
    wrong.push(`files is one of ${Object.keys(PATHS).join(", ")}`);
  for (const key of /** @type {const} */ (["finds", "todo", "from"]))
    if (!text(rule[key])) wrong.push(`${key} is empty`);
  if (!rule.examples?.bad?.length || !rule.examples.good?.length)
    wrong.push("examples needs a bad and a good one");
  else if (
    ![...rule.examples.bad, ...rule.examples.good].every((e) =>
      text(typeof e === "string" ? e : e?.text),
    )
  )
    wrong.push("an example is a text, or an object with one in `text`");
  if (typeof rule.check !== "function") wrong.push("check is not a function");
  return wrong;
}

/**
 * The rules of a folder, and what is wrong with those that were left out.
 * @param {string} dir
 * @param {readonly ScreenRule[]} [taken] rules whose ids are given away
 */
export async function loadRules(dir, taken = []) {
  /** @type {ScreenRule[]} */
  const rules = [];
  /** @type {{ file: string, why: string }[]} */
  const problems = [];
  if (existsSync(dir) && !statSync(dir).isDirectory())
    return { rules, problems: [{ file: dir, why: "is not a folder" }] };
  const names = existsSync(dir) ? readdirSync(dir).sort() : [];
  for (const name of names) {
    const file = join(dir, name);
    if (/(?<!\.d)\.[cm]?[jt]s$/.test(name) && !name.endsWith(".mjs"))
      problems.push({ file, why: "a rule is an .mjs file" });
    if (!name.endsWith(".mjs")) continue;
    const id = basename(name, ".mjs");
    let wrong;
    /** @type {ScreenRule | undefined} */
    let rule;
    try {
      rule = (await import(pathToFileURL(file).href)).default;
      wrong = shapeProblems(rule, id);
      if (taken.some((t) => t.id === id))
        wrong.push(`Aurora has a rule ${id}: take another name`);
    } catch (e) {
      wrong = [`does not load: ${said(e)}`];
    }
    if (rule && !wrong.length) rules.push(rule);
    else problems.push({ file, why: wrong.join("; ") });
  }
  return { rules, problems };
}

const own = await loadRules(
  join(dirname(fileURLToPath(import.meta.url)), "rules"),
);
for (const { file, why } of own.problems) throw new Error(`${file}: ${why}`);

/** The rules that ship with Aurora. */
export const SHIPPED = own.rules;

/**
 * The nearest `.aurora/screen-rules` at or above a path and inside its
 * repository, if there is one. Its files are run, so nothing above counts.
 */
export function appRulesFolder(/** @type {string} */ from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const folder = join(dir, APP_RULES);
    if (existsSync(folder)) return folder;
    if (existsSync(join(dir, ".git")) || dirname(dir) === dir) return null;
  }
}

/**
 * Every finding of the rules in one file, in the order of its lines.
 * @param {ScreenFile} file
 * @param {readonly ScreenRule[]} rules
 * @param {(rule: ScreenRule, why: string) => void} [onError] a rule that throws or returns no list goes here
 * @returns {Finding[]}
 */
export function findings(file, rules, onError) {
  const lines = file.text.split("\n");
  const lineOf = (/** @type {number} */ index) =>
    file.text.slice(0, index).split("\n").length;
  /** @type {Finding[]} */
  const found = [];
  for (const rule of rules) {
    if (rule.files !== "any" && rule.files !== file.kind) continue;
    const comment = new RegExp(`aurora-check-ignore\\s+${rule.id}(?![\\w-])`);
    const waived = (/** @type {number} */ index) =>
      comment.test(lines[lineOf(index) - 2] ?? "");
    /** @type {Hit[]} */
    let hits = [];
    try {
      const given = rule.check(file, { waived, lineOf });
      const isPlace = (/** @type {unknown} */ i) =>
        typeof i === "number" &&
        Number.isInteger(i) &&
        i >= 0 &&
        i <= file.text.length;
      if (!Array.isArray(given) || !given.every((hit) => isPlace(hit?.index))) {
        // one that answers later may also fail later, after this run said so
        Promise.resolve(given).catch(() => {});
        throw new Error("check returns no list of { index }");
      }
      hits = given;
    } catch (e) {
      if (!onError) throw e;
      onError(rule, said(e));
    }
    for (const hit of hits) {
      const line = lineOf(hit.index);
      if (waived(hit.index)) continue;
      if (found.some((f) => f.line === line && f.id === rule.id)) continue;
      found.push({
        line,
        level: rule.level,
        id: rule.id,
        message: `${hit.message ?? rule.finds}. Do: ${rule.todo}`,
      });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}

/**
 * Runs a rule over its own examples: it finds every bad one, no good one, and
 * no bad one that stands in a comment. Returns what did not hold.
 * @param {ScreenRule} rule
 */
export function prove(rule) {
  /** @type {string[]} */
  const failed = [];
  const finds = (
    /** @type {string} */ source,
    /** @type {string} */ path,
    /** @type {OldNames | undefined} */ oldNames,
    /** @type {string[] | undefined} */ gapRecords,
  ) => {
    try {
      const file = readScreen(source, path, oldNames, gapRecords);
      return findings(file, [rule]).length > 0;
    } catch (e) {
      failed.push(`fails with "${said(e)}"`);
      return null;
    }
  };
  for (const kind of /** @type {const} */ (["bad", "good"]))
    for (const example of rule.examples[kind]) {
      const {
        text: source,
        path = PATHS[rule.files],
        oldNames,
        gapRecords,
      } = /** @type {Exclude<Example, string>} */ (
        typeof example === "string" ? { text: example } : example
      );
      const hit = finds(source, path, oldNames, gapRecords);
      if (kind === "bad" && hit === false)
        failed.push(`does not find its bad example: ${source}`);
      if (kind === "good" && hit)
        failed.push(`finds its good example: ${source}`);
      const [open, close] = path.endsWith(".svelte")
        ? ["<!-- ", " -->"]
        : ["/* ", " */"];
      if (
        kind === "bad" &&
        !source.includes(close.trim()) &&
        finds(open + source + close, path, oldNames, gapRecords)
      )
        failed.push(`finds its bad example inside a comment: ${source}`);
    }
  return failed;
}
