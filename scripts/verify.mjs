#!/usr/bin/env node
/**
 * Every check of a component change, in one command: it goes on after a red
 * one, prints one line per check and the end of each red one's output, and
 * finds the changed components and their Handbook pages from git. A list of
 * commands to type gets run in part, and the part left out is the one CI
 * finds.
 *
 *   pnpm verify                 every check that needs no browser
 *   pnpm verify --browser       also builds the Handbook and runs its browser
 *                               specs on the changed pages
 *   pnpm verify --only a,b      only these checks, after a fix
 *   pnpm verify --list          the checks and their commands; runs none
 *   pnpm verify --base <ref>    the branch the change goes into (default:
 *                               origin/main); the compare starts at the merge base
 *
 * Exit 0: every check ran and is green. Exit 1: one is red or could not run.
 */
import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, stripVTControlCharacters } from "node:util";
import { REPO } from "./lib/packages.mjs";

/**
 * @typedef {{ title: string, keyboard: boolean }} Page a Handbook page of a
 *   changed component; `keyboard`: it has a `Keyboard` story
 * @typedef {{ name: string, says: string, command: string[], browser?: true,
 *   blocked?: string }} Check `blocked`: why it cannot run now
 * @typedef {{ name: string, state: "green" | "red" | "blocked", detail?: string }} Result
 */

const UI = "packages/svelte/src/lib/components/ui/";
/** What the guards read: a new file here that git does not know is invisible to them. */
const READ_BY_GUARDS = /^(packages|apps|scripts|tests|examples|\.claude)\//;
/** The lines of a red check's output that are shown; the file holds all of it. */
const TAIL = 40;

/**
 * The stories file of each changed component. Most families are a folder; an
 * older one is a file beside the folders, with its stories next to it.
 * @param {string[]} changed repository paths
 * @param {(folder: string) => string[]} list the file names in a folder
 */
export function storiesOf(changed, list) {
  /** @type {Set<string>} */
  const found = new Set();
  for (const file of changed) {
    if (!file.startsWith(UI)) continue;
    const [first = "", ...rest] = file.slice(UI.length).split("/");
    const folder = rest.length ? `${UI}${first}/` : UI;
    const own = first.split(".")[0];
    for (const name of list(folder))
      if (name.endsWith(".stories.svelte"))
        if (rest.length || name === `${own}.stories.svelte`)
          found.add(folder + name);
  }
  return [...found].sort();
}

