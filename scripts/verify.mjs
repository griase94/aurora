#!/usr/bin/env node
/**
 * The checks of a component change, in one command: it goes on after a red
 * one, prints one line per check and the end of each red one's output, and
 * finds the changed components and their Handbook pages from git. A list of
 * commands to type gets run in part, and the part left out is the one CI
 * finds.
 *
 *   pnpm verify                 every check that needs no browser
 *   pnpm verify --browser       also builds the Handbook and runs its browser
 *                               specs on the changed components' pages
 *   pnpm verify --browser --page "Components/Actions/Button"
 *                               on these pages instead: for a token or a shared
 *                               file, which reaches more pages than one machine
 *                               should open (repeat it for more pages)
 *   pnpm verify --only a,b      only these checks, after a fix
 *   pnpm verify --list          the checks and their commands; runs none
 *   pnpm verify --base <ref>    the branch the change goes into (default:
 *                               origin/main); the compare starts at the merge base
 *
 * The end of a green whole run also names the checks that were red earlier on
 * this branch, so that a report says what the work took.
 *
 * Exit 0: every check ran and is green. Exit 1: one is red or could not run.
 *
 * Left to CI: the pages of other components that show the changed one (a
 * --browser run names them), the packed sizes (`pnpm aurora:pack`) and the Atlas.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { constants, tmpdir } from "node:os";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, stripVTControlCharacters } from "node:util";
import { kebab } from "../apps/docs/src/lib/kit/slug.ts";
import {
  declaredTitle,
  kitSpecShape,
  titleSlug,
} from "./ci-select/suites/kit-shape.ts";
import { kitSelection } from "./ci/kit-select.mjs";
import { kitSelector } from "./ci/kit-units.mjs";
import { REPO } from "./lib/packages.mjs";

/**
 * @typedef {{ files: string[], read: (file: string) => string }} Tree the files
 *   of a checkout, by repository path
 * @typedef {{ kit: string, units: string[], specs: string[], reason: string }} Reach
 *   what CI's selection runs for a change (scripts/ci/kit-select.mjs)
 * @typedef {{ titles: string[], specs: string[], beyond?: string, blocked?: string }} Look
 *   what the browser opens: pages by title and whole spec files; `beyond`: what
 *   only CI opens
 * @typedef {{ name: string, says: string, command: string[], browser?: true,
 *   blocked?: string }} Check `blocked`: why it cannot run now
 * @typedef {{ ok: boolean, blocked?: boolean, detail?: string }} Outcome
 * @typedef {{ name: string, state: "green" | "red" | "blocked", detail?: string }} Result
 */

const UI = "packages/svelte/src/lib/components/ui";
/** What the guards read: a new file here that git does not know is invisible to them. */
const READ_BY_GUARDS = /^(packages|apps|scripts|tests|examples|\.claude)\//;
const PAGE = /\.(stories\.svelte|mdx)$/;
const SPEC = /^apps\/docs\/tests\/kit\/.+\.spec\.ts$/;
/** The pages one machine opens for a change that has no page of its own. */
const PAGES_HERE = 12;
/** The pages and specs of the browser checks, for the kit's `--select`. */
const UNITS_FILE = "test-results/verify-units.txt";
/** The checks that were red on this branch, kept from one call to the next. */
const RED_FILE = "test-results/verify-red.json";
/** The lines of a red check's output that are shown; the file holds all of it. */
const TAIL = 40;
/** scripts/slot.mjs: the job never started, the machine had no room for it. */
const NEVER_STARTED = 75;

/**
 * The pages of the changed components, by title. A component's stories stand in
 * its folder, or beside the folders under the same name in capitals.
 * @param {string[]} changed repository paths
 * @param {Tree} tree
 */
export function ownPages(changed, { files, read }) {
  const pages = files.filter((file) => PAGE.test(file));
  /** @type {Set<string>} */
  const own = new Set();
  for (const file of changed) {
    if (pages.includes(file)) own.add(file);
    if (!file.startsWith(`${UI}/`)) continue;
    const [first = "", ...rest] = file.slice(UI.length + 1).split("/");
    const inside = rest.length
      ? pages.filter((page) => page.startsWith(`${UI}/${first}/`))
      : [];
    const family = kebab(first.split(".")[0] ?? "");
    const beside = pages.filter(
      (page) =>
        posix.dirname(page) === UI &&
        kebab(posix.basename(page).split(".")[0] ?? "") === family,
    );
    for (const page of inside.length ? inside : beside) own.add(page);
  }
  return [
    ...new Set([...own].flatMap((page) => declaredTitle(read(page)) ?? [])),
  ].sort();
}

