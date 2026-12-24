#!/usr/bin/env node
/**
 * What the browser jobs of a pull request run (CI job `changes`): the kit
 * specs against the built Handbook (`kit`), the Atlas build and sweep
 * (`atlas`) and the documentation site build (`site`).
 *
 * The rule works on paths; for the kit it then asks the import graph:
 *  - `kit` is "full" (every shard) when the change reaches an input of every
 *    browser job: the workspace manifests and lockfile, the shared test
 *    helpers, the Chromium action, this workflow, this script. For any other
 *    package or docs-app file, kit-units.mjs follows the imports: "units" runs
 *    the stories, docs pages and specs the change reaches, on as many shards
 *    as they need, and "full" when it cannot narrow the change (a token, a
 *    global style, a file on every page, a moved file). A change to kit spec
 *    files only runs those files ("specs"), except the visual spec and its
 *    baselines: only a full run's visual step runs the `@visual` tests.
 *    Anything else: "none".
 *  - `atlas` runs on the same shared inputs, on the docs app outside the
 *    Handbook's own files (the kit specs, Storybook's config), and on the
 *    unit files only the Atlas job runs (`tests/unit/kit-showcase-*`, which
 *    skip themselves unless ATLAS_JOB=1) and the vitest config they run with.
 *  - `site` runs on the shared inputs and on the docs app outside its tests.
 *  - A package file starts the Atlas and the site, except in the folders no
 *    docs build reads (UNREAD_BY_DOCS). Releases do not ask this script: they
 *    build and pack everything, and every merge builds the site it deploys.
 *  - The label `ci:full` forces all three in full, whatever the diff, on a
 *    pull request that is ready for review.
 *  - A draft pull request runs none of the three (its author is still
 *    pushing steps; the other jobs still run), `ci:full` or not: a draft with
 *    the label ran every browser job on every push. Marking it ready for
 *    review starts a run that selects by the diff, or in full with `ci:full`.
 *  - `reason` says in one line why the kit runs what it runs. The job page
 *    shows it, and `ci-ok` refuses a kit run without one: a pull request is
 *    merged on a selected run only when a reader can see what it covered.
 *  - `lane` says which of the two a run is: "draft" when the draft rule left
 *    the browser jobs out, "full" otherwise. The workflow's last job reports
 *    a draft lane as `ci-draft`, so a commit gets a green `ci-ok` only from a
 *    run that selected by the diff.
 *
 * Input through the environment, never through the shell:
 *   CHANGED_FILES  the changed paths, one per line, both sides of a move
 *                  (`git diff --no-renames --name-only`)
 *   LABELS         JSON array of the pull request's label names
 *   DRAFT          "true" for a draft pull request (anything else: not a draft)
 * Output: `key=value` lines for $GITHUB_OUTPUT, printed in one piece once the
 * selection is complete; any error exits non-zero and prints none.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { kitSelector } from "./kit-units.mjs";

/** The label that forces the full kit, Atlas and site on a pull request. */
export const FORCE_LABEL = "ci:full";
/** Shards of a full kit run; each takes a share of the specs dealt round robin. */
export const KIT_SHARDS = 10;

/**
 * The share of a full kit run that no selection saves: the specs that always
 * run (rule 5 in kit-units.mjs), by the seconds of a full run in CI. The rest
 * grows with the stories selected.
 */
const FIXED_SHARE = 0.16;

/** Inputs every browser job reads in full. */
const SHARED = [
  /^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|\.nvmrc)$/,
  /^scripts\/(aurora-entries\.mjs|slot\.mjs|lib\/(install-channel|tarball-name)\.mjs|codemods\/|ci-select\/|ci\/kit-(select|units)\.mjs$)/,
  /^tests\/(_helpers|unit\/helpers)\//,
  /^\.github\/actions\/playwright-chromium\//,
  /^\.github\/workflows\/ci\.yml$/,
];
/** The packages: the Atlas and the site build them, the kit asks the graph. */
const PACKAGES = /^packages\//;
/**
 * What the package ships beside its code and no docs build reads. The same
 * list as `UNREAD_DIRS` in apps/docs/scripts/kit-tree.ts, where both builds
 * refuse a module from there; tests/unit/kit-unread-folders.test.ts holds the
 * two together and fails when a docs build starts to read one.
 */
