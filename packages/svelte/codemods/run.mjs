#!/usr/bin/env node
/**
 * Aurora's codemod runner: rewrites an app's source for a new Aurora version.
 * Plain Node, no dependencies; it ships inside the package so an app runs it
 * after a version bump. The package's bin is `aurora-codemods`, so it works
 * whatever name the package is installed under:
 *
 *   pnpm exec aurora-codemods [options] <paths...>
 *
 * (Without a bin link: `node node_modules/<installed name>/codemods/run.mjs`,
 * e.g. `@aurora/svelte` when the app was pinned with aurora-pin.)
 *
 *   --write         write the changed files (without it: a dry run that lists what
 *                   would change and writes nothing)
 *   --check         exit 1 when a rule would change a file (for CI)
 *   --rule <id>     run only this rule; repeat the option or separate ids with
 *                   commas (default: every rule)
 *   --list          print the rules and stop
 *   --rules-dir <d> read the rules from this folder (the runner's own tests)
 *   -h, --help      print this usage and stop
 *
 * Paths are files or folders (folders are walked; node_modules, dist, build,
 * .git, .svelte-kit and aurora-keep.css are skipped). Rules are the modules in `rules/`, each
 * `export default { id, description, files, apply(text, path) }`:
 *
 *   id           kebab-case, unique; also the name of the rule's fixtures folder
 *   description  one sentence: what the rule rewrites
 *   files        a glob (`**\/*.svelte`, `**\/*.{ts,svelte}`; a pattern without
 *                a slash matches the file name), an array of globs, or a
 *                predicate `(path) => boolean`
 *   apply        `(text, path) => { text, manual }`: the rewritten text, and a
 *                list of places only a person can finish. Pure and idempotent:
 *                applying a rule to its own output changes nothing.
 *
 * Manual notes (places a rule reports but does not rewrite) are listed apart from
 * the files to rewrite, as `path:line: note`, with their own count in the summary,
 * and never fail `--check`. Exit codes: 0
 * nothing to do (or done), 1 `--check` found a file to rewrite, 2 a usage error,
 * a missing path or a rule that threw.
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKIP = new Set([
  "node_modules",
  "dist",
  "build",
  ".git",
  ".svelte-kit",
  // What aurora-upgrade writes, and nobody edits.
  "aurora-keep.css",
]);

/**
 * @typedef {{ text: string, manual: string[] }} Applied
 * @typedef {{
 *   id: string,
 *   description: string,
 *   files: string | string[] | ((path: string) => boolean),
 *   apply: (text: string, path: string) => Applied,
 * }} Rule
 */

/** A glob as a RegExp: `**`, `*`, `?` and `{a,b}`; `/` separates folders. */
export function globToRegExp(/** @type {string} */ glob) {
  let re = "";
  let depth = 0;
  for (let i = 0; i < glob.length; i++) {
    const c = /** @type {string} */ (glob[i]);
    if (c === "*") {
      if (glob[i + 1] === "*") {
        i++;
        if (glob[i + 1] === "/") {
          i++;
          re += "(?:.*/)?";
        } else re += ".*";
      } else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else if (c === "{") {
      depth++;
      re += "(?:";
    } else if (c === "}" && depth) {
      depth--;
      re += ")";
    } else if (c === "," && depth) re += "|";
    else re += c.replace(/[.+^$()|[\]\\]/g, "\\$&");
  }
  try {
    return new RegExp(`^${re}$`);
  } catch {
    throw new Error(`invalid glob "${glob}"`);
  }
}

/** Whether a rule's `files` selects a path (posix separators). */
export function selects(
  /** @type {Rule["files"]} */ files,
  /** @type {string} */ path,
) {
  if (typeof files === "function") return files(path);
  const base = path.slice(path.lastIndexOf("/") + 1);
  return (Array.isArray(files) ? files : [files]).some((g) =>
    globToRegExp(g).test(g.includes("/") ? path : base),
  );
}

/** Every `.mjs` rule in a folder, sorted by id. */
export async function loadRules(
  /** @type {string} */ dir = join(HERE, "rules"),
) {
  /** @type {Rule[]} */
  const rules = [];
  if (!existsSync(dir)) return rules;
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith(".mjs") || f.endsWith(".test.mjs")) continue;
    const mod = await import(pathToFileURL(join(dir, f)).href);
    rules.push(mod.default);
  }
  return rules.sort((a, b) => a.id.localeCompare(b.id));
}

/** What a rule contract breaks, as messages (empty when it holds). */
export function ruleProblems(/** @type {Partial<Rule>} */ rule) {
  const out = [];
  if (!rule.id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(rule.id))
    out.push(`id "${rule.id}" is not kebab-case`);
  if (!rule.description) out.push(`${rule.id}: no description`);
  if (
    typeof rule.files !== "function" &&
    typeof rule.files !== "string" &&
    !Array.isArray(rule.files)
  )
    out.push(`${rule.id}: files is neither a glob nor a predicate`);
  if (typeof rule.apply !== "function") out.push(`${rule.id}: no apply`);
  return out;
}

/** Files under the given paths, posix paths relative to `cwd`. */
export function walk(
  /** @type {string[]} */ paths,
  /** @type {string} */ cwd = process.cwd(),
) {
  /** @type {string[]} */
  const out = [];
  // Real paths of the folders being walked: a symlink back up the tree ends there.
  const open = new Set();
  const visit = (/** @type {string} */ abs) => {
    const st = statSync(abs);
    if (st.isDirectory()) {
      const real = realpathSync(abs);
      if (open.has(real)) return;
      open.add(real);
      for (const name of readdirSync(abs).sort())
        if (!SKIP.has(name)) visit(join(abs, name));
      open.delete(real);
    } else out.push(relative(cwd, abs).split("\\").join("/"));
  };
  for (const p of paths) visit(resolve(cwd, p));
  return out;
}