/** @param {string} source a stories file @returns {Page | null} */
export function pageOf(source) {
  const title = /defineMeta\([\s\S]*?\btitle:\s*["']([^"']+)["']/.exec(source);
  return title?.[1]
    ? {
        title: title[1],
        keyboard: /<Story\b[^>]*\bname="Keyboard"/.test(source),
      }
    : null;
}

/** A page's title as Storybook writes it into a story's id. @param {string} title */
const idOf = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** One `-g` pattern for all pages. @param {string[]} texts @param {string} end */
const anyOf = (texts, end) =>
  `(${texts.map((t) => t.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")).join("|")})${end}`;

/**
 * The checks of this change, in the order they run: the quick ones first.
 * @param {{ pages?: Page[], uncommitted?: string[], untracked?: string[],
 *   base?: string }} change
 * @returns {Check[]}
 */
export function checksFor({
  pages = [],
  uncommitted = [],
  untracked = [],
  base = "origin/main",
}) {
  const docs = ["pnpm", "-C", "apps/docs"];
  const kit = [...docs, "kit:test"];
  const titles = anyOf(
    pages.map((page) => page.title),
    " · ",
  );
  const keyboard = pages.filter((page) => page.keyboard);
  /** @type {Check[]} */
  const checks = [
    {
      name: "files",
      says: "git knows every new file: the guards read no other",
      command: ["git", "status", "--short"],
      ...(untracked.length && {
        blocked: `run: git add -N ${untracked.join(" ")}`,
      }),
    },
    {
      name: "exports",
      says: "the exports maps match the entry table",
      command: ["node", "scripts/aurora-package.mjs", "--check"],
    },
    {
      name: "api",
      says: "the props keep the charter's rules",
      command: ["pnpm", "kit:api"],
    },
    {
      name: "pages",
      says: "an agent can read the pages: example, do and don't, every prop",
      command: [...docs, "llm:check"],
    },
    {
      name: "docs",
      says: "doc blocks and example files type-check",
      command: [...docs, "docs:check"],
    },
    { name: "types", says: "the types hold", command: ["pnpm", "check"] },
    {
      name: "units",
      says: "the whole unit lane, with the guards over the repository",
      command: ["pnpm", "test:fast"],
    },
    { name: "lint", says: "ESLint and Prettier", command: ["pnpm", "lint"] },
    {
      name: "look",
      says: "an upgrade note names every component that may look different",
      command: ["node", "scripts/ci/look-check.mjs", "--base", base],
      ...(uncommitted.length && {
        blocked: "it reads commits: commit, then pnpm verify --only look",
      }),
    },
  ];
  if (!pages.length) return checks;
  checks.push(
    {
      name: "handbook",
      says: "the Handbook builds; the browser checks read that build",
      command: ["pnpm", "kit:build"],
      browser: true,
    },
    {
      name: "stories",
      says: "axe, target sizes and geometry on the changed pages",
      command: [
        ...kit,
        "axe-stories",
        "target-size",
        "geometry-lint",
        "-g",
        titles,
        "--workers=2",
      ],
      browser: true,
    },
    {
      name: "modes",
      says: "reduced motion and forced colours",
      command: [...kit, "reduced-motion", "forced-colors", "--workers=2"],
      browser: true,
    },
  );
  if (keyboard.length)
    checks.push({
      name: "keyboard",
      says: "the plays of the Keyboard stories",
      command: [
        ...kit,
        "keyboard-plays",
        "-g",
        anyOf(
          keyboard.map((page) => idOf(page.title)),
          "--",
        ),
        "--workers=2",
      ],
      browser: true,
    });
  return checks;
}

/**
 * Runs every check, whatever the one before it said. A browser check needs the
 * Handbook of this change: without a green build it cannot run.
 * @param {Check[]} checks
 * @param {(check: Check) => { ok: boolean, detail?: string }} run
 * @param {(result: Result) => void} [say]
 * @returns {Result[]}
 */
export function runAll(checks, run, say = () => {}) {
  /** @type {Result[]} */
  const results = [];
  /** @type {boolean} */
  let built = true;
  for (const check of checks) {
    /** @type {string | undefined} */
    const blocked =
      check.blocked ??
      (check.browser && !built ? "the Handbook did not build" : undefined);
    const { ok, detail } = blocked
      ? { ok: false, detail: blocked }
      : run(check);
    if (check.name === "handbook") built = ok;
    /** @type {Result} */
    const result = {
      name: check.name,
      state: ok ? "green" : blocked ? "blocked" : "red",
      ...(detail && { detail }),
    };
    results.push(result);
    say(result);
  }
  return results;
}

/** The last line: what is left to do. @param {Result[]} results */
export function verdict(results) {
  const of = (/** @type {string} */ state) =>
    results.filter((r) => r.state === state).map((r) => r.name);
  const [red, blocked] = [of("red"), of("blocked")];
  if (!red.length && !blocked.length)
    return `verify: all ${results.length} green`;
  return [
    "verify:",
    red.length && `red: ${red.join(", ")}.`,
    blocked.length && `did not run: ${blocked.join(", ")}.`,
    `After the fix: pnpm verify --only ${[...red, ...blocked].join(",")}`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** @param {...string} args */
function git(...args) {
  const { status, stdout, stderr } = spawnSync("git", args, {
    cwd: REPO,
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  if (status !== 0) throw new Error(`git ${args[0]}: ${stderr.trim()}`);
  return stdout.split("\0").filter(Boolean);
}

/** The change this checkout holds, commits and edits alike. @param {string} base */
function readChange(base) {
  const start = git("merge-base", base, "HEAD")[0]?.trim() ?? base;
  const untracked = git("ls-files", "-z", "--others", "--exclude-standard");
  const uncommitted = [
    ...git("diff", "-z", "--name-only", "HEAD"),
    ...untracked,
  ];
  const changed = [
    ...git("diff", "-z", "--name-only", "--diff-filter=d", start),
    ...untracked,
  ];
  const pages = storiesOf(changed, (folder) =>
    existsSync(join(REPO, folder)) ? readdirSync(join(REPO, folder)) : [],
  ).flatMap((file) => pageOf(readFileSync(join(REPO, file), "utf8")) ?? []);
  return {
    base,
    pages,
    uncommitted: uncommitted.filter((file) => READ_BY_GUARDS.test(file)),
    untracked: untracked.filter((file) => READ_BY_GUARDS.test(file)),
  };
}

function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string", default: "origin/main" },
      browser: { type: "boolean", default: false },
      list: { type: "boolean", default: false },
      only: { type: "string" },
    },
  });
  const change = readChange(values.base);
  const all = checksFor(change);
  const only = values.only?.split(",").map((name) => name.trim());
  const unknown = only?.filter((name) => !all.some((c) => c.name === name));
  if (unknown?.length)
    throw new Error(
      `no check ${unknown.join(", ")}; there are ${all.map((c) => c.name).join(", ")}`,
    );
  const checks = all.filter((check) =>
    only ? only.includes(check.name) : values.browser || !check.browser,
  );
  const width = Math.max(...all.map((check) => check.name.length));
  if (values.list) {
    for (const { name, says, command } of checks)
      console.log(
        `${name.padEnd(width)}  ${says}\n${" ".repeat(width)}  ${command.join(" ")}`,
      );
    return;
  }
  const pages = change.pages.map((page) => page.title).join(", ");
  console.log(`verify: ${pages || "no component's page changed"}`);

  const logs = mkdtempSync(join(tmpdir(), "aurora-verify-"));
  const results = runAll(
    checks,
    ({ name, command }) => {
      const log = join(logs, `${name}.log`);
      const out = openSync(log, "w");
      const [cmd = "", ...args] = command;
      const { status } = spawnSync(cmd, args, {
        cwd: REPO,
        stdio: ["ignore", out, out],
      });
      closeSync(out);
      if (status === 0) return { ok: true };
      const lines = stripVTControlCharacters(readFileSync(log, "utf8"))
        .trimEnd()
        .split("\n");
      const cut = lines.length > TAIL ? [`… all of it: ${log}`] : [];
      return {
        ok: false,
        detail: [`$ ${command.join(" ")}`, ...cut, ...lines.slice(-TAIL)].join(
          "\n",
        ),
      };
    },
    ({ name, state, detail }) => {
      const mark = { green: "ok ", red: "RED", blocked: "---" }[state];
      const says = checks.find((check) => check.name === name)?.says;
      console.log(`${mark} ${name.padEnd(width)}  ${says}`);
      if (detail) console.log(detail.replace(/^/gm, "    "));
    },
  );
  if (!values.browser && !only && change.pages.length)
    console.log("not run: the browser checks (pnpm verify --browser)");
  console.log(verdict(results));
  if (results.every((result) => result.state !== "red"))
    rmSync(logs, { recursive: true, force: true });
  if (results.some((result) => result.state !== "green")) process.exitCode = 1;
}

const self = fileURLToPath(import.meta.url);
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(self)) {
  try {
    main();
  } catch (error) {
    console.error(`verify: ${/** @type {Error} */ (error).message}`);
    process.exitCode = 1;
  }
}
