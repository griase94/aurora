#!/usr/bin/env node
/**
 * Installs the agent skills that ship with this version of Aurora into an
 * app, so a coding agent working in the app builds screens and upgrades
 * Aurora the library's way. Plain Node, no dependencies. The package's bin is
 * `aurora-skills`:
 *
 *   pnpm exec aurora-skills [options]
 *
 * (Without a bin link: `node node_modules/<installed name>/skills/install.mjs`,
 * e.g. `@aurora/svelte` when the app was pinned with aurora-pin.)
 *
 *   pnpm exec aurora-skills check-screen <paths…>   the screen check of
 *                aurora-building-screens (its scripts/check-screen.mjs)
 *   pnpm exec aurora-skills notes <from> <to>       the release notes between two
 *                versions (aurora-upgrading's scripts/release-notes.mjs)
 *   pnpm exec aurora-skills gap <command>           record what the library lacks and
 *                draft the issue for it (aurora-reporting-gaps' scripts/gap.mjs)
 *   pnpm exec aurora-skills learn <command>         keep what the app taught in the ledger,
 *                and list what other apps' learnings mean for this one
 *                (aurora-learning's scripts/learn.mjs)
 *   pnpm exec aurora-skills choose <words…>         which component fits: the decision
 *                table and the nearest components (aurora-building-screens'
 *                scripts/catalog.mjs)
 *   pnpm exec aurora-skills component <Name>        one component's card: its import,
 *                when to use it, when not, its props and an example (same script)
 *
 *   --dir <d>    the app's skills folder (default: .claude/skills under the
 *                current directory)
 *   --check      write nothing; exit 1 when the installed skills differ from
 *                the ones this version ships (for CI)
 *   --list       print the skills this version ships and stop
 *   -h, --help   print this usage and stop
 *
 * `aurora-<name>.rule.md` beside this file goes into `.claude/rules/aurora-<name>.md`
 * the same way: Claude Code
 * reads one when an agent opens a file its `paths:` match, and it names the skill
 * to open. Only beside a `.claude/skills`; another `--dir` gets no rule.
 *
 * Every shipped skill is a folder whose name starts with `aurora-`. Installing
 * copies each into `<dir>/<name>/` (a copy, not a link: node_modules is not
 * committed, and a fresh clone or a cloud session must see the files),
 * replaces what an earlier version installed there, and removes the folders
 * an earlier install of this package recorded that this version no longer
 * ships. `<dir>/.aurora-skills.json` records, per package, the version and the
 * installed names; a folder it does not list (the app's own skills, an
 * `aurora-*` skill of another package) is never touched, and a shipped name
 * that already exists unlisted stops the install (exit 2). `--check` compares
 * text with line endings normalised; keep the app's formatters away from the
 * installed folders. Exit codes: 0 done (or up to date), 1 `--check` found a
 * difference, 2 a usage error or a folder it will not overwrite.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PREFIX = "aurora-";
const STAMP = ".aurora-skills.json";
/** A skill folder name the installer may create or remove: no path parts. */
const SAFE_NAME = /^aurora-[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The same for a rule's file. */
const SAFE_RULE = /^aurora-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

const USAGE = `Usage: aurora-skills [--dir <skills folder>] [--check] [--list]
       aurora-skills check-screen <paths…> | --rules | --prove
       aurora-skills notes <from> <to> [--repo <owner>/aurora]
       aurora-skills gap <command>   (gap --help lists the commands)
       aurora-skills learn <command> (learn --help lists the commands)
       aurora-skills choose <words…> [--json]
       aurora-skills component <Name> [--json]

Copies the agent skills of this Aurora version into the app's .claude/skills.
  --dir <d>   the skills folder (default: .claude/skills)
  --check     write nothing; exit 1 when the installed skills are not this version's
  --list      print the shipped skills and stop
  -h, --help  print this usage`;

/** The skill folders shipped beside this file. */
export function shippedSkills(root = HERE) {
  return readdirSync(root)
    .filter((n) => n.startsWith(PREFIX))
    .filter((n) => statSync(join(root, n)).isDirectory())
    .filter((n) => existsSync(join(root, n, "SKILL.md")))
    .sort();
}

/** Stands in every rule we ship: the stamp lies in another folder and can be lost. */
const RULE_MARK = "<!-- Written by aurora-skills;";
const isOurRule = (/** @type {string} */ path, /** @type {string[]} */ known) =>
  known.includes(basename(path)) || text(path).includes(RULE_MARK);

/** Where a rule stands beside this file; installed, it is `<name>.md`. */
const ruleSource = (/** @type {string} */ root, /** @type {string} */ name) =>
  join(root, name.replace(/\.md$/, ".rule.md"));

/** The rules shipped beside this file, by the name they are installed under. */
export function shippedRules(root = HERE) {
  return readdirSync(root)
    .filter((n) => n.endsWith(".rule.md"))
    .map((n) => n.replace(/\.rule\.md$/, ".md"))
    .filter((n) => SAFE_RULE.test(n))
    .sort();
}

/** Where the rules belong for a skills folder, or null where Claude Code reads none. */
function rulesFolder(/** @type {string} */ target) {
  const parent = dirname(resolve(target));
  return basename(target) === "skills" && basename(parent) === ".claude"
    ? join(parent, "rules")
    : null;
}

/** Files under `dir`, relative, sorted; evals and tests are not shipped. */
function files(dir) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ d) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) {
        if (name === "evals") continue;
        walk(p);
      } else if (!/\.test\.[cm]?[jt]s$/.test(name)) out.push(relative(dir, p));
    }
  };
  walk(dir);
  return out;
}