/**
 * What the browser opens for a change: its components' own pages, the specs
 * that name them and the changed specs. A change without a page of its own (a
 * shared file) gets the pages CI selects for it, as long as they are few.
 * @param {{ changed: string[], named?: string[], tree: Tree, reach: Reach }} change
 *   `named`: the pages to open instead
 * @returns {Look}
 */
export function toLookAt({ changed, named = [], tree, reach }) {
  const every = reach.kit === "full";
  const reached = reach.units.filter((unit) => !SPEC.test(unit));
  const own = named.length ? named : ownPages(changed, tree);
  if (!own.length && (every || reached.length > PAGES_HERE))
    return {
      titles: [],
      specs: [],
      blocked:
        `${every ? `every page (${reach.reason})` : `${reached.length} pages`} may show this change, and CI opens them.\n` +
        `Name those it is about: pnpm verify --browser --page "Components/Actions/Button"`,
    };
  const titles = own.length ? own : reached;
  const slugs = new Set(titles.map(titleSlug));
  const specs = tree.files.filter((file) => {
    if (!SPEC.test(file)) return false;
    if (changed.includes(file)) return true;
    const { indexDriven, targets } = kitSpecShape(tree.read(file));
    return !indexDriven && targets.some((slug) => slugs.has(slug));
  });
  const more = reached.filter((title) => !titles.includes(title));
  const beyond = every
    ? `every page (${reach.reason})`
    : more.slice(0, 5).join(", ") +
      (more.length > 5 ? ` and ${more.length - 5} more` : "");
  return { titles, specs, ...(beyond && { beyond }) };
}

/**
 * The checks of this change, in the order they run: the quick ones first.
 * @param {{ look?: Look, uncommitted?: string[], untracked?: string[],
 *   base?: string }} change
 * @returns {Check[]}
 */
export function checksFor({
  look = { titles: [], specs: [] },
  uncommitted = [],
  untracked = [],
  base = "origin/main",
}) {
  const docs = ["pnpm", "-C", "apps/docs"];
  const kit = [...docs, "kit:test", "--select", UNITS_FILE, "--workers=2"];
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
      command: ["pnpm", "docs:check"],
    },
    { name: "types", says: "the types hold", command: ["pnpm", "check"] },
    {
      name: "units",
      says: "the whole unit lane, with the guards over the repository",
      command: ["pnpm", "test:fast"],
      ...(untracked.length && {
        blocked: `its guards see no file git does not know, run: git add -N ${untracked.join(" ")}`,
      }),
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
  /** @type {Check} */
  const stories = {
    name: "stories",
    says: "axe, target sizes, keyboard, docs page and own specs, by page",
    command: kit,
    browser: true,
    ...(look.blocked && { blocked: look.blocked }),
  };
  if (look.blocked) return [...checks, stories];
  if (!look.titles.length && !look.specs.length) return checks;
  checks.push(
    {
      name: "handbook",
      says: "the Handbook builds; the browser checks read that build",
      command: ["pnpm", "kit:build"],
      browser: true,
    },
    {
      name: "site",
      says: "the built Handbook keeps its delivery rules and size budgets",
      command: ["pnpm", "kit:handbook:check"],
      browser: true,
    },
    stories,
  );
  if (look.titles.length)
    checks.push({
      name: "geometry",
      says: "nothing overlaps, clips or runs out of the frame at any width",
      command: [...kit, "geometry-lint.spec.ts"],
      browser: true,
    });
  return checks;
}

/** Every name a check can have, also one this change does not need. */
const NAMES = checksFor({ look: { titles: ["-"], specs: [] } }).map(
  (check) => check.name,
);

/**
 * The checks of this call. One that reads the built Handbook brings the build
 * with it: the last build may be older than the fix.
 * @param {Check[]} checks
 * @param {{ browser?: boolean, only?: string[] }} call
 * @returns {{ checks: Check[], notNeeded: string[] }}
 */
export function pick(checks, { browser = false, only }) {
  if (!only)
    return {
      checks: checks.filter((check) => browser || !check.browser),
      notNeeded: [],
    };
  const unknown = only.filter((name) => !NAMES.includes(name));
  if (unknown.length)
    throw new Error(
      `no check ${unknown.join(", ")}; there are ${NAMES.join(", ")}`,
    );
  const asked = checks.filter((check) => only.includes(check.name));
  const builds = asked.some((check) => check.browser && !check.blocked);
  return {
    checks: checks.filter(
      (check) => asked.includes(check) || (builds && check.name === "handbook"),
    ),
    notNeeded: only.filter(
      (name) => !checks.some((check) => check.name === name),
    ),
  };
}

