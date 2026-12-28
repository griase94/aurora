/**
 * Upgrade notes as one file per change. A pull request that changes what an
 * app must do adds `packages/svelte/upgrade-notes/<slug>.md` and never writes
 * a version: the version of a note is the lowest `vX.Y.Z` tag that contains
 * the commit that added its file. `scripts/pack.mjs` writes the assembled
 * notes into the marker region of the upgrading skill's known-changes.md
 * just before it packs the package, and puts the file back afterwards, so
 * the tracked file keeps an empty region and parallel pull requests never
 * edit the same lines. The format rules are in the directory's README.md.
 *
 * Everything that decides something is a pure function below and
 * unit-tested (scripts/upgrade-notes.test.ts); `gitVersions` and
 * `upgradeNotesText` read git and the files.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { compareVersions, parseVersion } from "./release.mjs";
import { REPO } from "./lib/packages.mjs";
import { isSilent, parseEntry, withoutEntry } from "./upgrade-entries.mjs";

/** The fragment directory, relative to the repository root. */
export const NOTES_DIR = "packages/svelte/upgrade-notes";

/** The packed file the notes are written into, relative to its package. */
export const KNOWN_CHANGES =
  "skills/aurora-upgrading/references/known-changes.md";

/** The packed file `aurora-upgrade` reads, relative to its package. */
export const ENTRIES = "upgrade/entries.json";

/**
 * Notes written after the release that carried their change, by slug: the
 * commit that added the file says too late a version. Closed: a new change
 * brings its note with it (scripts/ci/look-check.mjs).
 * @type {Record<string, string>}
 */
export const WRITTEN_LATER = {
  "brand-kbd-separator": "0.32.0",
  "inline-confirm-double": "0.30.3",
  "page-header-figure": "0.39.0",
  "table-linked-rows": "0.31.0",
  "table-nested-head": "0.41.0",
};

export const START = "<!-- upgrade-notes:start -->";
export const END = "<!-- upgrade-notes:end -->";

/** The section of notes that no release carries yet. */
export const UNRELEASED = "Unreleased";

/** The release build names the version it packs (release-build.yml). */
export const RELEASE_ENV = "AURORA_RELEASE_VERSION";