/** The name and version of the package this file ships in. */
function packageInfo(root = HERE) {
  const pkg = JSON.parse(
    readFileSync(join(root, "..", "package.json"), "utf8"),
  );
  return {
    name: String(pkg.name ?? "aurora"),
    version: String(pkg.version ?? "0.0.0"),
  };
}

/** @typedef {{ version: string, skills: string[], rules?: string[] }} Entry */

/**
 * The stamp: per package, the version and the names it installed.
 * @param {string} target
 * @returns {Record<string, Entry>}
 */
function readStamp(target) {
  const p = join(target, STAMP);
  if (!existsSync(p)) return {};
  try {
    const data = JSON.parse(readFileSync(p, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

/**
 * This package's entries in the stamp: its own name, and the same name under
 * any earlier npm scope (after the packages moved to another scope). Their
 * skill lists are merged; the install then keeps one entry under `pkg`.
 * @param {Record<string, Entry>} stamp
 * @param {string} pkg
 * @returns {[string[], Required<Entry> | undefined]}
 */
function ownEntry(stamp, pkg) {
  const bare = (/** @type {string} */ n) => n.replace(/^@[^/]+\//, "");
  const keys = Object.keys(stamp).filter((k) => bare(k) === bare(pkg));
  if (!keys.length) return [[], undefined];
  const all = (/** @type {"skills" | "rules"} */ kind) => [
    ...new Set(
      keys.flatMap((k) => {
        const names = stamp[k]?.[kind];
        return Array.isArray(names) ? names : [];
      }),
    ),
  ];
  const version = (stamp[pkg] ?? stamp[keys[0]])?.version;
  return [keys, { version, skills: all("skills"), rules: all("rules") }];
}

/** Text with line endings normalised, so a CRLF checkout compares equal. */
const text = (/** @type {string} */ p) =>
  readFileSync(p, "utf8").replace(/\r\n?/g, "\n");

/**
 * The differences between the shipped skills and `target`, one line each.
 * @param {string} source
 * @param {string} target
 */
export function differences(source, target, pkg = packageInfo(source).name) {
  /** @type {string[]} */
  const out = [];
  const shipped = shippedSkills(source);
  const [, recorded] = ownEntry(readStamp(target), pkg);
  if (existsSync(target))
    for (const n of readdirSync(target))
      if (/^\.aurora-.*\.next$/.test(n))
        out.push(
          `${n}: left over from a failed install; run aurora-skills again`,
        );
  const before = (recorded?.skills ?? []).filter((n) => SAFE_NAME.test(n));
  if (recorded && recorded.version !== packageInfo(source).version)
    out.push(
      `installed from ${pkg} ${recorded.version}, not ${packageInfo(source).version}`,
    );
  for (const name of shipped) {
    const from = join(source, name);
    const to = join(target, name);
    if (!existsSync(to)) {
      out.push(`${name}: not installed`);
      continue;
    }
    if (!before.includes(name)) {
      out.push(
        `${name}: exists but was not installed by aurora-skills; rename or remove it, then install`,
      );
      continue;
    }
    const want = files(from);
    const have = existsSync(to) ? files(to) : [];
    for (const f of want) {
      if (!have.includes(f)) out.push(`${name}/${f}: missing`);
      else if (text(join(from, f)) !== text(join(to, f)))
        out.push(`${name}/${f}: differs`);
    }
    for (const f of have)
      if (!want.includes(f)) out.push(`${name}/${f}: not in this version`);
  }
  for (const n of before)
    if (!shipped.includes(n) && existsSync(join(target, n)))
      out.push(`${n}: no longer shipped`);
  const rules = rulesFolder(target);
  if (!rules) return out;
  const known = (recorded?.rules ?? []).filter((n) => SAFE_RULE.test(n));
  for (const name of shippedRules(source)) {
    const to = join(rules, name);
    if (!existsSync(to)) out.push(`../rules/${name}: not installed`);
    else if (!isOurRule(to, known))
      out.push(
        `../rules/${name}: exists but was not installed by aurora-skills; rename or remove it, then install`,
      );
    else if (text(ruleSource(source, name)) !== text(to))
      out.push(`../rules/${name}: differs`);
  }
  for (const n of known)
    if (!shippedRules(source).includes(n) && existsSync(join(rules, n)))
      out.push(`../rules/${n}: no longer shipped`);
  return out;
}

/**
 * Copies the shipped skills into `target`; returns the installed names.
 * @param {string} source
 * @param {string} target
 * @param {string} version
 */
export function install(
  source,
  target,
  version,
  pkg = packageInfo(source).name,
) {
  mkdirSync(target, { recursive: true });
  const shipped = shippedSkills(source);
  const stamp = readStamp(target);
  const [keys, entry] = ownEntry(stamp, pkg);
  const before = (entry?.skills ?? []).filter((n) => SAFE_NAME.test(n));
  const foreign = shipped.filter(
    (n) => existsSync(join(target, n)) && !before.includes(n),
  );
  const rules = rulesFolder(target);
  const shippedNow = rules ? shippedRules(source) : [];
  const known = (entry?.rules ?? []).filter((n) => SAFE_RULE.test(n));
  if (rules)
    for (const n of shippedNow)
      if (existsSync(join(rules, n)) && !isOurRule(join(rules, n), known))
        throw new Error(
          `${join(rules, n)} already exists and was not installed by aurora-skills; rename or remove it first`,
        );
  if (foreign.length)
    throw new Error(
      `${foreign.join(", ")} already exist${foreign.length === 1 ? "s" : ""} in ${target} and were not installed by aurora-skills; rename or remove them first`,
    );
  for (const n of before)
    if (!shipped.includes(n))
      rmSync(join(target, n), { recursive: true, force: true });
  for (const name of shipped) {
    // Copy beside the folder first, then swap: a failed copy leaves the old
    // version in place instead of half a skill.
    const to = join(target, name);
    const next = join(target, `.${name}.next`);
    rmSync(next, { recursive: true, force: true });
    try {
      for (const f of files(join(source, name))) {
        mkdirSync(dirname(join(next, f)), { recursive: true });
        cpSync(join(source, name, f), join(next, f));
      }
    } catch (error) {
      rmSync(next, { recursive: true, force: true });
      throw error;
    }
    rmSync(to, { recursive: true, force: true });
    renameSync(next, to);
  }
  if (rules) {
    for (const n of known)
      if (!shippedNow.includes(n)) rmSync(join(rules, n), { force: true });
    if (shippedNow.length) mkdirSync(rules, { recursive: true });
    for (const n of shippedNow) cpSync(ruleSource(source, n), join(rules, n));
  }
  for (const k of keys) if (k !== pkg) delete stamp[k];
  stamp[pkg] = {
    version,
    skills: shipped,
    ...(shippedNow.length && { rules: shippedNow }),
  };
  writeFileSync(join(target, STAMP), `${JSON.stringify(stamp, null, 2)}\n`);
  return shipped;
}

/**
 * The skills whose text another version of Aurora installed and this one
 * replaces. An agent in the middle of an upgrade still has the old text open.
 * @returns {{ from: string, names: string[] } | null}
 */
function changedSince(
  /** @type {string} */ source,
  /** @type {string} */ target,
) {
  const { name, version } = packageInfo(source);
  const [, was] = ownEntry(readStamp(target), name);
  if (!was || was.version === version) return null;
  const names = shippedSkills(source).filter((n) => {
    const old = join(target, n, "SKILL.md");
    return (
      was.skills.includes(n) &&
      existsSync(old) &&
      text(old) !== text(join(source, n, "SKILL.md"))
    );
  });
  return names.length ? { from: was.version, names } : null;
}

/** @param {string[]} argv */
export async function main(argv, cwd = process.cwd(), source = HERE) {
  const [command, ...rest] = argv;
  /** @type {Record<string, string[]>} */
  const scripts = {
    "check-screen": ["aurora-building-screens", "scripts", "check-screen.mjs"],
    notes: ["aurora-upgrading", "scripts", "release-notes.mjs"],
    gap: ["aurora-reporting-gaps", "scripts", "gap.mjs"],
    learn: ["aurora-learning", "scripts", "learn.mjs"],
    choose: ["aurora-building-screens", "scripts", "catalog.mjs"],
    component: ["aurora-building-screens", "scripts", "catalog.mjs"],
  };
  if (command !== undefined && Object.hasOwn(scripts, command)) {
    const script = join(source, ...scripts[command]);
    const mod = await import(pathToFileURL(script).href);
    // Two commands share catalog.mjs, so it is told which one was typed.
    const shared = command === "choose" || command === "component";
    return mod.main(shared ? argv : rest, cwd);
  }
  let dir = ".claude/skills";
  let check = false;
  let list = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? "";
    if (a === "-h" || a === "--help") {
      console.log(USAGE);
      return 0;
    } else if (a === "--check") check = true;
    else if (a === "--list" || a === "list") list = true;
    else if (a === "--dir" || a.startsWith("--dir=")) {
      const v = a === "--dir" ? argv[++i] : a.slice("--dir=".length);
      if (!v) {
        console.error(`aurora-skills: --dir needs a folder\n\n${USAGE}`);
        return 2;
      }
      dir = v;
    } else {
      const what = a.startsWith("-") ? "option" : "command";
      console.error(`aurora-skills: unknown ${what} ${a}\n\n${USAGE}`);
      return 2;
    }
  }
  const shipped = shippedSkills(source);
  if (list) {
    for (const n of shipped) console.log(n);
    return 0;
  }
  const target = resolve(cwd, dir);
  const { version } = packageInfo(source);
  const rel = relative(cwd, target);
  const shown = rel === "" ? "." : rel.startsWith("..") ? target : rel;
  const at = rulesFolder(target);
  const rules = at && shippedRules(source).length > 0;
  const shownRules = at ? relative(cwd, at) : "";
  const folders = rules ? `${shown} and ${shownRules}` : shown;
  if (check) {
    const diff = differences(source, target);
    for (const d of diff)
      console.log(
        d.startsWith("../")
          ? d.replace("../rules", shownRules)
          : `${shown}/${d}`,
      );
    if (diff.length) {
      console.log(
        `aurora-skills: ${diff.length} difference(s) from Aurora ${version}; run \`pnpm exec aurora-skills\` and commit ${folders}`,
      );
      return 1;
    }
    console.log(
      `aurora-skills: ${shipped.length} skill(s) match Aurora ${version}`,
    );
    return 0;
  }
  const changed = changedSince(source, target);
  let done;
  try {
    done = install(source, target, version);
  } catch (e) {
    console.error(`aurora-skills: ${/** @type {Error} */ (e).message}`);
    return 2;
  }
  console.log(
    `aurora-skills: installed ${done.join(", ")} (Aurora ${version}) into ${shown}${rules ? `, and ${shippedRules(source).join(", ")} into ${shownRules}` : ""}; commit ${rules ? "both and keep formatters off them" : "the folder and keep formatters off it"}`,
  );
  if (changed)
    console.log(
      `aurora-skills: changed since Aurora ${changed.from}: ${changed.names.join(", ")}. Whoever has one of them open, in the middle of an upgrade for example, has the old text: read it again before the next step.`,
    );
  return 0;
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(realpathSync(invoked)).href)
  main(process.argv.slice(2)).then((code) => {
    // not process.exit(): it cuts off what a slow reader of a pipe has not taken
    process.exitCode = code;
  });
