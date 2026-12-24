#!/usr/bin/env node
/**
 * release-notes: prints what an app must read to move from one Aurora version
 * to another: every release after <from> up to and including <to>, oldest
 * first, each with its changes, and a summary of the lines an upgrade acts on
 * (Visible in apps, Codemods, breaking notes, "not stated"). Plain Node; it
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

/**
 * The part of a release body an upgrade reads, and the lines it acts on.
 * @param {string} body
 */
export function summarise(body) {
  const changes =
    /## Changes\n([\s\S]*?)(?=\n## Install|$)/.exec(body)?.[1]?.trim() ??
    body.trim();
  /** @type {string[]} */
  const act = [];
  // A release carries one entry per pull request: a heading that ends with
  // its number, the Changelog as it was written, then the two lines the
  // release run adds. A line of those that says "not stated" is answered in
  // that pull request. Only the first heading after the entry before names an
  // entry: a heading inside a Changelog, or in a code block there, does not.
  let entry = "";
  let inEntry = false;
  for (const line of changes.split("\n")) {
    const l = line.trim();
    if (/^##\s/.test(l)) {
      entry = "";
      inEntry = false;
    } else if (/^###\s/.test(l) && !inEntry) {
      entry = /\(#(\d+)\)$/.exec(l)?.[1] ?? "";
      inEntry = true;
    }
    /** @type {string | null} */
    let note = null;
    // the run's own two lines end an entry; its Changelog cannot hold them
    if (/^(Visible in apps|Codemods):/.test(l)) inEntry = false;
    if (/^(Visible in apps|Codemods):\s*not stated\b/i.test(l))
      note = `${l} -> read ${entry ? `pull request #${entry}'s` : "that pull request's"} Changelog yourself`;
    else if (/^Codemods:/.test(l) && !/^Codemods:\s*none\b/i.test(l)) note = l;
    else if (/^Visible in apps:\s*(fix|improvement)/i.test(l)) note = l;
    else if (/\bbreak(s|ing)?\b/i.test(l)) note = l;
    if (note && !act.includes(note)) act.push(note);
  }
  return { changes, act };
}

/** The repository from the app's package.json, if aurora-pin wrote it. */
function repoFromPackage(cwd = process.cwd()) {
  const p = join(cwd, "package.json");
  if (!existsSync(p)) return null;
  const m = /github\.com\/([^/"]+)\/([^/"]+)\/releases\/download\//.exec(
    readFileSync(p, "utf8"),
  );
  return m ? `${m[1]}/${m[2]}` : null;
}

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
      "release-notes: no GitHub release URL in package.json to read the repository from " +
        "(an npm pin has none); pass --repo <owner>/aurora",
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
      `release-notes: gh release list failed: ${/** @type {Error} */ (e).message}`,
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
  process.exit(main(process.argv.slice(2)));
