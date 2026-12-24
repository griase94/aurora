#!/usr/bin/env node
/**
 * release-notes: prints what an app must read to move from one Aurora version
 * to another: every release after <from> up to and including <to>, oldest
 * first, each with its changes, and a list of what an upgrade acts on: each
 * pull request that shows in an app, brings a codemod, breaks something or
 * leaves one of these open, and each upgrade note. Plain Node; it
 * reads the releases with the GitHub CLI (`gh`, read-only).
 *
 *   pnpm exec aurora-skills notes <from> <to> [--repo <owner>/aurora]
 *   (or: node <skills folder>/aurora-upgrading/scripts/release-notes.mjs …)
 *
 * Without --repo the owner is read from the app's package.json (the
 * `@aurora/svelte` tarball URL that aurora-pin writes). Exit 0 printed, 2 a
 * usage error or a failed `gh` call.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** @param {string} v "0.17.1" or "v0.17.1" */
export function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** @param {number[]} a @param {number[]} b */
function compare(a, b) {
  for (let i = 0; i < 3; i++)
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
}

/**
 * The tags after `from` up to and including `to`, oldest first.
 * @param {string[]} tags
 * @param {string} from
 * @param {string} to
 */
export function inRange(tags, from, to) {
  const lo = parseVersion(from);
  const hi = parseVersion(to);
  if (!lo || !hi) throw new Error(`not a version: ${!lo ? from : to}`);
  return tags
    .map((t) => ({ t, v: parseVersion(t) }))
    .filter((x) => x.v && compare(x.v, lo) > 0 && compare(x.v, hi) <= 0)
    .sort((a, b) =>
      compare(/** @type {number[]} */ (a.v), /** @type {number[]} */ (b.v)),
    )
    .map((x) => x.t);
}

/** What says "break" and breaks no app: a denial, and how text wraps. */
const HARMLESS = [
  /\bnothing(?:\s+(?!(?:but|and|except)\b)[\w-]+){0,5}\s+break(?:s|ing)?\b/gi,
  /\b(?:no|non|not|never|without|instead of)(?:\s+(?!(?:longer|only|just|merely)\b)[\w-]+)?[\s-]+break(?:s|ing)?\b/gi,
  /\b(?:line|page|word|column)[\s-]break(?:s|ing)?\b/gi,
  /\b(?:lines?|words?|names?|labels?|texts?|titles?|headings?|numbers?|amounts?|address(?:es)?)\s+break(?:s|ing)?\s+(?:between|after|before|at|inside|onto|only|anywhere)\b/gi,
];

/**
 * From the first sentence of a line that says something breaks, or "". Any
 * wording counts but the harmless ones: a line too many costs a glance, a
 * missing one an upgrade.
 */
