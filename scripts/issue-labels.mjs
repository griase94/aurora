#!/usr/bin/env node
/**
 * The labels the issue standard needs, kept in step with GitHub.
 *
 *   node scripts/issue-labels.mjs --check    exit 1 when a label of
 *                .github/labels.json is missing on GitHub or differs
 *   node scripts/issue-labels.mjs --apply    create or update those labels
 *   --repo <owner>/<name>                    default: the `origin` remote
 *
 * It never deletes a label and never touches one the file does not name:
 * the repository's other labels (areas, priorities, release levels) are
 * managed by hand. An issue form that names a label GitHub does not have
 * drops it without an error, so run `--apply` after changing the file.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "yaml";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const LABELS_FILE = join(REPO, ".github", "labels.json");
export const FORMS_DIR = join(REPO, ".github", "ISSUE_TEMPLATE");

/** @typedef {{ name: string, color: string, description: string }} Label */

/** @returns {Label[]} */
export function wantedLabels(file = LABELS_FILE) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/**
 * Every issue form with the labels it sets and the headings its fields
 * become in an issue's body.
 * @returns {{ file: string, name: string, labels: string[], fields: { id: string, label: string, required: boolean }[] }[]}
 */
export function issueForms(dir = FORMS_DIR) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".yml") && f !== "config.yml")
    .sort()
    .map((file) => {
      const form = parse(readFileSync(join(dir, file), "utf8"));
      return {
        file,
        name: String(form.name ?? ""),
        labels: Array.isArray(form.labels) ? form.labels.map(String) : [],
        fields: (Array.isArray(form.body) ? form.body : [])
          .filter((b) => b && b.type !== "markdown")
          .map((b) => ({
            id: String(b.id ?? ""),
            label: String(b.attributes?.label ?? ""),
            required: b.validations?.required === true,
          })),
      };
    });
}

/**
 * What `--apply` would do: the wanted labels GitHub lacks, and the ones whose
 * colour or description differ. Names compare without case, as GitHub does.
 * @param {Label[]} wanted
 * @param {Label[]} existing
 */
export function diffLabels(wanted, existing) {
  const byName = new Map(existing.map((l) => [l.name.toLowerCase(), l]));
  const missing = [];
  const changed = [];
  for (const label of wanted) {
    const have = byName.get(label.name.toLowerCase());
    if (!have) missing.push(label);
    else if (
      have.color.toLowerCase() !== label.color.toLowerCase() ||
      (have.description ?? "") !== label.description
    )
      changed.push(label);
  }
  return { missing, changed };
}

/** `owner/name` of the `origin` remote, so a rename needs no edit here. */
function originRepo() {
  const url = execFileSync("git", ["remote", "get-url", "origin"], {
    cwd: REPO,
    encoding: "utf8",
  }).trim();
  const m = /[/:]([^/:]+\/[^/]+?)(?:\.git)?$/.exec(url);
  if (!m) throw new Error(`cannot read owner/name from the origin remote`);
  return m[1];
}

function main(argv) {
  const args = argv.slice(2);
  const apply = args.includes("--apply");
  const check = args.includes("--check");
  const repoAt = args.indexOf("--repo");
  if (apply === check || args.includes("--help") || args.includes("-h")) {
    console.log(
      "Usage: node scripts/issue-labels.mjs (--check | --apply) [--repo <owner>/<name>]",
    );
    return apply === check && !args.includes("--help") ? 2 : 0;
  }
  const repo = repoAt >= 0 ? args[repoAt + 1] : originRepo();
  const existing = JSON.parse(
    execFileSync(
      "gh",
      [
        "label",
        "list",
        "--repo",
        repo,
        "--limit",
        "500",
        "--json",
        "name,color,description",
      ],
      { encoding: "utf8" },
    ),
  );
  const wanted = wantedLabels();
  const { missing, changed } = diffLabels(wanted, existing);
  for (const l of missing) console.log(`missing  ${l.name}`);
  for (const l of changed) console.log(`differs  ${l.name}`);
  if (!missing.length && !changed.length) {
    console.log(`issue-labels: ${wanted.length} label(s) match ${repo}`);
    return 0;
  }
  if (check) return 1;
  for (const l of [...missing, ...changed])
    execFileSync(
      "gh",
      [
        "label",
        "create",
        l.name,
        "--repo",
        repo,
        "--color",
        l.color,
        "--description",
        l.description,
        "--force",
      ],
      { stdio: "inherit" },
    );
  console.log(
    `issue-labels: wrote ${missing.length + changed.length} label(s) to ${repo}`,
  );
  return 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = main(process.argv);
  } catch (error) {
    console.error(
      `issue-labels: ${error instanceof Error ? error.message : error}`,
    );
    process.exitCode = 2;
  }
}
