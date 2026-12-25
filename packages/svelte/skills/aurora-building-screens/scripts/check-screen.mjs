#!/usr/bin/env node
/**
 * check-screen: finds the screen-rule breaks a script can see in an app that
 * uses Aurora. Plain Node, no dependencies; it ships with the
 * aurora-building-screens skill. Heuristics on the text: it reports what looks
 * wrong and leaves the judgement to a person for `review` findings.
 *
 *   node .claude/skills/aurora-building-screens/scripts/check-screen.mjs <paths…>
 *
 * Paths are files or folders (node_modules, build output, .git, .svelte-kit and
 * test files are skipped). Output: `path:line: <error|review> <id>: <message>`,
 * then a summary; `--json` gives the same to a script. Exit 0 with no `error`
 * finding, 1 with one, 2 on a usage error, a missing path or a rule that does
 * not work. A finding is waived by a comment on the line before it: `aurora-check-ignore <id>: <reason>`.
 *
 * The rules are files: Aurora's in `rules/` beside this one, an app's own in
 * its `.aurora/screen-rules/` (references/checks.md says how to write one).
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readScreen } from "./screen-file.mjs";
import {
  APP_RULES,
  appRulesFolder,
  findings,
  loadRules,
  prove,
  SHIPPED,
} from "./screen-rules.mjs";

/** @typedef {import("./screen-file.mjs").OldNames} OldNames */
/** @typedef {import("./screen-rules.mjs").ScreenRule} ScreenRule */

const SKIP = new Set([
  "node_modules",
  "dist",
  "build",
  ".git",
  ".svelte-kit",
  ".vercel",
  "coverage",
  // What aurora-upgrade writes, and nobody edits.
  "aurora-keep.css",
  // rules and their bad examples, not screens
  ".aurora",
  ".claude",
  ".agents",
]);
const EXT = /\.(svelte|ts|js|mjs|css)$/;
const TEST = /\.(test|spec)\.[cm]?[jt]s$|\.test\.svelte$/;

const USAGE = `Usage: check-screen.mjs <files or folders…>   exit 1 on an error finding
       check-screen.mjs --json <paths…>        the same, as one JSON object
       check-screen.mjs --rules                every rule: what it finds, what to do
       check-screen.mjs --prove                runs each rule over its own examples

An app's own rules are read from ${APP_RULES}/, one file each.`;

/** The list of old token names the installed tokens package ships. */
const OLD_NAMES = "node_modules/@aurora/tokens/dist/deprecated.json";

/**
 * The same list beside the installed `@aurora/svelte`: an app that names only
 * that package has the tokens in the package manager's store, out of its reach.
 */
function besideSvelte(/** @type {string} */ dir) {
  const pkg = join(dir, "node_modules/@aurora/svelte");
  if (!existsSync(join(pkg, "package.json"))) return "";
  const real = realpathSync(pkg);
  /** @type {{ dependencies?: Record<string, string> }} */
  let manifest = {};
  try {
    manifest = JSON.parse(readFileSync(join(real, "package.json"), "utf8"));
  } catch {
    return ""; // the caller says that the list was not read
  }
  const tokens = Object.keys(manifest.dependencies ?? {}).find((name) =>
    /^@[^/]+\/(?:aurora-)?tokens$/.test(name),
  );
  for (let up = real; tokens; up = dirname(up)) {
    const file = join(up, "node_modules", tokens, "dist/deprecated.json");
    if (existsSync(file)) return file;
    if (dirname(up) === up) return "";
  }
  return "";
}

/**
 * Old token names and what replaces each, from the tokens package installed
 * at `from` or above it; null when there is none or its list cannot be read.
 * @param {string} from
 * @returns {OldNames | null}
 */
export function oldTokenNames(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const own = join(dir, OLD_NAMES);
    const file = existsSync(own) ? own : besideSvelte(dir);
    if (file)
      try {
        const { names } = JSON.parse(readFileSync(file, "utf8"));
        return Object.fromEntries(
          Object.entries(names).map(([name, n]) => [
            name,
            n.replacedBy ?? null,
          ]),
        );
      } catch {
        return null; // the other checks do not need it; main() says so
      }
    if (dirname(dir) === dir) return null;
  }
}

/**
 * Every finding in one file's text.
 * @param {string} text
 * @param {string} path
 * @param {OldNames | null} [oldNames] see oldTokenNames
 * @param {readonly ScreenRule[]} [rules]
 */
export function checkText(
  text,
  path = "file.svelte",
  oldNames = null,
  rules = SHIPPED,
) {
  return findings(readScreen(text, path, oldNames), rules);
}

/** @param {string} p */
function walk(p, /** @type {string[]} */ out = []) {
  const s = statSync(p);
  if (s.isDirectory()) {
    for (const name of readdirSync(p).sort())
      if (!SKIP.has(name)) walk(join(p, name), out);
  } else if (EXT.test(p) && !TEST.test(p) && !SKIP.has(basename(p)))
    out.push(p);
  return out;
}