/**
 * Runs every check, whatever the one before it said. A browser check needs the
 * Handbook of this change: without a green build it cannot run.
 * @param {Check[]} checks
 * @param {(check: Check) => Promise<Outcome>} run
 * @param {(result: Result) => void} [say]
 * @returns {Promise<Result[]>}
 */
export async function runAll(checks, run, say = () => {}) {
  /** @type {Result[]} */
  const results = [];
  /** @type {boolean} */
  let built = true;
  for (const check of checks) {
    /** @type {string | undefined} */
    const why =
      check.blocked ??
      (check.browser && !built ? "the Handbook did not build" : undefined);
    /** @type {Outcome} */
    const { ok, blocked, detail } = why
      ? { ok: false, blocked: true, detail: why }
      : await run(check);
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

/**
 * The last line: what is left to do. Only a whole run says "all … green": after
 * a run of named checks nobody knows whether the fix broke another one.
 * @param {Result[]} results
 * @param {{ call?: string, whole?: string, only?: boolean, notRun?: string,
 *   wasRed?: string[] }} [run]
 *   `call`: how this run was started, without `--only`; `whole`: the run that
 *   ends the work; `only`: this run was of named checks; `notRun`: what a green
 *   whole run left out; `wasRed`: the checks that were red in an earlier call
 */
export function verdict(
  results,
  {
    call = "pnpm verify",
    whole = call,
    only = false,
    notRun,
    wasRed = [],
  } = {},
) {
  const of = (/** @type {string} */ state) =>
    results.filter((r) => r.state === state).map((r) => r.name);
  const [red, blocked] = [of("red"), of("blocked")];
  if (only && !results.length)
    return `verify: nothing ran. To finish, on the final commit: ${whole}`;
  if (!red.length && !blocked.length && only)
    return `verify: ${of("green").join(", ")} green, and nothing else ran. To finish, on the final commit: ${whole}`;
  if (!red.length && !blocked.length)
    return [
      `verify: all ${results.length} green`,
      wasRed.length && `; red on the way: ${wasRed.join(", ")}`,
      notRun &&
        `; not run: ${notRun}. To finish, on the final commit: ${whole}`,
    ]
      .filter(Boolean)
      .join("");
  return [
    "verify:",
    red.length && `red: ${red.join(", ")}.`,
    blocked.length && `did not run: ${blocked.join(", ")}.`,
    `After the fix: ${call} --only ${[...red, ...blocked].join(",")}. To finish, on the final commit: ${whole}`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Red checks are forgotten after this many days: a branch name comes back. */
const REMEMBERED = 14;

/**
 * Adds red checks to the ones this branch had before, and gives all of them.
 * @param {string} file
 * @param {string} branch its name, or the commit of a checkout without one
 * @param {string[]} [red] the names to add
 * @param {number} [now]
 * @returns {string[]}
 */
export function redSoFar(file, branch, red = [], now = Date.now()) {
  /** @type {Record<string, { at: number, red: string[] }>} */
  let kept = {};
  try {
    kept = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    // no call before this one, or a file cut short: nothing is known
  }
  const young = Object.entries(kept).filter(
    ([, { at }]) => now - at < REMEMBERED * 86_400_000,
  );
  const names = [
    ...new Set([...(Object.fromEntries(young)[branch]?.red ?? []), ...red]),
  ];
  if (red.length) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(
      file,
      JSON.stringify({
        ...Object.fromEntries(young),
        [branch]: { at: now, red: names },
      }),
    );
  }
  return names;
}

/**
 * The last line of a call, with what was red in the calls before it.
 * @param {string} file where the red checks are kept
 * @param {string} branch
 * @param {Result[]} results
 * @param {Parameters<typeof verdict>[1]} run
 */
export function lastLine(file, branch, results, run) {
  const red = results.filter((r) => r.state === "red").map((r) => r.name);
  return verdict(results, { ...run, wasRed: redSoFar(file, branch, red) });
}

/**
 * What the last line has to know about this call, for `verdict`. Where no page
 * could be chosen, the person names one, so the calls show the place for it.
 * @param {{ base: string, page: string[], browser: boolean, only?: string }} values
 * @param {Check[]} all every check of this change
 * @param {Check[]} checks the ones of this run
 */
export function lastCall(values, all, checks) {
  const pages = all.some((check) => check.browser);
  const opened = checks.some((check) => check.browser);
  const unnamed = all.some(
    (check) => check.name === "stories" && check.blocked,
  );
  const call = [
    "pnpm verify",
    ...(values.base === "origin/main" ? [] : [`--base ${values.base}`]),
    ...values.page.map((title) => `--page "${title}"`),
  ].join(" ");
  const page = unnamed ? ' --page "<a page it is about>"' : "";
  return {
    call: opened ? call + page : call,
    whole: pages ? `${call}${page} --browser` : call,
    only: !!values.only,
    ...(!opened && pages && { notRun: "the browser checks" }),
  };
}

/**
 * Runs one command with its output in a file, and says how it ended.
 * @param {string[]} command
 * @param {string} log the file for its output
 * @param {(child: import("node:child_process").ChildProcess) => void} [started]
 * @returns {Promise<Outcome>}
 */
export async function runCommand(command, log, started = () => {}) {
  const [cmd = "", ...args] = command;
  const out = openSync(log, "w");
  const child = spawn(cmd, args, {
    cwd: REPO,
    stdio: ["ignore", out, out],
    // Without a terminal a queued job gives up after minutes: wait for the machine.
    env: {
      ...process.env,
      SLOT_MAX_WAIT: process.env["SLOT_MAX_WAIT"] ?? "2h",
    },
  });
  started(child);
  /** @type {{ code: number | null, why?: string }} */
  const { code, why } = await new Promise((done) => {
    child.on("error", (error) => done({ code: null, why: error.message }));
    child.on("exit", (status, signal) =>
      done({ code: status, ...(signal && { why: `ended by ${signal}` }) }),
    );
  });
  closeSync(out);
  if (code === 0) return { ok: true };
  if (code === NEVER_STARTED)
    return {
      ok: false,
      blocked: true,
      detail: "the machine was busy, so it never started: run it again later",
    };
  const lines = stripVTControlCharacters(readFileSync(log, "utf8"))
    .trimEnd()
    .split("\n");
  return {
    ok: false,
    detail: [
      `$ ${command.join(" ")}`,
      ...(lines.length > TAIL ? [`… all of it: ${log}`] : []),
      ...lines.slice(-TAIL),
      ...(why ? [why] : []),
    ].join("\n"),
  };
}

/**
 * Ends a command with everything it started: pnpm does not pass a signal on
 * to what runs below it, and a type check would go on for minutes. A program
 * hears a signal only between two pieces of work, and svelte-check computes
 * for seconds in one: what still runs after `patience` ms is ended for it.
 * @param {number} pid
 * @param {NodeJS.Signals} signal
 */
export async function stopTree(pid, signal, patience = 2000) {
  const { stdout } = spawnSync("ps", ["-axo", "pid=,ppid="], {
    encoding: "utf8",
  });
  const running = stdout
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number));
  const tree = [pid];
  // the list grows while it is read: children, then theirs
  for (const parent of tree)
    for (const [child, of] of running)
      if (child !== undefined && of === parent) tree.push(child);
  /** @param {NodeJS.Signals | 0} what the ones it still reached */
  const send = (what) =>
    tree.filter((each) => {
      try {
        return process.kill(each, what);
      } catch {
        return false; // ended by itself
      }
    });
  send(signal);
  const until = Date.now() + patience;
  while (send(0).length && Date.now() < until)
    await new Promise((done) => setTimeout(done, 50));
  send("SIGKILL");
}

/**
 * The change a checkout holds, commits and edits alike: both paths of a move,
 * and a deleted file too.
 * @param {string} base
 * @param {string} [repo]
 */
export function readChange(base, repo = REPO) {
  /** @param {...string} args */
  const git = (...args) => {
    const { status, stdout, stderr } = spawnSync("git", args, {
      cwd: repo,
      encoding: "utf8",
      maxBuffer: 1 << 28,
    });
    if (status !== 0)
      throw new Error(`git ${args[0]}: ${stderr.trim() || `exit ${status}`}`);
    return stdout.split("\0").filter(Boolean);
  };
  /** @type {string} */
  let start;
  try {
    start = git("merge-base", base, "HEAD").join("").trim();
  } catch (error) {
    throw new Error(
      `${/** @type {Error} */ (error).message}\n` +
        `The compare needs ${base} and its history: git fetch origin main ` +
        `(a shallow clone: git fetch --unshallow), or name another branch with --base <ref>`,
      { cause: error },
    );
  }
  const untracked = git("ls-files", "-z", "--others", "--exclude-standard");
  const name = git("rev-parse", "--abbrev-ref", "HEAD").join("").trim();
  const diff = ["diff", "-z", "--name-only", "--no-renames"];
  return {
    // without a branch every commit is a change of its own
    branch: name === "HEAD" ? git("rev-parse", "HEAD").join("").trim() : name,
    changed: [...new Set([...git(...diff, start), ...untracked])].sort(),
    uncommitted: [...git(...diff, "HEAD"), ...untracked].filter((file) =>
      READ_BY_GUARDS.test(file),
    ),
    untracked: untracked.filter((file) => READ_BY_GUARDS.test(file)),
    files: [...git("ls-files", "-z"), ...untracked].filter((file) =>
      existsSync(join(repo, file)),
    ),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string", default: "origin/main" },
      browser: { type: "boolean", default: false },
      list: { type: "boolean", default: false },
      only: { type: "string" },
      page: { type: "string", multiple: true, default: [] },
    },
  });
  const { branch, changed, files, ...edits } = readChange(values.base);
  /** @type {Tree} */
  const tree = {
    files,
    read: (file) => readFileSync(join(REPO, file), "utf8"),
  };
  const titles = files.flatMap((file) =>
    PAGE.test(file) ? (declaredTitle(tree.read(file)) ?? []) : [],
  );
  const missing = values.page.filter((title) => !titles.includes(title));
  if (missing.length)
    throw new Error(
      `no page ${missing.join(", ")}: give a stories file's title, for example "${titles.find((title) => title.startsWith("Components/"))}"`,
    );
  const reach = kitSelection({
    files: changed,
    exists: (file) => existsSync(join(REPO, file)),
    select: kitSelector(tree),
  });
  const look = toLookAt({ changed, named: values.page, tree, reach });
  const all = checksFor({ ...edits, look, base: values.base });
  const { checks, notNeeded } = pick(all, {
    browser: values.browser,
    ...(values.only && {
      only: values.only.split(",").map((name) => name.trim()),
    }),
  });
  const units = [...look.titles, ...look.specs];
  if (units.length) {
    mkdirSync(dirname(join(REPO, UNITS_FILE)), { recursive: true });
    writeFileSync(join(REPO, UNITS_FILE), `${units.join("\n")}\n`);
  }
  const width = Math.max(...NAMES.map((name) => name.length));
  if (values.list) {
    for (const { name, says, command, blocked } of checks)
      console.log(
        `${name.padEnd(width)}  ${says}\n${" ".repeat(width)}  ${blocked ? `cannot run: ${blocked.split("\n")[0]}` : command.join(" ")}`,
      );
    return;
  }
  console.log(
    `verify: ${look.titles.join(", ") || "no component's own page changed"}`,
  );
  if (notNeeded.length)
    console.log(
      `not needed: ${notNeeded.join(", ")} (no page shows this change)`,
    );

  const logs = mkdtempSync(join(tmpdir(), "aurora-verify-"));
  /** @type {import("node:child_process").ChildProcess | undefined} */
  let running;
  let stopping = false;
  for (const signal of /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"]))
    process.once(signal, () => {
      const leave = () => {
        rmSync(logs, { recursive: true, force: true });
        process.exit(128 + constants.signals[signal]);
      };
      stopping = true;
      if (!running?.pid) return leave();
      void stopTree(running.pid, signal).then(leave);
    });
  let since = Date.now();
  const results = await runAll(
    checks,
    async ({ name, says, command }) => {
      since = Date.now();
      console.log(`    ${name.padEnd(width)}  ${says}`);
      const outcome = await runCommand(
        command,
        join(logs, `${name}.log`),
        (child) => (running = child),
      );
      // Stopped: nothing more is said or started, the handler ends the run.
      if (stopping) await new Promise(() => {});
      running = undefined;
      return outcome;
    },
    ({ name, state, detail }) => {
      const mark = { green: "ok ", red: "RED", blocked: "---" }[state];
      const took = Math.round((Date.now() - since) / 1000);
      console.log(
        `${mark} ${name.padEnd(width)}  ${state === "blocked" ? "did not run" : `${took} s`}`,
      );
      // at once: a run that is stopped has no last line
      if (state === "red") redSoFar(join(REPO, RED_FILE), branch, [name]);
      if (detail) console.log(detail.replace(/^/gm, "    "));
    },
  );
  const opened = checks.some((check) => check.browser);
  if (opened && look.beyond) console.log(`CI also opens ${look.beyond}`);
  console.log(
    lastLine(
      join(REPO, RED_FILE),
      branch,
      results,
      lastCall(values, all, checks),
    ),
  );
  if (results.every((result) => result.state !== "red"))
    rmSync(logs, { recursive: true, force: true });
  if (results.some((result) => result.state !== "green")) process.exitCode = 1;
}

const self = fileURLToPath(import.meta.url);
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(self)) {
  try {
    await main();
  } catch (error) {
    console.error(`verify: ${/** @type {Error} */ (error).message}`);
    process.exitCode = 1;
  }
}
