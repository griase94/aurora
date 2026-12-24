#!/usr/bin/env node
/**
 * The look rule of a pull request (CI job `static`): a component whose
 * markup, classes, styles, defaults or tokens changed is named in the
 * `aurora-entry` block of an upgrade note this pull request adds, either as
 * changed, with the way to keep the old look, or as the same, with the reason.
 * A note of an earlier release does not do: an app that comes from a later one
 * never reads it. A note that no release has yet does, once this pull request
 * makes it say what the look is now: several pull requests go into one release,
 * and an app compares releases. What counts as a
 * change: scripts/look-diff.mjs.
 *
 *   node scripts/ci/look-check.mjs [--base <ref>] [--head <ref>] [--warn]
 *
 * --base  the branch this one goes into (default: origin/main); the compare
 *         starts at the merge base
 * --warn  print the problems and exit 0
 *
 * In GitHub Actions the problems and the block go into the job summary too.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { componentsAt, lookChangesBetween } from "../look-diff.mjs";
import { FENCE_INFO, parseEntry } from "../upgrade-entries.mjs";
import { NOTES_DIR } from "../upgrade-notes.mjs";

/** @typedef {import("../look-diff.mjs").LookChange} LookChange */
/** @typedef {import("../upgrade-entries.mjs").Change} Change */

/** @param {string[]} facts @param {string} sign */
const sample = (facts, sign) => {
  const lines = facts
    .slice(0, 4)
    .map((f) => `      ${sign} ${f.slice(0, 140)}`);
  if (facts.length > 4) lines.push(`      ${sign} and more like these`);
  return lines;
};

/** What a change is about, whatever its sentences say. @param {Change} c */
const subject = ({ components, look, keep = {} }) =>
  JSON.stringify([
    [...components].sort(),
    look,
    keep.none ?? [keep.css, keep.root, keep.prop, Boolean(keep.manual)],
  ]);

/**
 * What is missing, one text per component; empty when the rule holds.
 * @param {LookChange[]} changes
 * @param {{ file: string, text: string, older?: boolean }[]} notes the notes
 *   this pull request adds or edits; `older`: a release has it already
 * @param {{ known?: Parameters<typeof parseEntry>[1], before?: string[], unreleased?: string[] }} [opts]
 *   `before`: the texts at the base of the notes it edits, renames or
 *   removes; what they said is about an earlier change, reworded or not.
 *   `unreleased`: the same for notes that no release has: a change they
 *   already had word for word is the earlier one, an edited one is this one's
 * @returns {string[]}
 */
export function lookProblems(
  changes,
  notes,
  { known, before = [], unreleased = [] } = {},
) {
  /** @type {string[]} */
  const problems = [];
  /** @type {Set<string>} */
  const named = new Set();
  /** @type {Map<string, string>} named in a note that was there before */
  const late = new Map();
  /** @param {string[]} texts @param {(c: Change) => string} as */
  const said = (texts, as) =>
    texts.flatMap((text) => (parseEntry(text).entry?.changes ?? []).map(as));
  const word = (/** @type {Change} */ c) => JSON.stringify(c);
  const old = [...said(before, subject), ...said(unreleased, word)];
  for (const { file, text, older } of notes) {
    const r = parseEntry(text, known);
    problems.push(...r.problems.map((p) => `${basename(file)}: ${p}`));
    for (const c of r.entry?.changes ?? []) {
      const at = old.findIndex((o) => o === subject(c) || o === word(c));
      if (at >= 0) old.splice(at, 1);
      else
        for (const p of c.components)
          if (older) late.set(p, basename(file));
          else named.add(p);
    }
  }
  for (const { component, files } of changes) {
    if (named.has(component)) continue;
    problems.push(
      [
        `${component} may look different, and no upgrade note of this pull request names it`,
        ...(late.has(component)
          ? [
              `    ${late.get(component)} does, but a release has it already: write a note of your own`,
            ]
          : []),
        ...files.flatMap((f) => [
          `    ${f.path}`,
          ...sample(f.removed, "-"),
          ...sample(f.added, "+"),
        ]),
      ].join("\n"),
    );
  }
  return problems;
}

