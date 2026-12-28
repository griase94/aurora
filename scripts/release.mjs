#!/usr/bin/env node
/**
 * Aurora's release logic. The release workflow (.github/workflows/release.yml)
 * calls it once a day, or by hand; everything that decides something is a pure
 * function below and unit-tested (scripts/release.test.ts) without network.
 *
 *   release.mjs next  --level <major|minor|patch> [--allow-1.0]
 *       the version after the latest v* tag
 *   release.mjs prs   --head <sha> --repo <owner/repo> --out prs.json
 *       the merged pull requests since the latest tag (GitHub API through gh)
 *   release.mjs plan  --head <sha> --prs prs.json [--allow-1.0] [--level <l>] [--dry-run | --assume-packages-unchanged]
 *       release=true|false, version, tag, prerelease, reason as key=value lines;
 *       --level overrides the labels (a release run by hand), --dry-run plans
 *       as if packages/ had changed (the pull request check of this workflow),
 *       --assume-packages-unchanged as if nothing under packages/ had (the
 *       pull request check of the path that plans no release).
 *       Exits 1 when packages/ changed but no merged pull request asks for a
 *       release: that change would otherwise sit unreleased without a sign.
 *   release.mjs apply --version <x.y.z> --repository <owner/repo>
 *       sets version, private:false and repository in every package (runner only)
 *   release.mjs notes --version <x.y.z> --prs prs.json --repository <owner/repo> --out notes.md [--head <sha>]
 *       the upgrade notes (packages/svelte/upgrade-notes/) added since the
 *       latest tag go under `## Upgrade notes`
 *   release.mjs sums  --dir <dir>
 *       writes <dir>/SHA256SUMS for the tarballs in <dir>
 *
 * Version policy: lockstep (every package under packages/ gets the same
 * version). While the major version is 0, `minor` is the breaking level and
 * `major` is refused unless --allow-1.0 is given. Re-running for a commit that
 * already carries a v* tag is a no-op that exits 0. Only `vX.Y.Z` tags without
 * leading zeros count.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  REPO,
  listPackages,
  parseName,
  tarballName,
  topLevel,
} from "./lib/packages.mjs";
import { isSilent } from "./upgrade-entries.mjs";
import { NOTES_DIR, parseFragment, WRITTEN_LATER } from "./upgrade-notes.mjs";

/** @typedef {"major" | "minor" | "patch"} Level */
/** @typedef {{ number: number, title: string, body: string, labels: string[], url?: string, newLook?: boolean, newParts?: string[] }} PullRequest */
/** @typedef {{ name: string, sha: string }} Tag */