export const UNREAD_BY_DOCS = [
  "packages/svelte/codemods",
  "packages/svelte/skills",
  "packages/svelte/upgrade-notes",
];
const DOCS = /^apps\/docs\//;
const KIT_SPEC = /^apps\/docs\/tests\/kit\/[^/]+\.spec\.ts$/;
/** The screenshot spec and its baselines: only a full run compares them. */
const KIT_VISUAL = /^apps\/docs\/tests\/kit\/visual\.spec\.ts(-snapshots\/|$)/;
/** Outside the docs app: inputs only the Atlas job runs. */
const ATLAS_ONLY = /^(tests\/unit\/kit-showcase-[^/]+|vitest\.config\.ts)$/;
/** Docs-app files only the Atlas reads. */
const ATLAS_OWN =
  /^apps\/docs\/(tests\/atlas\/|playwright\.atlas\.config\.ts$)/;
/** Docs-app files only the Handbook and its specs read. */
const KIT_OWN =
  /^apps\/docs\/(tests\/kit\/|playwright\.kit\.config\.ts$|\.storybook\/)/;
/** Docs-app files no site build reads. */
const SITE_IGNORES = /^apps\/docs\/(tests\/|playwright\.[a-z]+\.config\.ts$)/;

/**
 * Shards for a selection of stories, from their share of all stories.
 * @param {number} share
 */
export const shardsFor = (share) =>
  Math.min(
    KIT_SHARDS,
    Math.max(
      1,
      Math.ceil(KIT_SHARDS * (FIXED_SHARE + (1 - FIXED_SHARE) * share)),
    ),
  );
const upTo = (/** @type {number} */ n) =>
  Array.from({ length: n }, (_, i) => i + 1);

/**
 * @typedef {{
 *   lane: "draft" | "full", kit: "none" | "specs" | "units" | "full",
 *   specs: string[], units: string[], shards: number[],
 *   atlas: boolean, site: boolean, reason: string }} Selection
 */

/**
 * @param {{ files: string[], labels?: string[], draft?: boolean,
 *   exists?: (path: string) => boolean,
 *   select?: (changed: string[]) => import("./kit-units.mjs").KitUnits }} input
 * @returns {Selection}
 */
export function kitSelection({
  files,
  labels = [],
  draft = false,
  exists = existsSync,
  select = checkoutSelector(),
}) {
  const nothing = {
    lane: /** @type {const} */ ("full"),
    kit: /** @type {const} */ ("none"),
    specs: [],
    units: [],
    shards: [1],
    atlas: false,
    site: false,
  };
  const full = {
    ...nothing,
    kit: /** @type {const} */ ("full"),
    shards: upTo(KIT_SHARDS),
  };
  // The draft rule comes first: `ci:full` applies once the pull request is ready.
  if (draft)
    return { ...nothing, lane: "draft", reason: "a draft runs no browser job" };
  if (labels.includes(FORCE_LABEL))
    return {
      ...full,
      atlas: true,
      site: true,
      reason: `the label ${FORCE_LABEL}`,
    };
  const paths = files.map((f) => f.trim()).filter(Boolean);
  // git quotes a name with a line break or a quote in it: no rule reads that.
  if (paths.some((p) => p.startsWith('"')))
    return {
      ...full,
      atlas: true,
      site: true,
      reason: "a changed path is not readable",
    };
  const shared = paths.find((p) => SHARED.some((re) => re.test(p)));
  if (shared)
    return {
      ...full,
      atlas: true,
      site: true,
      reason: `${shared} is an input of every browser job`,
    };

  const packages = paths.filter((p) => PACKAGES.test(p));
  const docs = paths.filter((p) => DOCS.test(p));
  const built = packages.some(
    (p) => !UNREAD_BY_DOCS.some((dir) => p.startsWith(`${dir}/`)),
  );
  const atlas =
    built ||
    docs.some((p) => !KIT_OWN.test(p)) ||
    paths.some((p) => ATLAS_ONLY.test(p));
  const site = built || docs.some((p) => !SITE_IGNORES.test(p));
  const kitInputs = [...packages, ...docs.filter((p) => !ATLAS_OWN.test(p))];
  const visual = kitInputs.find((p) => KIT_VISUAL.test(p));
  if (visual)
    return {
      ...full,
      atlas,
      site,
      reason: `${visual} is compared in a full run only`,
    };
  if (kitInputs.every((p) => KIT_SPEC.test(p))) {
    // A deleted spec has nothing left to run.
    const specs = kitInputs.filter((p) => exists(p)).sort();
    return specs.length
      ? {
          ...nothing,
          kit: "specs",
          specs,
          atlas,
          site,
          reason: "only kit spec files changed",
        }
      : {
          ...nothing,
          atlas,
          site,
          reason: "no changed file is an input of the kit",
        };
  }
  const found = select(kitInputs);
  if (found.mode === "full")
    return { ...full, atlas, site, reason: found.reason };
  const units = [...found.titles, ...found.specs];
  if (!units.length)
    return {
      ...nothing,
      atlas,
      site,
      reason: "no page and no kit spec reads a changed file",
    };
  return {
    ...nothing,
    kit: "units",
    units,
    shards: upTo(shardsFor(found.share)),
    atlas,
    site,
    reason: found.reason,
  };
}