/** @param {readonly ScreenRule[]} rules */
function printRules(rules) {
  for (const r of rules)
    console.log(
      `${r.id} (${r.level})\n  finds: ${r.finds}\n  do:    ${r.todo}\n  from:  ${r.from}`,
    );
}

/** @param {readonly ScreenRule[]} rules */
function proveRules(rules) {
  let failed = 0;
  for (const r of rules)
    for (const problem of prove(r)) {
      failed++;
      console.log(`${r.id}: ${problem}`);
    }
  console.log(
    failed
      ? `check-screen: ${failed} example(s) do not hold`
      : `check-screen: every rule finds its bad examples and no good one`,
  );
  return failed ? 1 : 0;
}

/** @param {string[]} argv */
export async function main(argv, cwd = process.cwd()) {
  if (argv.includes("-h") || argv.includes("--help") || argv.length === 0) {
    console.log(USAGE);
    return argv.length === 0 ? 2 : 0;
  }
  const command = argv[0] === "--rules" || argv[0] === "--prove" ? argv[0] : "";
  const json = !command && argv.includes("--json");
  const paths = argv.filter((a) => a !== command && !(json && a === "--json"));
  const unknown = paths.find((a) => a.startsWith("-"));
  const wrong = unknown
    ? `unknown option ${unknown}`
    : command && paths.length
      ? `${command} takes no paths`
      : !command && !paths.length
        ? "--json needs a file or folder"
        : "";
  if (wrong) {
    console.error(`check-screen: ${wrong}\n\n${USAGE}`);
    return 2;
  }

  /** @type {Set<string>} */
  const broken = new Set();
  /** @type {Map<string, { at: string, why: string, files: number }>} */
  const failing = new Map();
  /** @type {Map<string, ScreenRule[]>} */
  const loaded = new Map();
  const rulesFor = async (/** @type {string} */ path) => {
    const folder = appRulesFolder(path);
    if (!folder) return SHIPPED;
    if (!loaded.has(folder)) {
      const { rules, problems } = await loadRules(folder, SHIPPED);
      loaded.set(folder, [...SHIPPED, ...rules]);
      for (const { file, why } of problems)
        broken.add(`${relative(cwd, file)}: ${why}`);
    }
    return loaded.get(folder) ?? SHIPPED;
  };
  /** A rule that does not work must not pass for one that found nothing. */
  const leftOut = () => [
    ...broken,
    ...[...failing].map(
      ([id, { at, why, files }]) =>
        `${id} at ${at}${files > 1 ? ` and ${files - 1} more file(s)` : ""}: ${why}`,
    ),
  ];
  const end = (/** @type {number} */ code) => {
    const out = leftOut();
    for (const b of out) console.error(`check-screen: left out ${b}`);
    return out.length ? 2 : code;
  };

  if (command) {
    const rules = await rulesFor(cwd);
    if (command === "--prove") return end(proveRules(rules));
    printRules(rules);
    return end(0);
  }

  /** @type {({ path: string } & import("./screen-rules.mjs").Finding)[]} */
  const all = [];
  let scanned = 0;
  let unread = false;
  for (const arg of paths) {
    const p = resolve(cwd, arg);
    if (!existsSync(p)) {
      console.error(`check-screen: ${arg}: no such file or folder`);
      return 2;
    }
    // From the file's own place: in a monorepo the app has the package, not the root.
    const oldNames = oldTokenNames(p);
    unread ||= !oldNames;
    for (const path of walk(p)) {
      scanned++;
      const rules = await rulesFor(path);
      const file = readScreen(readFileSync(path, "utf8"), path, oldNames);
      const shown = relative(cwd, path);
      const found = findings(file, rules, ({ id }, why) => {
        const seen = failing.get(id);
        if (seen) seen.files++;
        else failing.set(id, { at: shown, why, files: 1 });
      });
      for (const f of found) {
        all.push({ path: shown, ...f });
        if (!json)
          console.log(`${shown}:${f.line}: ${f.level} ${f.id}: ${f.message}`);
      }
    }
  }
  const errors = all.filter((f) => f.level === "error").length;
  if (json) {
    const said = {
      findings: all,
      scanned,
      leftOut: leftOut(),
      oldTokens: unread ? "not checked" : "checked",
    };
    console.log(JSON.stringify(said, null, 2));
    return end(errors ? 1 : 0);
  }
  console.log(
    `check-screen: ${errors} error(s), ${all.length - errors} to review, ${scanned} file(s) scanned`,
  );
  if (unread)
    console.log(
      `check-screen: old token names not checked: no readable list in ${OLD_NAMES}, nor beside the installed @aurora/svelte`,
    );
  return end(errors ? 1 : 0);
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(realpathSync(invoked)).href)
  // not process.exit(): it cuts off what a slow reader of a pipe has not taken
  process.exitCode = await main(process.argv.slice(2));