const LEVELS = /** @type {const} */ (["major", "minor", "patch"]);
const VERSION = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** @returns {[number, number, number] | null} */
export function parseVersion(/** @type {string} */ v) {
  const m = VERSION.exec(v);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** The highest `vX.Y.Z` tag name (pre-release and other tags are ignored). */
export function latestTag(/** @type {string[]} */ names) {
  let best = /** @type {string | null} */ (null);
  let bestV = /** @type {[number, number, number] | null} */ (null);
  for (const name of names) {
    if (!name.startsWith("v")) continue;
    const v = parseVersion(name);
    if (!v) continue;
    if (!bestV || compareVersions(v, bestV) > 0) {
      best = name;
      bestV = v;
    }
  }
  return best;
}

/**
 * Orders two parsed versions: negative, zero or positive.
 * @param {[number, number, number]} a @param {[number, number, number]} b
 */
export function compareVersions(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/**
 * @param {string | null} current the latest version (`v` prefix optional), null before the first release
 * @param {string} level
 * @param {{ allow1?: boolean }} [opts]
 */
export function nextVersion(current, level, opts = {}) {
  if (!LEVELS.includes(/** @type {Level} */ (level)))
    throw new Error(`unknown level "${level}": use major, minor or patch`);
  /** @type {[number, number, number] | null} */
  const v = current ? parseVersion(current) : [0, 0, 0];
  if (!v) throw new Error(`not a version: ${current}`);
  const [major, minor, patch] = v;
  if (major === 0) {
    if (level === "major") {
      if (!opts.allow1)
        throw new Error(
          "while Aurora is 0.x, minor is the breaking level; major (1.0.0) needs --allow-1.0",
        );
      return "1.0.0";
    }
    return level === "minor" ? `0.${minor + 1}.0` : `0.${minor}.${patch + 1}`;
  }
  if (level === "major") return `${major + 1}.0.0`;
  if (level === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/** The release labels a pull request carries (`aurora:major` → `major`, …, `skip`). */
export function releaseLabels(/** @type {string[]} */ labels) {
  return labels
    .filter((l) => l.startsWith("aurora:"))
    .map((l) => l.slice("aurora:".length));
}

/**
 * The highest release level among the pull requests; `skip` when none asks
 * for a release.
 * @param {PullRequest[]} prs
 * @returns {Level | "skip"}
 */
export function highestLevel(prs) {
  for (const level of LEVELS)
    if (prs.some((pr) => releaseLabels(pr.labels).includes(level)))
      return level;
  return "skip";
}

/**
 * Whether to release, and as which version. Throws when packages/ changed but
 * nothing asks for a release (no merged pull request found, or none with a
 * release label): the workflow fails loudly instead of skipping. A head that
 * does not descend from the latest release (an older commit, a stale re-run)
 * releases nothing, whatever the level: a newer version must not be built
 * from older code.
 * @param {{ tags: Tag[], head: string, prs: PullRequest[], packagesChanged: boolean, headAfterLast?: boolean, allow1?: boolean, level?: string }} input
 *   headAfterLast: the latest release tag is an ancestor of head (true when
 *   there is no release yet);
 *   level: overrides the labels (a release run by hand)
 * @returns {{ release: false, reason: string } | { release: true, version: string, tag: string, level: Level, prerelease: boolean }}
 */
export function plan({
  tags,
  head,
  prs,
  packagesChanged,
  headAfterLast = true,
  allow1 = false,
  level: forced,
}) {
  const atHead = tags.find((t) => t.sha === head && parseVersion(t.name));
  if (atHead)
    return {
      release: false,
      reason: `${head} is already released as ${atHead.name}`,
    };
  const last = latestTag(tags.map((t) => t.name));
  if (last && !headAfterLast)
    return {
      release: false,
      reason: `head ${head} is not after ${last}`,
    };
  if (!packagesChanged)
    return {
      release: false,
      reason: `nothing under packages/ changed since ${last}`,
    };
  if (forced && !LEVELS.includes(/** @type {Level} */ (forced)))
    throw new Error(`unknown level "${forced}": use major, minor or patch`);
  const level = /** @type {Level | "skip"} */ (forced || highestLevel(prs));
  if (level === "skip") {
    const since = `packages/ changed since ${last ?? "the start"}`;
    const fix =
      "Add the release label to the pull request that changed packages/ and re-run this workflow, or run it by hand with a level.";
    throw new Error(
      prs.length
        ? `${since}, but no merged pull request since then carries aurora:patch, aurora:minor or aurora:major (${prs.map((p) => `#${p.number}`).join(", ")}). ${fix}`
        : `${since}, but no merged pull request was found for those commits. ${fix}`,
    );
  }
  const version = nextVersion(last, level, { allow1 });
  return {
    release: true,
    version,
    tag: `v${version}`,
    level,
    prerelease: version.startsWith("0.0."),
  };
}

/**
 * The text of a `## <heading>` section of a Markdown body, HTML comments
 * (template hints) removed; "" when the section is missing or empty. A `#`
 * line inside a code fence does not end the section, and a fence still open
 * at the end is closed.
 */
export function section(
  /** @type {string} */ body,
  /** @type {string} */ heading,
) {
  const lines = (body ?? "").replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/);
  const start = lines.findIndex((l) =>
    new RegExp(`^##\\s+${heading}\\s*$`, "i").test(l.trim()),
  );
  if (start < 0) return "";
  const rest = lines.slice(start + 1);
  /** @type {string | null} */
  let fence = null;
  let end = rest.length;
  for (let i = 0; i < rest.length; i++) {
    const line = /** @type {string} */ (rest[i]);
    if (fence) {
      const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
      if (close && close[0] === fence[0] && close.length >= fence.length)
        fence = null;
      continue;
    }
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (open) fence = open;
    else if (/^#{1,2}\s/.test(line)) {
      end = i;
      break;
    }
  }
  const text = rest.slice(0, end).join("\n").trim();
  return fence ? `${text}\n${fence}` : text;
}

/** The "Visible in apps: fix | improvement | none" answer, or null. */
export function visibleInApps(/** @type {string} */ body) {
  const m =
    /^[\s>*_-]*Visible in apps[ \t*_]*:?[ \t*_`]*(fix|improvement|none)\b/im.exec(
      (body ?? "").replace(/<!--[\s\S]*?-->/g, ""),
    );
  return m ? /** @type {string} */ (m[1]).toLowerCase() : null;
}

/** The "Codemods: <answer>" text (template comment stripped), or null when absent or empty. */
export function codemodsLine(/** @type {string} */ body) {
  const m = /^[\s>*_-]*Codemods[ \t*_]*:?[ \t*_]*([^\n]*)$/im.exec(
    (body ?? "").replace(/<!--[\s\S]*?-->/g, ""),
  );
  const answer = m ? /** @type {string} */ (m[1]).trim() : "";
  return answer || null;
}

/**
 * GitHub refuses a release text over 125,000 characters, and a busy day comes
 * near it. Notes past this limit are shortened (see `releaseNotes`).
 */
export const NOTES_LIMIT = 120_000;

/** What `releaseNotes` prints, step by step less, until the text fits. */
const SHORTER = /** @type {const} */ ([
  { notes: "full", changelogs: "full" },
  { notes: "links", changelogs: "full" },
  { notes: "links", changelogs: "first paragraph" },
  { notes: "links", changelogs: "link" },
]);

/**
 * A Changelog cut short: its first paragraph where that is plain text (a cut
 * code block would swallow the rest of the page), every line about a break,
 * which is what an upgrade must not miss, and where the rest is.
 * @param {string} changelog
 * @param {number} number the pull request's
 * @param {boolean} opening whether the first paragraph is printed
 */
function shortened(changelog, number, opening) {
  const first = changelog.split(/\n\s*\n/)[0] ?? "";
  const plain = opening && !/```|~~~|^\s*#/.test(first) ? first : "";
  const breaks = changelog
    .split("\n")
    .filter((l) => /\bbreak(s|ing)?\b/i.test(l) && !plain.includes(l));
  const short = [plain, ...breaks, `The rest is in #${number}.`]
    .filter(Boolean)
    .join("\n\n");
  return short.length < changelog.length ? short : changelog;
}

/**
 * What the pull request's text answers for "Visible in apps". Without an
 * answer, an upgrade note of its own that names a changed look gives it.
 * @param {PullRequest} pr
 */
const visibleAnswer = (pr) =>
  visibleInApps(pr.body) ?? (pr.newLook ? "improvement" : null);

/**
 * A day's changes at a glance, above the full entries: what is new, what was
 * wrong and is fixed, what differs on purpose, and what no app sees. A pull
 * request that brings a new part stands under New only, whatever its text
 * answers: an app sees a new part once it uses it. Nothing for a release of
 * one pull request.
 * @param {PullRequest[]} prs
 * @returns {string[]}
 */
export function atAGlance(prs) {
  if (prs.length < 2) return [];
  const answering = (/** @type {string | null} */ answer) =>
    prs.filter((pr) => !pr.newParts?.length && visibleAnswer(pr) === answer);
  const out = ["## At a glance", ""];
  const fresh = prs.filter((pr) => pr.newParts?.length);
  if (fresh.length)
    out.push(
      "**New**",
      "",
      ...fresh.map((pr) => {
        const parts = pr.newParts?.map((p) => `\`${p}\``).join(", ");
        const answer = visibleAnswer(pr);
        const also =
          answer === "none"
            ? ""
            : answer
              ? "; changes something that was there, too"
              : "; does not say what else changes, read its entry";
        return `- ${pr.title.trim()} (#${pr.number}): ${parts}${also}`;
      }),
      "",
    );
  for (const [title, answer] of /** @type {const} */ ([
    ["It was wrong and is fixed", "fix"],
    ["It looks or behaves differently on purpose", "improvement"],
  ])) {
    const group = answering(answer);
    if (group.length)
      out.push(
        `**${title}**`,
        "",
        ...group.map((pr) => `- ${pr.title.trim()} (#${pr.number})`),
        "",
      );
  }
  const numbers = (/** @type {PullRequest[]} */ group) =>
    group.map((pr) => `#${pr.number}`).join(", ");
  const unseen = answering("none");
  if (unseen.length)
    out.push(`**Nothing to see in an app:** ${numbers(unseen)}`, "");
  const unsaid = answering(null);
  if (unsaid.length)
    out.push(`**Does not say, read its entry:** ${numbers(unsaid)}`, "");
  return out;
}

/**
 * The GitHub release notes. Too long for GitHub, they first give the upgrade
 * notes as links, then each Changelog's first paragraph, then its link; the
 * lines an upgrade acts on stay. Throws when even that is too long: the build
 * fails then, before anything is signed.
 * @param {Notes} input
 */
export function releaseNotes(input) {
  for (const print of SHORTER) {
    const text = writeNotes(input, print);
    if (text.length <= NOTES_LIMIT) return text;
  }
  throw new Error(
    `the notes of ${input.prs.length} pull requests are over ${NOTES_LIMIT} characters even as links; release a part of them first (gh workflow run release.yml)`,
  );
}

/**
 * @typedef {{ version: string, prs: PullRequest[], repository: string, packages: string[], top?: string[], upgradeNotes?: { slug?: string, title: string, body: string }[] }} Notes
 *   packages: the package names (`@<scope>/aurora-<name>`);
 *   top: the ones no other package depends on, what a first pin adds
 *   (default: all of them);
 *   upgradeNotes: the upgrade-note fragments added in this release
 */

/**
 * @param {Notes} input
 * @param {(typeof SHORTER)[number]} print how much of the texts
 */
function writeNotes(
  { version, prs, repository, packages, top, upgradeNotes = [] },
  print,
) {
  const atTag = `https://github.com/${repository}/blob/v${version}`;
  /** @type {string[]} */
  const out = [];
  if (version.startsWith("0.0."))
    out.push(
      "> **Pipeline proof.** `0.0.x` releases exercise Aurora's CI and release workflow. They ship no kit code; do not depend on them.",
      "",
    );
  const shown = prs.filter((pr) => highestLevel([pr]) !== "skip");
  out.push(...atAGlance(shown), "## Changes", "");
  if (!shown.length) out.push("No pull request with a release label.", "");
  for (const pr of shown) {
    out.push(`### ${pr.title.trim()} (#${pr.number})`, "");
    // The "Visible in apps" line sits in the template's Changelog section;
    // both are printed once, below.
    const changelog = section(pr.body, "Changelog")
      .split("\n")
      .filter((l) => !/^[\s>*_-]*(Visible in apps|Codemods)\b/i.test(l))
      .join("\n")
      .trim();
    const said =
      print.changelogs === "full"
        ? changelog
        : shortened(
            changelog,
            pr.number,
            print.changelogs === "first paragraph",
          );
    out.push(said || "No changelog entry.", "");
    out.push(`Visible in apps: ${visibleAnswer(pr) ?? "not stated"}`, "");
    out.push(`Codemods: ${codemodsLine(pr.body) ?? "not stated"}`, "");
  }
  if (upgradeNotes.length) {
    out.push("## Upgrade notes", "");
    if (print.notes === "full")
      for (const n of upgradeNotes)
        out.push(`### ${n.title}`, "", n.body.trim(), "");
    else
      out.push(
        ...upgradeNotes.map((n) =>
          n.slug
            ? `- [${n.title}](${atTag}/${NOTES_DIR}/${n.slug}.md)`
            : `- ${n.title}`,
        ),
        "",
      );
  }
  const base = `https://github.com/${repository}/releases/download/v${version}`;
  const deps = /** @type {Record<string, string>} */ ({});
  const overrides = /** @type {Record<string, string>} */ ({});
  for (const name of packages) {
    const parsed = parseName(name);
    if (!parsed) continue;
    const url = `${base}/${tarballName(name, version)}`;
    deps[`@aurora/${parsed.name}`] = url;
    overrides[name] = url;
  }
  const [owner] = repository.split("/");
  const add = (top ?? packages)
    .map((n) => parseName(n)?.name)
    .filter(Boolean)
    .join(",");
  const workflow = `${repository}/.github/workflows/release.yml`;
  out.push(
    "## Install",
    "",
    `With [\`aurora-pin\`](${atTag}/scripts/consumer/aurora-pin.mjs) copied into your app as \`scripts/aurora-pin.mjs\` (pnpm 10.x only, see the contract below). The first pin names the owner and the packages to add; a later bump needs only the version:`,
    "",
    "```sh",
    `node scripts/aurora-pin.mjs ${version} --owner ${owner}${add ? ` --add ${add}` : ""}`,
    `node scripts/aurora-pin.mjs ${version}`,
    "```",
    "",
    "It checks every tarball against `SHA256SUMS`, records the checksums and writes these entries (list only the packages you import; the overrides cover them all):",
    "",
    "```json",
    JSON.stringify({ dependencies: deps, pnpm: { overrides } }, null, 2),
    "```",
    "",
    "Each tarball carries a build provenance attestation. Check that it was built by this repository's release workflow on main:",
    "",
    "```sh",
    `gh attestation verify <file> --repo ${repository} --signer-workflow ${workflow} --source-ref refs/heads/main`,
    "```",
    "",
    `The whole contract: [docs/CONSUMING.md](${atTag}/docs/CONSUMING.md).`,
  );
  return out.join("\n") + "\n";
}

/**
 * `SHA256SUMS` in the format `sha256sum -c` reads, sorted by file name.
 * @param {{ name: string, data: Buffer | string }[]} files
 */
export function sha256sums(files) {
  return (
    [...files]
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map(
        (f) =>
          `${createHash("sha256").update(f.data).digest("hex")}  ${f.name}`,
      )
      .join("\n") + "\n"
  );
}

/**
 * A package manifest as it is released: the version, public, and the
 * repository it was built from (npm provenance checks it).
 * @param {Record<string, any>} manifest
 * @param {{ version: string, repository: string, directory: string }} opts
 * @returns {Record<string, any>}
 */
export function releasedManifest(manifest, { version, repository, directory }) {
  if (!parseVersion(version)) throw new Error(`not a version: ${version}`);
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository))
    throw new Error(`not an owner/repo: ${repository}`);
  const { private: _private, ...rest } = manifest;
  return {
    ...rest,
    version,
    repository: {
      type: "git",
      url: `git+https://github.com/${repository}.git`,
      directory,
    },
  };
}

// ---------------------------------------------------------------- CLI

/** @param {string[]} args @param {string} name */
function flag(args, name) {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  if (v === undefined || v.startsWith("--"))
    throw new Error(`${name} needs a value`);
  return v;
}

/** @param {string[]} args @param {string} name */
function required(args, name) {
  const v = flag(args, name);
  if (v === undefined) throw new Error(`missing ${name}`);
  return v;
}

/** @param {string[]} args */
function git(...args) {
  return execFileSync("git", args, { cwd: REPO, encoding: "utf8" }).trim();
}

/** Every v* tag with the commit it points at (annotated tags dereferenced). */
function readTags() {
  const out = git(
    "tag",
    "--list",
    "v*",
    "--format=%(refname:short) %(objectname) %(*objectname)",
  );
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name = "", sha = "", deref = ""] = line.split(" ");
      return { name, sha: deref || sha };
    });
}