/** The graph's selector over the checkout this runs in, read when first asked. */
function checkoutSelector() {
  return (/** @type {string[]} */ changed) =>
    kitSelector({
      files: execFileSync("git", ["ls-files", "-z"], {
        encoding: "utf8",
        maxBuffer: 1 << 26,
      })
        .split("\0")
        .filter(Boolean),
      read: (f) => readFileSync(f, "utf8"),
    })(changed);
}

/**
 * What a reader of the job page sees.
 * @param {Selection} s
 */
export function summary(s) {
  const run = {
    none: "The kit does not run",
    specs: "Selected run: the changed kit specs",
    units: "Selected run",
    full: "Full run",
  }[s.kit];
  const shards =
    s.kit === "none" ? "" : ` on ${s.shards.length} of ${KIT_SHARDS} shards`;
  const list = [...s.units, ...s.specs];
  return [
    `### Kit: ${run}${shards}`,
    "",
    `Why: ${s.reason}.`,
    "",
    `Atlas: ${s.atlas ? "runs" : "not needed"}. Site: ${s.site ? "runs" : "not needed"}.`,
    ...(list.length
      ? [
          "",
          `<details><summary>${list.length} units</summary>`,
          "",
          ...list.map((u) => `- ${u}`),
          "",
          "</details>",
        ]
      : []),
    "",
  ].join("\n");
}

/**
 * The command line: reads the environment and prints the outputs. Returns
 * the exit code; prints nothing unless the whole selection succeeded.
 * @param {{ env?: Record<string, string | undefined>, exists?: (path: string) => boolean, select?: (changed: string[]) => import("./kit-units.mjs").KitUnits, write?: (text: string) => void, error?: (text: string) => void }} [io]
 * @returns {number}
 */
export function main({
  env = process.env,
  exists = existsSync,
  select,
  write = (text) => process.stdout.write(text),
  error = (text) => console.error(text),
} = {}) {
  try {
    /** @type {unknown} */
    let labels;
    try {
      labels = JSON.parse(env["LABELS"] || "[]");
    } catch {
      labels = null;
    }
    if (!Array.isArray(labels) || !labels.every((l) => typeof l === "string")) {
      error("kit-select: LABELS is not a JSON array of strings");
      return 2;
    }
    const files = (env["CHANGED_FILES"] ?? "").split("\n");
    const draft = env["DRAFT"] === "true";
    const s = kitSelection({ files, labels, draft, exists, select });
    // A path is pull request text: only plain characters reach an output line.
    const reason = s.reason.replace(/[^\w ./@+,()[\]:<>-]/g, "?");
    if (env["GITHUB_STEP_SUMMARY"])
      appendFileSync(env["GITHUB_STEP_SUMMARY"], summary({ ...s, reason }));
    write(
      [
        `lane=${s.lane}`,
        `kit=${s.kit}`,
        `kit_reason=${reason}`,
        `kit_specs=${JSON.stringify(s.specs)}`,
        `kit_units=${JSON.stringify(s.units)}`,
        `kit_shards=${JSON.stringify(s.shards)}`,
        `kit_shard_total=${s.shards.length}`,
        `atlas=${s.atlas}`,
        `site=${s.site}`,
        "",
      ].join("\n"),
    );
    return 0;
  } catch (e) {
    error(`kit-select: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  process.exitCode = main();