const SLUG = /^[a-z0-9-]+$/;
/** A version number in a note: the tag decides it, never the text. */
const VERSION_TEXT = /\bv?\d+\.\d+\.\d+\b/;
const FENCE = /^\s*(```|~~~)/;

/** @typedef {import("./upgrade-entries.mjs").Entry} Entry */
/** @typedef {{ slug: string, title: string, body: string, entry?: Entry | null }} Fragment */
/** @typedef {Fragment & { version: string, order: number }} PlacedFragment */

/**
 * One fragment's text, checked.
 * @param {string} text the file's content
 * @param {string} file its name (`<slug>.md`), used for the slug and in problems
 * @returns {{ fragment: Fragment | null, problems: string[] }}
 */
export function parseFragment(text, file) {
  const name = basename(file);
  const slug = name.replace(/\.md$/, "");
  /** @type {string[]} */
  const problems = [];
  const fail = (/** @type {string} */ why) => problems.push(`${name}: ${why}`);
  if (!name.endsWith(".md") || !SLUG.test(slug))
    fail("the name is not <slug>.md with a slug of a-z, 0-9 and -");
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const head = /^# (.+)$/.exec(lines[0] ?? "");
  const title = head?.[1]?.trim() ?? "";
  if (!title) fail('the first line is not "# <what changes for an app>"');
  else if (/^v?\d+(\.\d+)*\b/.test(title))
    fail("the title starts with a version number; the tag decides the version");
  if ((lines[1] ?? "").trim() !== "")
    fail("the title is not followed by a blank line");
  const body = withoutEntry(lines.slice(1).join("\n"));
  const { entry, problems: odd } = parseEntry(text);
  odd.forEach(fail);
  if (!body) fail("the body is empty");
  let fenced = false;
  lines.forEach((line, i) => {
    if (FENCE.test(line)) fenced = !fenced;
    if (fenced || FENCE.test(line)) return;
    if (i > 0 && line.startsWith("#"))
      fail(`line ${i + 1} starts with "#"; only the title is a heading`);
    if (VERSION_TEXT.test(line))
      fail(`line ${i + 1} names a version; the tag decides the version`);
  });
  // Either would swallow or cut off the notes that follow in the packed file.
  if (fenced) fail("a code fence is not closed");
  if (text.includes(START) || text.includes(END))
    fail("the text contains a marker of the packed file");
  return {
    fragment: problems.length ? null : { slug, title, body, entry },
    problems,
  };
}

/**
 * Every fragment of a directory (README.md is not one).
 * @param {string} dir
 * @returns {{ fragments: Fragment[], problems: string[] }}
 */
export function readFragments(dir) {
  /** @type {Fragment[]} */
  const fragments = [];
  /** @type {string[]} */
  const problems = [];
  if (!existsSync(dir)) return { fragments, problems };
  for (const name of readdirSync(dir).sort()) {
    if (name === "README.md") continue;
    const r = parseFragment(readFileSync(join(dir, name), "utf8"), name);
    if (r.fragment) fragments.push(r.fragment);
    problems.push(...r.problems);
  }
  // A look that settles another one has to be one an app can keep.
  for (const { slug, entry } of fragments)
    entry?.changes?.forEach(({ keep }, i) => {
      const [, by, n] = /^(.+)\.(\d+)$/.exec(keep?.settledBy ?? "") ?? [];
      if (!by) return;
      const other = fragments.find((f) => f.slug === by)?.entry;
      // An id counts the changed looks only.
      const way = other?.changes?.filter((c) => c.look === "changed")[
        Number(n) - 1
      ]?.keep;
      if (!way?.css && !way?.root && !way?.prop)
        problems.push(
          `${slug}.md: change ${i + 1}: keep.settledBy names ${by}.${n}, which no recipe keeps`,
        );
    });
  return { fragments, problems };
}

/**
 * The version a note belongs to: the lowest `vX.Y.Z` among the tags that
 * contain its add commit, without the `v`; the fallback when there is none.
 * @param {string[]} tags
 * @param {string} fallback
 */
export function versionOf(tags, fallback) {
  /** @type {[number, number, number] | null} */
  let best = null;
  for (const tag of tags) {
    if (!tag.startsWith("v")) continue;
    const v = parseVersion(tag);
    if (v && (!best || compareVersions(v, best) < 0)) best = v;
  }
  return best ? best.join(".") : fallback;
}

/**
 * The notes as Markdown: one `## <version>` per version, ascending, with
 * versions that are not numbers (Unreleased) last; under it each note as
 * `### <title>` and its body, in the order their files were added, then by
 * slug. "" without notes.
 * @param {PlacedFragment[]} fragments
 */
export function assemble(fragments) {
  /** @type {Map<string, PlacedFragment[]>} */
  const byVersion = new Map();
  for (const f of fragments)
    byVersion.set(f.version, [...(byVersion.get(f.version) ?? []), f]);
  const versions = [...byVersion.keys()].sort((a, b) => {
    const va = parseVersion(a);
    const vb = parseVersion(b);
    if (va && vb) return compareVersions(va, vb);
    if (va) return -1;
    if (vb) return 1;
    return a.localeCompare(b);
  });
  /** @type {string[]} */
  const out = [];
  for (const version of versions) {
    out.push(`## ${version}`, "");
    const notes = [...(byVersion.get(version) ?? [])].sort(
      (a, b) => a.order - b.order || a.slug.localeCompare(b.slug),
    );
    for (const f of notes) out.push(`### ${f.title}`, "", f.body, "");
  }
  return out.join("\n").trim();
}

/** @param {string} text @param {string} marker */
function markerAt(text, marker) {
  const first = text.indexOf(marker);
  if (first < 0) throw new Error(`no ${marker} in the text`);
  if (text.indexOf(marker, first + 1) >= 0)
    throw new Error(`${marker} appears more than once`);
  return first;
}

/**
 * The text with everything between the markers replaced (markers kept).
 * Throws when a marker is missing, doubled or out of order.
 * @param {string} text
 * @param {string} inner the assembled notes, "" for an empty region
 */
export function fillRegion(text, inner) {
  const start = markerAt(text, START);
  const end = markerAt(text, END);
  if (end < start) throw new Error(`${END} comes before ${START}`);
  const content = inner.trim() ? `\n\n${inner.trim()}\n\n` : "\n";
  return text.slice(0, start + START.length) + content + text.slice(end);
}

/** Whether the region between the markers holds nothing but white space. */
export function regionIsEmpty(/** @type {string} */ text) {
  const start = markerAt(text, START);
  const end = markerAt(text, END);
  return end > start && !text.slice(start + START.length, end).trim();
}

/**
 * When each note was added and which version it belongs to, from git. A note
 * not committed yet, or in no release tag, gets the release build's version
 * (`AURORA_RELEASE_VERSION`) or Unreleased. A shallow clone cannot tell: the
 * release build then fails, any other run labels every note Unreleased.
 * @param {{ repo?: string, dir?: string, env?: Record<string, string | undefined> }} [opts]
 *   dir: the fragment directory relative to repo
 * @returns {{ placed: Map<string, { version: string, order: number }>, fallback: string, note: string | null }}
 */
export function gitVersions({
  repo = REPO,
  dir = NOTES_DIR,
  env = process.env,
} = {}) {
  const git = (/** @type {string[]} */ ...args) =>
    execFileSync("git", args, { cwd: repo, encoding: "utf8" });
  const release = env[RELEASE_ENV] || "";
  const fallback = release || UNRELEASED;
  /** @type {Map<string, { version: string, order: number }>} */
  const placed = new Map();
  if (git("rev-parse", "--is-shallow-repository").trim() === "true") {
    if (release)
      throw new Error(
        `a shallow clone cannot tell which release added each upgrade note; the release build checks out the full history`,
      );
    return {
      placed,
      fallback,
      note: "a shallow clone: every upgrade note is labelled Unreleased",
    };
  }
  // Newest first; a file added twice keeps its newest add. Without rename
  // detection a renamed note, or a new one that resembles a deleted one,
  // counts as added too: git would call it a rename and the filter drop it.
  const log = git(
    "log",
    "--no-renames",
    "--diff-filter=A",
    "--format=%x00%H",
    "--name-only",
    "--",
    `${dir}/`,
  );
  const commits = log
    .split("\0")
    .filter((c) => c.trim())
    .map((c) => {
      const [sha = "", ...files] = c.split("\n").filter(Boolean);
      return { sha, files };
    });
  /** @type {Map<string, string>} */
  const tagged = new Map();
  commits.forEach(({ sha, files }, i) => {
    for (const file of files) {
      const name = basename(file);
      if (name === "README.md" || !name.endsWith(".md")) continue;
      const slug = name.slice(0, -".md".length);
      if (placed.has(slug)) continue;
      if (!tagged.has(sha))
        tagged.set(
          sha,
          versionOf(
            git("tag", "--contains", sha, "--list", "v*")
              .split("\n")
              .filter(Boolean),
            fallback,
          ),
        );
      placed.set(slug, {
        version: /** @type {string} */ (tagged.get(sha)),
        order: commits.length - i,
      });
    }
  });
  return { placed, fallback, note: null };
}

/**
 * The assembled notes of the repository's fragment directory. Throws on a
 * malformed fragment. `entries` is the content of `upgrade/entries.json`:
 * every note with its version and its machine-readable part. A silent note is
 * only there, not in the text.
 * @param {{ repo?: string, dir?: string, env?: Record<string, string | undefined> }} [opts]
 * @returns {{ text: string, entries: string, fragments: number, versions: number, note: string | null }}
 */
export function upgradeNotesText({
  repo = REPO,
  dir = NOTES_DIR,
  env = process.env,
} = {}) {
  const { fragments, problems } = readFragments(join(repo, dir));
  if (problems.length)
    throw new Error(`upgrade notes:\n${problems.join("\n")}`);
  const { placed, fallback, note } = gitVersions({ repo, dir, env });
  const all = fragments.map((f) => ({
    ...f,
    version: WRITTEN_LATER[f.slug] ?? placed.get(f.slug)?.version ?? fallback,
    order: placed.get(f.slug)?.order ?? Number.MAX_SAFE_INTEGER,
  }));
  return {
    text: assemble(all.filter((f) => !isSilent(f.entry))),
    entries:
      JSON.stringify(
        {
          entries: all.map(({ slug, title, version, body, entry }) => ({
            slug,
            title,
            version,
            body,
            ...entry,
          })),
        },
        null,
        2,
      ) + "\n",
    fragments: all.length,
    versions: new Set(all.map((f) => f.version)).size,
    note,
  };
}