function breaking(/** @type {string} */ line) {
  const sentences = line.split(/(?<=[.!?])\s+/);
  const at = sentences.findIndex((s) =>
    /\bbreak(?:s|ing)?\b/i.test(
      HARMLESS.reduce(
        (t, h) => t.replace(h, " "),
        s.replace(/`[^`]*`|_/g, " "),
      ),
    ),
  );
  return at < 0
    ? ""
    : sentences
        .slice(at)
        .join(" ")
        .replace(/^[-*+>#\s]*\s/, "")
        .replace(/\.$/, "");
}

/** The heading of a pull request's entry, which ends with its number. */
const ENTRY = /^###\s.*\(#\d+\)$/;

/**
 * The lines of closed code blocks. A block that is still open where the next
 * entry starts is a slip in one Changelog and hides nothing.
 */
function inCode(/** @type {string[]} */ lines) {
  /** @type {Set<number>} */
  const code = new Set();
  for (let i = 0; i < lines.length; i++) {
    const open = /^(?:(?:[-*+>]|\d+[.)])\s+)*(`{3,}(?!.*`)|~{3,})/.exec(
      lines[i] ?? "",
    )?.[1];
    if (!open) continue;
    const next = lines.findIndex(
      (l, j) =>
        j > i && (ENTRY.test(l) || l === "## Upgrade notes" || closes(l, open)),
    );
    if (next < 0 || !closes(lines[next] ?? "", open)) continue;
    for (; i < next; i++) code.add(i);
    code.add(next);
  }
  return code;
}

/** Whether a line is nothing but the end of the block that `open` started. */
const closes = (/** @type {string} */ line, /** @type {string} */ open) =>
  /^(?:`{3,}|~{3,})$/.test(line) &&
  line[0] === open[0] &&
  line.length >= open.length;

/**
 * The part of a release body an upgrade reads, and what it has to act on: one
 * line per pull request that shows in an app, brings a codemod, breaks
 * something or leaves an answer open, and one per upgrade note.
 * @param {string} body
 */
export function summarise(body) {
  const changes =
    /## Changes\n([\s\S]*?)(?=\n## Install|$)/.exec(body)?.[1]?.trim() ??
    body.trim();
  /** @typedef {{ number: string, title: string, says: string[] }} Entry */
  /** @type {(Entry | string)[]} */
  const list = [];
  // A release carries one entry per pull request: a heading that ends with
  // its number, the Changelog as it was written, then the two lines the
  // release run adds. Only the first heading after the entry before names an
  // entry: a heading inside a Changelog, or in a code block there, does not.
  /** @type {Entry} */
  let entry = { number: "", title: "", says: [] };
  let inEntry = false;
  let inNotes = false;
  const open = () => {
    if (!list.includes(entry)) list.push(entry);
    return entry.says;
  };
  const lines = changes.split("\n").map((l) => l.trim());
  const code = inCode(lines);
  for (const [i, l] of lines.entries()) {
    if (code.has(i)) continue;
    if (/^##\s/.test(l)) {
      inNotes = /^##\s+Upgrade notes$/.test(l);
      inEntry = false;
      entry = { number: "", title: "", says: [] };
    } else if (/^###\s/.test(l) && inNotes) {
      list.push(`upgrade note: ${l.replace(/^###\s+/, "")}`);
    } else if (/^###\s/.test(l) && !inEntry) {
      const m = /^###\s+(.*?)(?:\s*\(#(\d+)\))?$/.exec(l);
      entry = { number: m?.[2] ?? "", title: m?.[1] ?? "", says: [] };
      inEntry = true;
    }
    if (inNotes) continue;
    // The run's own two lines end an entry; its Changelog cannot hold them.
    const own = /^(Visible in apps|Codemods):\s*(.*)$/.exec(l);
    if (own) {
      inEntry = false;
      const [, label = "", value = ""] = own;
      const name = label === "Codemods" ? "codemods" : "visible";
      if (/^not stated\b/i.test(value))
        open().push(
          `${name} not stated, read ${entry.number ? `pull request #${entry.number}'s` : "that pull request's"} Changelog yourself`,
        );
      else if (!/^none\b/i.test(value) && value)
        open().push(`${name}: ${value.replace(/\.$/, "")}`);
      continue;
    }
    const said = breaking(l);
    if (said) open().push(said);
  }
  const act = list.map((e) =>
    typeof e === "string"
      ? e
      : `${[e.number && `#${e.number}`, e.title].filter(Boolean).join(" ") || "an entry without a title"} (${e.says.join("; ")})`,
  );
  return { changes, act };
}

/**
 * The repository: from the release URL aurora-pin wrote into the app's
 * package.json, else from the `repository` of the installed package.
 */
export function repoFromPackage(cwd = process.cwd()) {
  const read = (/** @type {string[]} */ ...path) => {
    const p = join(cwd, ...path, "package.json");
    return existsSync(p) ? readFileSync(p, "utf8") : "";
  };
  const m =
    /github\.com\/([^/"]+)\/([^/"]+)\/releases\/download\//.exec(read()) ??
    /"repository":[^}]*?github\.com[/:]([^/"]+)\/([^/"]+?)(?:\.git)?"/.exec(
      read("node_modules", "@aurora", "svelte"),
    );
  return m ? `${m[1]}/${m[2]}` : null;
}

/** Where the changes stand when the releases cannot be read. */
const WITHOUT =
  "Without it: once the new version is installed, `pnpm exec aurora-upgrade plan --from <from>` names the changes that reach this app; references/known-changes.md of the skill aurora-upgrading has them for every version up to the installed one.";

/** @param {string[]} args */
const gh = (args) =>
  execFileSync("gh", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

/** @param {string[]} argv */
export function main(argv, cwd = process.cwd()) {
  const pos = argv.filter(
    (a, i) => !a.startsWith("--") && argv[i - 1] !== "--repo",
  );
  const r = argv.indexOf("--repo");
  const repo = r >= 0 ? argv[r + 1] : repoFromPackage(cwd);
  const [from, to] = pos;
  if (!from || !to || !parseVersion(from) || !parseVersion(to)) {
    console.error(
      "Usage: release-notes.mjs <from> <to> [--repo <owner>/aurora]  (versions like 0.16.2)",
    );
    return 2;
  }
  if (!repo) {
    console.error(
      "release-notes: neither package.json nor the installed package names the repository; " +
        `pass --repo <owner>/aurora. ${WITHOUT}`,
    );
    return 2;
  }
  let tags;
  try {
    tags = gh([
      "release",
      "list",
      "--repo",
      repo,
      "--exclude-drafts",
      "--limit",
      "300",
      "--json",
      "tagName",
      "-q",
      ".[].tagName",
    ])
      .split("\n")
      .filter(Boolean);
  } catch (e) {
    console.error(
      `release-notes: gh release list failed: ${/** @type {Error} */ (e).message}\n${WITHOUT}`,
    );
    return 2;
  }
  const lo = /** @type {number[]} */ (parseVersion(from));
  const hi = /** @type {number[]} */ (parseVersion(to));
  if (compare(lo, hi) >= 0) {
    console.error(`release-notes: ${from} is not older than ${to}`);
    return 2;
  }
  if (
    !tags.some(
      (t) =>
        compare(/** @type {number[]} */ (parseVersion(t) ?? [-1]), hi) === 0,
    )
  ) {
    console.error(
      `release-notes: ${to} is not a release of ${repo}; the newest is ${tags[0] ?? "none"}`,
    );
    return 2;
  }
  const range = inRange(tags, from, to);
  /** @type {string[]} */
  const todo = [];
  for (const tag of range) {
    let body;
    try {
      body = gh([
        "release",
        "view",
        tag,
        "--repo",
        repo,
        "--json",
        "body",
        "-q",
        ".body",
      ]);
    } catch (e) {
      console.error(
        `release-notes: gh release view ${tag} failed: ${/** @type {Error} */ (e).message}`,
      );
      return 2;
    }
    const { changes, act } = summarise(body);
    console.log(`\n# ${tag}\n\n${changes}\n`);
    for (const a of act) todo.push(`${tag}: ${a}`);
  }
  console.log(
    `\n# To act on (${range.length} release(s) after ${from} up to ${to})\n`,
  );
  console.log(
    todo.length
      ? todo.map((t) => `- ${t}`).join("\n")
      : "- nothing marked; still read every entry above",
  );
  return 0;
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(realpathSync(invoked)).href)
  process.exitCode = main(process.argv.slice(2));