/** The block to paste for the parts that are missing. */
export function template(/** @type {string[]} */ components) {
  const change = {
    components,
    look: "changed",
    was: "<how it looked, one sentence>",
    now: "<how it looks, one sentence>",
    keep: { css: ":root { --au-token: old-value; }" },
  };
  return [
    `\`\`\`${FENCE_INFO}`,
    JSON.stringify({ changes: [change] }, null, 2),
    "```",
  ].join("\n");
}

function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string", default: "origin/main" },
      head: { type: "string", default: "HEAD" },
      warn: { type: "boolean", default: false },
    },
  });
  const git = (/** @type {string[]} */ ...args) =>
    execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 26 });
  const repo = git("rev-parse", "--show-toplevel").trim();
  let base = "";
  try {
    base = git("merge-base", values.base, values.head).trim();
  } catch {
    console.error(
      `look-check: ${values.base} and ${values.head} have no common commit here; a shallow clone needs its history (git fetch --unshallow, or fetch-depth: 0)`,
    );
    process.exit(2);
  }
  const changes = lookChangesBetween({ repo, base, head: values.head });
  const touched = git(
    "diff",
    "--name-status",
    "--no-renames",
    base,
    values.head,
    "--",
    `:/${NOTES_DIR}`,
  )
    .split("\n")
    .map((l) => l.split("\t"))
    .filter(([, f]) => f?.endsWith(".md") && basename(f) !== "README.md")
    .map(([status, f]) => ({ status, file: String(f) }));
  let released = "";
  try {
    released = git("describe", "--tags", "--abbrev=0", "--match=v*", base);
  } catch {
    // Without a tag nobody knows: every note counts as released.
  }
  const inTag = new Set(
    released &&
      git(
        "ls-tree",
        "--full-tree",
        "--name-only",
        released.trim(),
        `${NOTES_DIR}/`,
      ).split("\n"),
  );
  /** Whether an app may have read it. @param {string | undefined} file */
  const isOut = (file) => !released || inTag.has(String(file));
  const notes = touched
    .filter((t) => t.status !== "D")
    .map(({ file, status }) => ({
      file,
      text: git("show", `${values.head}:${file}`),
      older: status !== "A" && isOut(file),
    }));
  const there = touched.filter((t) => t.status !== "A");
  const textAt = (/** @type {{ file: string }} */ { file }) =>
    git("show", `${base}:${file}`);
  const before = there.filter((t) => isOut(t.file)).map(textAt);
  const unreleased = there.filter((t) => !isOut(t.file)).map(textAt);
  const known = {
    // A part this pull request removes is named too.
    components: new Set([
      ...componentsAt(repo, base),
      ...componentsAt(repo, values.head),
    ]),
    codemods: new Set(
      git(
        "ls-tree",
        "--name-only",
        values.head,
        ":/packages/svelte/codemods/rules/",
      )
        .split("\n")
        .filter((f) => f.endsWith(".mjs") && !f.includes(".test."))
        .map((f) => basename(f, ".mjs")),
    ),
  };
  const problems = lookProblems(changes, notes, {
    known,
    before,
    unreleased,
  });
  if (!problems.length) {
    console.log(
      changes.length
        ? `look-check: every changed part is in an upgrade note (${changes.map((c) => c.component).join(", ")})`
        : "look-check: nothing here can change a look",
    );
    return;
  }
  const level = values.warn ? "warning" : "error";
  for (const p of problems) {
    const [first, ...rest] = p.split("\n");
    console.log(
      `::${level} title=Look rule::${String(first).replace(/%/g, "%25")}`,
    );
    if (rest.length) console.log(rest.join("\n"));
  }
  const missing = changes
    .map((c) => c.component)
    .filter((c) => problems.some((p) => p.startsWith(`${c} may look`)));
  const help = missing.length
    ? `End a note in ${NOTES_DIR}/ with this block. A part that looks the same gets\n` +
      `{ "components": [...], "look": "same", "why": "..." }. The fields: ${NOTES_DIR}/README.md\n\n` +
      template(missing)
    : "";
  if (help) console.log(`\n${help}`);
  const summary = process.env["GITHUB_STEP_SUMMARY"];
  if (summary)
    appendFileSync(
      summary,
      `### Look rule\n\n~~~~text\n${problems.join("\n\n")}\n~~~~\n\n${help}\n`,
    );
  if (!values.warn) process.exit(1);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