/**
 * Runs rules over files.
 * @param {{ rules: Rule[], paths: string[], write?: boolean, cwd?: string }} o
 * @returns {{ changed: { path: string, rules: string[] }[], manual: { path: string, rule: string, note: string }[], scanned: number }}
 */
export function runRules({ rules, paths, write = false, cwd = process.cwd() }) {
  const files = walk(paths, cwd);
  /** @type {{ path: string, rules: string[] }[]} */
  const changed = [];
  /** @type {{ path: string, rule: string, note: string }[]} */
  const manual = [];
  for (const path of files) {
    const mine = rules.filter((r) => selects(r.files, path));
    if (!mine.length) continue;
    const before = readFileSync(join(cwd, path), "utf8");
    let text = before;
    /** @type {string[]} */
    const touched = [];
    for (const rule of mine) {
      let res;
      try {
        res = rule.apply(text, path);
      } catch (e) {
        throw new Error(
          `rule ${rule.id} failed on ${path}: ${/** @type {Error} */ (e).message}`,
          { cause: e },
        );
      }
      for (const note of res.manual ?? [])
        manual.push({ path, rule: rule.id, note });
      if (res.text !== text) touched.push(rule.id);
      text = res.text;
    }
    if (text !== before) {
      changed.push({ path, rules: touched });
      if (write) writeFileSync(join(cwd, path), text);
    }
  }
  return { changed, manual, scanned: files.length };
}

/** @param {string[]} argv */
export function parseArgs(argv) {
  const o = {
    write: false,
    check: false,
    list: false,
    help: false,
    /** @type {string | undefined} */ rulesDir: undefined,
    /** @type {string[]} */ ruleIds: [],
    /** @type {string[]} */ paths: [],
  };
  let i = 0;
  const value = (/** @type {string} */ flag) => {
    const v = argv[++i];
    if (v === undefined || v.startsWith("--"))
      throw new Error(`${flag} needs a value`);
    return v;
  };
  for (; i < argv.length; i++) {
    const a = /** @type {string} */ (argv[i]);
    if (a === "--write") o.write = true;
    else if (a === "--check") o.check = true;
    else if (a === "--list") o.list = true;
    else if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--rules-dir") o.rulesDir = resolve(value(a));
    else if (a === "--rule") o.ruleIds.push(...value(a).split(","));
    else if (a.startsWith("--rule=")) o.ruleIds.push(...a.slice(7).split(","));
    else if (a.startsWith("--")) throw new Error(`unknown option ${a}`);
    else o.paths.push(a);
  }
  return o;
}

export const USAGE = `usage: aurora-codemods [options] <paths...>

  --write         write the changed files (without it: a dry run, nothing is written)
  --check         exit 1 when a rule would change a file (for CI)
  --rule <id>     run only this rule; repeat the option or separate ids with commas
  --list          print the rules and stop
  -h, --help      print this usage and stop`;

/** A manual note as `path:line: note` (rules prefix a note with `line N: `). */
export function formatManual(/** @type {{ path: string, note: string }} */ m) {
  const at = /^line (\d+): ([\s\S]*)$/.exec(m.note);
  return at ? `${m.path}:${at[1]}: ${at[2]}` : `${m.path}: ${m.note}`;
}

async function main() {
  let o;
  try {
    o = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(String(/** @type {Error} */ (e).message));
    process.exit(2);
  }
  if (o.help) {
    console.log(USAGE);
    return;
  }
  const all = await loadRules(o.rulesDir);
  if (o.list) {
    for (const r of all) console.log(`${r.id}: ${r.description}`);
    if (!all.length) console.log("no rules in this version");
    return;
  }
  const unknown = o.ruleIds.filter((id) => !all.some((r) => r.id === id));
  if (unknown.length) {
    console.error(
      `unknown rule ${unknown.join(", ")}; known: ${all.map((r) => r.id).join(", ") || "none"}`,
    );
    process.exit(2);
  }
  if (!o.paths.length) {
    console.error(
      "usage: aurora-codemods [--write] [--check] [--rule <id>...] <paths...>",
    );
    process.exit(2);
  }
  const rules = o.ruleIds.length
    ? all.filter((r) => o.ruleIds.includes(r.id))
    : all;
  /** @type {ReturnType<typeof runRules>} */
  let res;
  try {
    res = runRules({ rules, paths: o.paths, write: o.write });
  } catch (e) {
    console.error(String(/** @type {Error} */ (e).message));
    process.exit(2);
  }
  for (const c of res.changed)
    console.log(
      `${o.write ? "rewrote" : "would rewrite"} ${c.path} (${c.rules.join(", ")})`,
    );
  if (res.manual.length) {
    console.log(`manual, finish by hand (${res.manual.length}):`);
    for (const m of res.manual) console.log(`  ${formatManual(m)}`);
  }
  console.log(
    `${res.changed.length} file(s) ${o.write ? "rewritten" : "to rewrite"}, ${res.manual.length} manual note(s), ${res.scanned} scanned`,
  );
  if (!o.write && !o.check)
    console.log(
      "dry run: nothing was written; add --write to apply the changes",
    );
  if (o.check && res.changed.length) process.exitCode = 1;
}

// Compared by real path: an app reaches this file through a symlink (pnpm).
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  await main();
