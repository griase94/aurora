#!/usr/bin/env node
/**
 * What a release says about a pull request, read before the merge (CI job
 * `static`): `scripts/release.mjs` quotes its Changelog and two answers,
 * "Visible in apps" and "Codemods", and writes "not stated" for an answer it
 * cannot read. An app that upgrades then learns nothing, so a pull request
 * that a release will quote has to answer in the words the release run reads.
 *
 * Input through the environment, never through the shell:
 *   PACKAGES_CHANGED  "true" when the diff touches packages/**
 *   LABELS            JSON array of the pull request's label names: a release
 *                     label other than aurora:skip is quoted as well
 *   REPO, PR          where the pull request's text is read as it is now, so
 *                     that "re-run failed jobs" sees a corrected one
 *   PR_BODY           the text at the time of the event, where that fails
 * --base, --head: the commits to compare for the upgrade notes it adds.
 */
import { execFileSync } from "node:child_process";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { codemodsLine, section, visibleInApps } from "../release.mjs";
import { parseEntry } from "../upgrade-entries.mjs";
import { NOTES_DIR } from "../upgrade-notes.mjs";

const ANSWERS =
  "`fix` (something was wrong), `improvement` (it looks or behaves differently on purpose, also where an app can keep what it had) or `none` (nobody who uses an app sees or feels a difference)";

/**
 * @param {string} body the pull request's text
 * @returns {string[]} the problems; empty when a release can quote it
 */
export function releaseLineProblems(body) {
  /** @type {string[]} */
  const out = [];
  const changelog = section(body, "Changelog")
    .split("\n")
    .filter((l) => !/^[\s>*_-]*(Visible in apps|Codemods)\b/i.test(l))
    .join("\n")
    .trim();
  if (!changelog)
    out.push(
      "`## Changelog` is empty: say what changed for an app and what to do about it",
    );
  const plain = body.replace(/<!--[\s\S]*?-->/g, "");
  const line = /^[\s>*_-]*Visible in apps\b[^\n]*/im.exec(plain)?.[0].trim();
  const visible = visibleInApps(body);
  if (!visible || /fix\W+improvement\W+none/i.test(line ?? ""))
    out.push(
      `${line ? `"${line}" is no answer the release notes read` : "there is no `Visible in apps:` line"}: write one word, as in "Visible in apps: fix". ${ANSWERS}`,
    );
  const codemods = codemodsLine(body);
  if (!codemods || /^not stated\b|^none\s*\|/i.test(codemods))
    out.push(
      'there is no answer the release notes can print for Codemods: write "Codemods: none", or the rule ids an app must run, with the command',
    );
  return out;
}

/**
 * Whether "none" stands beside a note that says a look changed. It can be true:
 * a note may describe an earlier change. So it is a question, not a refusal.
 * @param {string} body
 * @param {string[]} notes the upgrade notes the pull request adds
 */
export const doubtsNone = (body, notes) =>
  visibleInApps(body) === "none" &&
  notes.some((text) =>
    parseEntry(text).entry?.changes?.some((c) => c.look === "changed"),
  );

/** Whether the next release quotes the pull request. */
export const isQuoted = (
  /** @type {boolean} */ packagesChanged,
  /** @type {string[]} */ labels,
) => packagesChanged || labels.some((l) => /^aurora:(?!skip$)/.test(l));

/** The pull request's text as it is now. */
function currentBody() {
  const { REPO, PR, PR_BODY = "" } = process.env;
  if (!REPO || !PR) return PR_BODY;
  try {
    return execFileSync(
      "gh",
      ["api", `repos/${REPO}/pulls/${PR}`, "--jq", '.body // ""'],
      { encoding: "utf8" },
    );
  } catch {
    console.log("release-lines: reads the text from the event");
    return PR_BODY;
  }
}

function main() {
  const { PACKAGES_CHANGED, LABELS = "[]" } = process.env;
  if (!isQuoted(PACKAGES_CHANGED === "true", JSON.parse(LABELS))) {
    console.log("release-lines: no release quotes this pull request");
    return;
  }
  const { values } = parseArgs({
    options: {
      base: { type: "string", default: "origin/main" },
      head: { type: "string", default: "HEAD" },
    },
  });
  const git = (/** @type {string[]} */ ...args) =>
    execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 26 });
  const notes = git(
    "diff",
    "--name-only",
    "--no-renames",
    "--diff-filter=A",
    `${values.base}...${values.head}`,
    "--",
    `:/${NOTES_DIR}`,
  )
    .split("\n")
    .filter((f) => f.endsWith(".md") && basename(f) !== "README.md")
    .map((f) => git("show", `${values.head}:${f}`));
  const body = currentBody();
  const problems = releaseLineProblems(body);
  if (doubtsNone(body, notes))
    console.log(
      "::warning title=Release lines::Visible in apps says none, and an upgrade note of this pull request says that a look changed. Right only where the note is about an earlier change.",
    );
  for (const p of problems)
    console.log(`::error title=Release lines::${p.replace(/%/g, "%25")}`);
  if (problems.length) {
    console.log(
      "Correct the pull request's text, then re-run the failed jobs (or push): the text is read anew.",
    );
    process.exitCode = 1;
  } else console.log("release-lines: a release can quote this pull request");
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
