#!/usr/bin/env node
/**
 * The app reaches Aurora through the workspace only: `@aurora/*` is a
 * `workspace:` alias of `@griase94/aurora-*`, never a `link:` or `file:`
 * spec. A `link:` to a sibling checkout (say a local Aurora repo while
 * trying something out) installs on one machine and breaks every other one
 * and Vercel; a `file:` copy freezes the kit at whatever was copied.
 *
 *   node scripts/check-aurora-links.mjs     exit 1 when such a spec is found
 *
 * It reads every package.json of the workspace (dependencies of every kind,
 * `overrides`, `pnpm.overrides`, `resolutions`), pnpm-workspace.yaml
 * (`overrides`, catalogs) and pnpm-lock.yaml (each importer's `specifier`,
 * the lockfile's `overrides`). The lockfile's `version: link:packages/…`
 * lines are how pnpm records a workspace package and stay allowed.
 *
 * CI runs it in the static-checks job on every pull request.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));

/** A package name this guard watches. */
export const isAurora = (/** @type {string} */ name) =>
  /^@aurora\/|^@griase94\/aurora-/.test(name.replace(/^['"]|['"]$/g, ""));

/** A spec that points at a folder or tarball instead of the workspace. */
export const isLocalSpec = (/** @type {string} */ spec) =>
  /(^|[\s'"@])(link|file):/.test(spec);

const DEP_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
  "overrides",
  "resolutions",
];

/**
 * @param {string} where
 * @param {string} text a package.json
 * @returns {string[]}
 */
export function packageJsonLinks(where, text) {
  const pkg = JSON.parse(text);
  /** @type {[string, Record<string, unknown> | undefined][]} */
  const maps = DEP_FIELDS.map((f) => [f, pkg[f]]);
  maps.push(["pnpm.overrides", pkg.pnpm?.overrides]);
  const out = [];
  for (const [field, map] of maps)
    for (const [name, spec] of Object.entries(map ?? {}))
      if (
        (isAurora(name) || name.split(">").some(isAurora)) &&
        typeof spec === "string" &&
        isLocalSpec(spec)
      )
        out.push(`${where}: ${field} gives ${name} the spec ${spec}`);
  return out;
}

/**
 * A YAML file's lines that pair an Aurora name with a local spec: an
 * `overrides` or catalog entry (`'@aurora/svelte': link:../aurora`) or, in
 * the lockfile, an importer's `specifier:` under an Aurora dependency.
 * @param {string} where
 * @param {string} text
 * @returns {string[]}
 */
export function yamlLinks(where, text) {
  const out = [];
  /** The Aurora dependency whose block the walk is in, with its indent. */
  let open = /** @type {{ name: string, indent: number } | null} */ (null);
  const lines = text.split("\n");
  for (const [i, line] of lines.entries()) {
    const indent = line.length - line.trimStart().length;
    const body = line.trim();
    if (!body || body.startsWith("#")) continue;
    if (open && indent <= open.indent) open = null;
    const entry = /^(['"]?[^'":\s][^:]*?['"]?):\s*(.*)$/.exec(body);
    if (!entry) continue;
    const [, key = "", value = ""] = entry;
    if (isAurora(key)) {
      if (value && isLocalSpec(value))
        out.push(`${where}:${i + 1}: ${key} is pinned to ${value}`);
      else if (!value) open = { name: key, indent };
      continue;
    }
    if (open && key === "specifier" && isLocalSpec(value))
      out.push(`${where}:${i + 1}: ${open.name} is specified as ${value}`);
  }
  return out;
}

/** Every package.json of the workspace, by repo-relative path. */
function packageJsons(repo = REPO) {
  const paths = ["package.json"];
  const pkgs = join(repo, "packages");
  if (existsSync(pkgs))
    for (const d of readdirSync(pkgs, { withFileTypes: true }))
      if (d.isDirectory() && existsSync(join(pkgs, d.name, "package.json")))
        paths.push(`packages/${d.name}/package.json`);
  return paths;
}

/** All problems of a checkout. */
export function findLinks(repo = REPO) {
  const out = [];
  for (const p of packageJsons(repo))
    out.push(...packageJsonLinks(p, readFileSync(join(repo, p), "utf8")));
  for (const p of ["pnpm-workspace.yaml", "pnpm-lock.yaml"])
    if (existsSync(join(repo, p)))
      out.push(...yamlLinks(p, readFileSync(join(repo, p), "utf8")));
  return out;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const problems = findLinks();
  for (const p of problems) console.error(p);
  if (problems.length) {
    console.error(
      "Aurora is a workspace dependency: use `workspace:` (see pnpm-workspace.yaml), never link: or file:.",
    );
    process.exit(1);
  }
  console.log("aurora:links: every Aurora spec goes through the workspace");
}
