#!/usr/bin/env node
/**
 * What the browser jobs of a pull request run (CI job `changes`): the kit
 * specs against the built Handbook (`kit`), the Atlas build and sweep
 * (`atlas`) and the documentation site build (`site`).
 *
 * The rule works on paths, not on the module graph:
 *  - `kit` is "full" (every shard) when the change reaches anything the
 *    Handbook build or the kit specs read: a package, the docs app outside its
 *    Atlas tests, the workspace manifests and lockfile, the shared test
 *    helpers, the Chromium action, or this workflow and this script. A change
 *    to kit spec files only runs those files ("specs"), except the visual
 *    spec and its baselines: the specs mode leaves the `@visual` tests out,
 *    and only a full run's visual step runs them. Anything else: "none".
 *  - `atlas` runs on the same shared inputs, on the docs app outside the
 *    Handbook's own files (the kit specs, Storybook's config), and on the
 *    unit files only the Atlas job runs (`tests/unit/kit-showcase-*`, which
 *    skip themselves unless ATLAS_JOB=1) and the vitest config they run with.
 *  - `site` runs on the shared inputs and on the docs app outside its tests.
 *  - The label `ci:full` forces all three in full, whatever the diff, on a
 *    pull request that is ready for review.
 *  - A draft pull request runs none of the three (its author is still
 *    pushing steps; the other jobs still run), `ci:full` or not: a draft with
 *    the label ran every browser job on every push. Marking it ready for
 *    review starts a run that selects by the diff, or in full with `ci:full`.
 *  - `lane` says which of the two a run is: "draft" when the draft rule left
 *    the browser jobs out, "full" otherwise. The workflow's last job reports
 *    a draft lane as `ci-draft`, so a commit gets a green `ci-ok` only from a
 *    run that selected by the diff.
 *
 * Input through the environment, never through the shell:
 *   CHANGED_FILES  the changed paths, one per line (`git diff --name-only`)
 *   LABELS         JSON array of the pull request's label names
 *   DRAFT          "true" for a draft pull request (anything else: not a draft)
 * Output: `key=value` lines for $GITHUB_OUTPUT, printed in one piece once the
 * selection is complete; any error exits non-zero and prints none.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The label that forces the full kit, Atlas and site on a pull request. */
export const FORCE_LABEL = "ci:full";
/** Shards of a full kit run; each takes a share of the specs dealt round robin. */
export const KIT_SHARDS = 10;

/** Inputs every browser job reads. */
const SHARED = [
  /^packages\//,
  /^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|\.nvmrc)$/,
  /^scripts\/(aurora-entries\.mjs|slot\.mjs|lib\/(install-channel|tarball-name)\.mjs|codemods\/|ci-select\/|ci\/kit-select\.mjs$)/,
  /^tests\/(_helpers|unit\/helpers)\//,
  /^\.github\/actions\/playwright-chromium\//,
  /^\.github\/workflows\/ci\.yml$/,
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
 * @param {{ files: string[], labels?: string[], draft?: boolean, exists?: (path: string) => boolean }} input
 * @returns {{ lane: "draft" | "full", kit: "none" | "specs" | "full", specs: string[], shards: number[], atlas: boolean, site: boolean }}
 */
export function kitSelection({
  files,
  labels = [],
  draft = false,
  exists = existsSync,
}) {
  const lane = /** @type {const} */ ("full");
  const all = () => ({
    lane,
    kit: /** @type {const} */ ("full"),
    specs: [],
    shards: Array.from({ length: KIT_SHARDS }, (_, i) => i + 1),
    atlas: true,
    site: true,
  });
  // The draft rule comes first: `ci:full` applies once the pull request is ready.
  if (draft)
    return {
      lane: "draft",
      kit: "none",
      specs: [],
      shards: [1],
      atlas: false,
      site: false,
    };
  if (labels.includes(FORCE_LABEL)) return all();
  const paths = files.map((f) => f.trim()).filter(Boolean);
  if (paths.some((p) => SHARED.some((re) => re.test(p)))) return all();

  const docs = paths.filter((p) => DOCS.test(p));
  const atlas =
    docs.some((p) => !KIT_OWN.test(p)) || paths.some((p) => ATLAS_ONLY.test(p));
  const site = docs.some((p) => !SITE_IGNORES.test(p));
  const kitInputs = docs.filter((p) => !ATLAS_OWN.test(p));
  if (kitInputs.some((p) => !KIT_SPEC.test(p) || KIT_VISUAL.test(p)))
    return { ...all(), atlas, site };
  // A deleted spec has nothing left to run.
  const specs = kitInputs.filter((p) => exists(p)).sort();
  if (specs.length)
    return { lane, kit: "specs", specs, shards: [1], atlas, site };
  return { lane, kit: "none", specs: [], shards: [1], atlas, site };
}

/**
 * The command line: reads the environment and prints the outputs. Returns
 * the exit code; prints nothing unless the whole selection succeeded.
 * @param {{ env?: Record<string, string | undefined>, exists?: (path: string) => boolean, write?: (text: string) => void, error?: (text: string) => void }} [io]
 * @returns {number}
 */
export function main({
  env = process.env,
  exists = existsSync,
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
    const s = kitSelection({ files, labels, draft, exists });
    write(
      [
        `lane=${s.lane}`,
        `kit=${s.kit}`,
        `kit_specs=${JSON.stringify(s.specs)}`,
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