/** @param {string | null} last @param {string} head */
function packagesChangedSince(last, head) {
  if (!last) return true;
  try {
    git("diff", "--quiet", last, head, "--", "packages/");
    return false;
  } catch {
    return true;
  }
}

/** Whether the tag `last` is an ancestor of `head` (true without a tag). */
function isAfter(
  /** @type {string | null} */ last,
  /** @type {string} */ head,
) {
  if (!last) return true;
  try {
    git("merge-base", "--is-ancestor", last, head);
    return true;
  } catch {
    return false;
  }
}

/** @param {string} file @returns {PullRequest[]} */
function readPrs(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Blocks for a few seconds (the GitHub API catches up after a merge). */
function pause(/** @type {number} */ ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * The merged pull requests of one commit.
 * @param {string} repo @param {string} sha
 * @returns {any[]}
 */
function mergedPulls(repo, sha) {
  const json = execFileSync(
    "gh",
    [
      "api",
      `repos/${repo}/commits/${sha}/pulls`,
      "--jq",
      "[.[] | select(.merged_at != null)]",
    ],
    { encoding: "utf8" },
  );
  return JSON.parse(json || "[]");
}

/** Whether an upgrade note names a changed look. */
export const namesNewLook = (
  /** @type {string} */ text,
  /** @type {string} */ file,
) =>
  !!parseFragment(text, file).fragment?.entry?.changes?.some(
    (c) => c.look === "changed",
  );

/** Whether a commit on main adds an upgrade note that names a changed look. */
function bringsNewLook(/** @type {string} */ sha) {
  return git(
    "diff-tree",
    "-r",
    "--no-commit-id",
    "--name-only",
    "--diff-filter=A",
    sha,
    "--",
    `${NOTES_DIR}/`,
  )
    .split("\n")
    .filter((f) => f.endsWith(".md") && !f.endsWith("/README.md"))
    .some((f) => namesNewLook(git("show", `${sha}:${f}`) + "\n", f));
}

/** The names a package.json offers for import, without stylesheets and the like. */
const entryNames = (/** @type {string} */ manifest) =>
  Object.keys(JSON.parse(manifest).exports ?? {}).filter(
    (k) => k.startsWith("./") && !/\.(css|json)$/.test(k),
  );

/**
 * What a change adds for an app to use: the entries its package.json did not
 * offer before, and the screen templates that were not there.
 * @param {{ manifest: string, templates: string[] }} before
 * @param {{ manifest: string, templates: string[] }} after
 * @returns {string[]}
 */
export function partsAdded(before, after) {
  const entries = entryNames(before.manifest);
  return [
    ...entryNames(after.manifest)
      .filter((k) => !entries.includes(k))
      .map((k) => k.slice(2)),
    ...after.templates
      .filter((t) => !before.templates.includes(t))
      .map((t) => `templates/${t}`),
  ];
}

/** What a commit on main adds for an app to use (`partsAdded`). */
function bringsNewParts(/** @type {string} */ sha) {
  const at = (/** @type {string} */ rev) => ({
    manifest: git("show", `${rev}:packages/svelte/package.json`),
    // Folders only: the files beside them are the templates' own tooling.
    templates: git(
      "ls-tree",
      "-d",
      "--name-only",
      `${rev}:packages/svelte/templates`,
    )
      .split("\n")
      .filter(Boolean),
  });
  try {
    return partsAdded(at(`${sha}^`), at(sha));
  } catch (e) {
    // The first commit, or a folder that moved: the release goes on, and says
    // that a new part may stand in another group.
    console.error(
      `::warning title=release::no look for new parts in ${sha.slice(0, 9)}: ${/** @type {Error} */ (e).message.split("\n")[0]}`,
    );
    return [];
  }
}

/**
 * The commits a release looks up pull requests for: every one since the latest
 * tag. Before the first release there is no range, only a history to cut off.
 * @param {string | null} last the latest tag
 * @param {string} head
 */
export const commitsOfRelease = (last, head) => [
  "rev-list",
  "--first-parent",
  ...(last ? [`${last}..${head}`] : ["--max-count=50", head]),
];

/** @param {string[]} args */
function cmdPrs(args) {
  const head = required(args, "--head");
  const repo = required(args, "--repo");
  const out = required(args, "--out");
  const last = latestTag(readTags().map((t) => t.name));
  const commits = git(...commitsOfRelease(last, head))
    .split("\n")
    .filter(Boolean);
  /** @type {Map<number, PullRequest>} */
  const prs = new Map();
  // Right after a merge the API can map a new commit to no pull request for a
  // short while. A batch has several new commits, so any of them may retry;
  // the waits are shared, since they all catch up at the same time.
  const waits = [5, 10, 20, 40];
  for (const sha of commits) {
    let pulls = mergedPulls(repo, sha);
    while (!pulls.length && waits.length) {
      const wait = waits.shift() ?? 0;
      console.log(
        `release: no merged pull request for ${sha} yet, retry in ${wait} s`,
      );
      pause(wait * 1000);
      pulls = mergedPulls(repo, sha);
    }
    if (!pulls.length)
      console.log(
        `::warning title=release::no merged pull request for ${sha}: its label and notes are not in this release`,
      );
    for (const pr of pulls)
      prs.set(pr.number, {
        number: pr.number,
        title: String(pr.title ?? ""),
        body: String(pr.body ?? ""),
        labels: (pr.labels ?? []).map(
          (/** @type {{ name: string }} */ l) => l.name,
        ),
        url: pr.html_url,
        newLook: bringsNewLook(sha),
        newParts: bringsNewParts(sha),
      });
  }
  writeFileSync(out, JSON.stringify([...prs.values()], null, 2) + "\n");
  console.log(
    `release: ${prs.size} merged pull request(s) in ${commits.length} commit(s) since ${last ?? "the start"}`,
  );
}

/** @param {string[]} args */
function cmdPlan(args) {
  const head = required(args, "--head");
  const tags = readTags();
  const last = latestTag(tags.map((t) => t.name));
  const result = plan({
    tags,
    head,
    prs: readPrs(required(args, "--prs")),
    packagesChanged: args.includes("--assume-packages-unchanged")
      ? false
      : args.includes("--dry-run") || packagesChangedSince(last, head),
    // A dry run plans as if head were after the latest release: one published
    // while a pull request's run waited must not fail that run.
    headAfterLast: args.includes("--dry-run") || isAfter(last, head),
    allow1: args.includes("--allow-1.0"),
    level: flag(args, "--level") || undefined,
  });
  const lines = result.release
    ? [
        "release=true",
        `version=${result.version}`,
        `tag=${result.tag}`,
        `level=${result.level}`,
        `prerelease=${result.prerelease}`,
      ]
    : ["release=false", `reason=${result.reason.replace(/\n/g, " ")}`];
  console.log(lines.join("\n"));
}

/** @param {string[]} args */
function cmdApply(args) {
  const version = required(args, "--version");
  const repository = required(args, "--repository");
  for (const pkg of listPackages()) {
    const next = releasedManifest(pkg.manifest, {
      version,
      repository,
      directory: pkg.dir,
    });
    writeFileSync(pkg.path, JSON.stringify(next, null, 2) + "\n");
    console.log(`release: ${next["name"]} → ${version}`);
  }
}

/**
 * The upgrade-note fragments added between the latest tag and head, read at
 * head (every fragment at head before the first release).
 * @param {string} head
 */
function addedUpgradeNotes(head) {
  const last = latestTag(readTags().map((t) => t.name));
  const files = last
    ? git(
        "diff",
        "--name-only",
        "--no-renames",
        "--diff-filter=A",
        last,
        head,
        "--",
        `${NOTES_DIR}/`,
      )
    : git("ls-tree", "--name-only", `${head}:${NOTES_DIR}`)
        .split("\n")
        .map((f) => `${NOTES_DIR}/${f}`)
        .join("\n");
  /** @type {{ slug: string, title: string, body: string }[]} */
  const notes = [];
  for (const file of files.split("\n").filter(Boolean).sort()) {
    if (file.endsWith("/README.md") || !file.endsWith(".md")) continue;
    const r = parseFragment(git("show", `${head}:${file}`) + "\n", file);
    if (!r.fragment) throw new Error(r.problems.join("\n"));
    // A note written after its release is no news of this one.
    if (!isSilent(r.fragment.entry) && !(r.fragment.slug in WRITTEN_LATER))
      notes.push(r.fragment);
  }
  return notes;
}

/** @param {string[]} args */
function cmdNotes(args) {
  const notes = releaseNotes({
    version: required(args, "--version"),
    prs: readPrs(required(args, "--prs")),
    repository: required(args, "--repository"),
    packages: listPackages().map((p) => String(p.manifest["name"])),
    top: topLevel(
      listPackages().map((p) => /** @type {{ name: string }} */ (p.manifest)),
    ).map((m) => m.name),
    upgradeNotes: addedUpgradeNotes(flag(args, "--head") ?? "HEAD"),
  });
  writeFileSync(required(args, "--out"), notes);
}

/** @param {string[]} args */
function cmdSums(args) {
  const dir = resolve(required(args, "--dir"));
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".tgz"))
    .map((name) => ({ name, data: readFileSync(join(dir, name)) }));
  if (!files.length) throw new Error(`no tarballs in ${dir}`);
  writeFileSync(join(dir, "SHA256SUMS"), sha256sums(files));
  console.log(`release: SHA256SUMS for ${files.length} tarball(s)`);
}

/** @param {string[]} args */
function cmdNext(args) {
  const last = latestTag(readTags().map((t) => t.name));
  console.log(
    nextVersion(last, required(args, "--level"), {
      allow1: args.includes("--allow-1.0"),
    }),
  );
}

function main() {
  const [cmd, ...args] = process.argv.slice(2);
  /** @type {Record<string, (args: string[]) => void>} */
  const commands = {
    next: cmdNext,
    prs: cmdPrs,
    plan: cmdPlan,
    apply: cmdApply,
    notes: cmdNotes,
    sums: cmdSums,
  };
  const fn = cmd ? commands[cmd] : undefined;
  if (!fn) {
    console.error(
      `usage: release.mjs <${Object.keys(commands).join("|")}> [options]`,
    );
    process.exit(2);
  }
  try {
    fn(args);
  } catch (e) {
    const message = /** @type {Error} */ (e).message;
    console.error(
      process.env["GITHUB_ACTIONS"] === "true"
        ? `::error title=release::${message.replace(/%/g, "%25").replace(/\r?\n/g, "%0A")}`
        : `release: ${message}`,
    );
    process.exit(1);
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
