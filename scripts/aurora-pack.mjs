#!/usr/bin/env node
/**
 * Builds and packs Aurora's workspace packages, then checks the tarballs:
 * what a consumer would install, not what the repo holds.
 *
 *   pnpm aurora:pack            build, pack, check (publint, attw, contents)
 *   pnpm aurora:pack --keep     also leave the tarballs, dist/ and the agent
 *                               index in packages/<name>/ (else removed)
 *
 * Per package:
 *  1. svelte-package builds `src/lib` into `dist` (types included);
 *  2. the svelte package gets the agent index beside its AGENTS.md (and
 *     its API charter, CHARTER.md, which is tracked in the package):
 *     kit.json and llms.txt from kit:gen, always generated fresh in the public
 *     mode (KIT_PUBLIC=1) into a scratch folder;
 *  3. `pnpm pack` writes the tarball: pnpm swaps in `publishConfig.exports`,
 *     so the tarball's `exports` name `dist` while the repo's name `src`
 *     (scripts/aurora-package.mjs);
 *  4. the tarball is checked: publint (strict), attw (ESM only; see
 *     `attwCounts` for what a Svelte library may ignore), every exported file
 *     present, the agent index present, and no story, test, specimen or demo
 *     inside.
 *
 * CI runs this only when a pull request touches packages/ (the static-checks
 * job, `changes.packages`).
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const AGENT_INDEX = ["kit.json", "llms.txt"];

/** Files a consumer never needs: they stay in the repo. */
const NOT_SHIPPED =
  /\.(test|spec|stories|showcase|demo)\.|\.test\.(fixtures|helpers?)\.|\.mdx$|-demo\.|\/demo-/;

const PACKAGES = [
  { dir: "packages/tokens", extra: [] },
  {
    dir: "packages/svelte",
    extra: ["AGENTS.md", "CHARTER.md", ...AGENT_INDEX],
  },
];

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {string} cwd
 * @param {Record<string, string>} [env]
 */
function run(cmd, args, cwd, env) {
  return execFileSync(cmd, args, {
    cwd,
    env: env ? { ...process.env, ...env } : process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** Every file path an exports map names (patterns kept as written). */
function exportedFiles(/** @type {Record<string, unknown>} */ exports) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {unknown} */ v) => {
    if (typeof v === "string") out.push(v);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(exports);
  return [...new Set(out)];
}

/**
 * The contents check: the problems of one tarball's file list.
 * @param {string[]} files paths inside the tarball (`package/…`)
 * @param {Record<string, unknown>} manifest the packed package.json
 * @param {string[]} extra files that must sit at the package root
 */
export function contentProblems(files, manifest, extra) {
  const inside = new Set(files.map((f) => f.replace(/^package\//, "")));
  const problems = [];
  for (const f of inside)
    if (NOT_SHIPPED.test(f))
      problems.push(`ships ${f}, which is not for consumers`);
  // svelte-package skips a component's types without a word when it cannot
  // name its props (an inline type over a script-local alias).
  for (const f of inside)
    if (f.endsWith(".svelte") && !inside.has(`${f}.d.ts`))
      problems.push(`ships ${f} without types`);
  for (const want of extra)
    if (!inside.has(want)) problems.push(`misses ${want}`);
  for (const target of exportedFiles(
    /** @type {Record<string, unknown>} */ (manifest["exports"] ?? {}),
  )) {
    const path = target.replace(/^\.\//, "");
    if (path.includes("*")) {
      const re = new RegExp(
        `^${path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]+")}$`,
      );
      if (![...inside].some((f) => re.test(f)))
        problems.push(`exports ${target}, which matches no file`);
    } else if (!inside.has(path))
      problems.push(`exports ${target}, which is missing`);
  }
  const outsideDist = exportedFiles(
    /** @type {Record<string, unknown>} */ (manifest["exports"] ?? {}),
  ).filter((t) => t !== "./package.json" && !t.startsWith("./dist/"));
  if (outsideDist.length)
    problems.push(
      `exports ${outsideDist[0]} outside dist/: publishConfig.exports was not applied`,
    );
  return problems;
}

/**
 * attw's problems that matter for an ESM-only Svelte library, as lines.
 * Not counted, and why:
 *  - node10 and CommonJS resolution: the packages are ESM only (attw's
 *    `esm-only` profile drops the same);
 *  - a stylesheet subpath (`./button/button.css`, or `./css`, whose target
 *    is the CSS entry) attw cannot type: CSS is no TypeScript module;
 *  - a type declaration's import of `./X.svelte` under node16: TypeScript's
 *    node16 resolution cannot map that extension to `X.svelte.d.ts`; Svelte
 *    components are only ever consumed through a bundler, where it resolves;
 *  - a type declaration's side-effect import of a stylesheet: svelte-package
 *    keeps it in the `.d.ts`, and TypeScript resolves no stylesheet.
 * Everything else (a missing file, an extensionless relative import, a
 * wrong condition) fails the check.
 * @param {Record<string, any>} problem
 * @param {ReadonlySet<string>} [stylesheets] subpaths whose target is a
 *   stylesheet without a `.css` name (`stylesheetSubpaths`)
 */
export function attwCounts(problem, stylesheets = new Set()) {
  if (["node10", "node16-cjs"].includes(problem["resolutionKind"]))
    return false;
  if (problem["kind"] === "CJSResolvesToESM") return false;
  if (
    problem["kind"] === "NoResolution" &&
    (String(problem["entrypoint"]).endsWith(".css") ||
      stylesheets.has(String(problem["entrypoint"])))
  )
    return false;
  if (problem["kind"] === "InternalResolutionError") {
    const spec = String(problem["moduleSpecifier"]);
    if (spec.endsWith(".css")) return false;
    if (spec.endsWith(".svelte") && problem["resolutionOption"] === "node16")
      return false;
  }
  return true;
}

/**
 * The subpaths of an `exports` map whose target is a stylesheet.
 * @param {Record<string, unknown>} exports
 */
export function stylesheetSubpaths(exports) {
  return new Set(
    Object.entries(exports)
      .filter(([, t]) => typeof t === "string" && t.endsWith(".css"))
      .map(([k]) => k),
  );
}

/**
 * @param {string} tgz
 * @param {ReadonlySet<string>} stylesheets
 */
function attw(tgz, stylesheets) {
  // Through a file: attw exits 1 on any finding (ignored kinds included)
  // and cuts a large report short when it writes to a pipe.
  const file = `${tgz}.attw.json`;
  try {
    execFileSync(
      "sh",
      ["-c", 'pnpm exec attw "$1" --format json > "$2"', "attw", tgz, file],
      { cwd: REPO, stdio: ["ignore", "ignore", "pipe"] },
    );
  } catch {
    // The report decides, not the exit code.
  }
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  /** @type {{ analysis?: { problems?: Record<string, any>[] } }} */
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return [`attw printed no report: ${text.slice(0, 400)}`];
  }
  return (json.analysis?.problems ?? [])
    .filter((p) => attwCounts(p, stylesheets))
    .map((p) =>
      p["kind"] === "InternalResolutionError"
        ? `${p["kind"]} (${p["resolutionOption"]}): ${String(p["fileName"]).replace(/^.*?\/dist\//, "dist/")} imports ${p["moduleSpecifier"]}`
        : `${p["kind"]} (${p["resolutionKind"]}): ${p["entrypoint"]}`,
    );
}

/**
 * The agent index a tarball carries (kit.json, llms.txt). Always generated
 * fresh in the public mode (KIT_PUBLIC=1: no maintainer rows, no private
 * prose) into a scratch folder, never read from a development run's output,
 * so a tarball cut before the split carries nothing the public build drops.
 * @param {string} scratch
 * @returns {string} the folder holding the files
 */
function agentIndex(scratch) {
  console.log("aurora:pack: generating the public agent index (KIT_PUBLIC=1)");
  // The kit's own trees only (no KIT_APP_ROOT): what a tarball says about
  // adoption is the snapshot apps/docs/data/adoption.json, as in the kit's
  // own repository.
  run("pnpm", ["-s", "-C", "apps/docs", "kit:gen"], REPO, {
    KIT_PUBLIC: "1",
    KIT_GEN_OUT: scratch,
    KIT_APP_ROOT: "",
  });
  return join(scratch, "public");
}

/**
 * The release packer's hook (Aurora's scripts/pack.mjs, as the import writes
 * it): the public agent index written into each package that ships it, so a
 * release tarball carries what this script's tarball carries. Returns the
 * files written, for the caller to remove after packing.
 * @param {string} scratch a folder kit:gen may write into
 * @returns {string[]}
 */
export function writeAgentIndex(scratch) {
  const PUBLIC = agentIndex(scratch);
  const written = [];
  for (const pkg of PACKAGES)
    for (const f of AGENT_INDEX.filter((x) => pkg.extra.includes(x))) {
      const to = join(REPO, pkg.dir, f);
      copyFileSync(join(PUBLIC, f), to);
      written.push(to);
    }
  return written;
}

function main() {
  const keep = process.argv.includes("--keep");
  const out = mkdtempSync(join(tmpdir(), "aurora-pack-"));
  let failed = 0;
  try {
    const PUBLIC = agentIndex(join(out, "kit-gen"));
    for (const pkg of PACKAGES) {
      const cwd = join(REPO, pkg.dir);
      const name = JSON.parse(
        readFileSync(join(cwd, "package.json"), "utf8"),
      ).name;
      rmSync(join(cwd, "dist"), { recursive: true, force: true });
      run("pnpm", ["-s", "build"], cwd);
      for (const f of AGENT_INDEX.filter((x) => pkg.extra.includes(x)))
        copyFileSync(join(PUBLIC, f), join(cwd, f));
      run("pnpm", ["pack", "--pack-destination", out], cwd);
      const tgz = join(
        out,
        `${name.replace(/^@/, "").replace("/", "-")}-0.0.0.tgz`,
      );
      const files = run("tar", ["-tzf", tgz], out).split("\n").filter(Boolean);
      const manifest = JSON.parse(
        run("tar", ["-xzOf", tgz, "package/package.json"], out),
      );
      const problems = contentProblems(files, manifest, pkg.extra);
      for (const p of problems) console.error(`${name}: ${p}`);
      failed += problems.length;
      // publint packs with pnpm itself, so it reads the same manifest.
      try {
        console.log(
          run(
            "pnpm",
            ["exec", "publint", "--strict", "--pack", "pnpm"],
            cwd,
          ).trim(),
        );
      } catch (e) {
        failed += 1;
        console.error(
          `${name}: publint\n${/** @type {any} */ (e).stdout ?? ""}${/** @type {any} */ (e).stderr ?? ""}`,
        );
      }
      const report = attw(tgz, stylesheetSubpaths(manifest.exports ?? {}));
      for (const p of report) console.error(`${name}: attw: ${p}`);
      failed += report.length;
      if (!report.length) console.log(`${name}: attw finds no problem`);
      if (keep)
        copyFileSync(tgz, join(cwd, tgz.split("/").pop() ?? "package.tgz"));
      console.log(
        `${name}: ${files.length} files packed${problems.length ? "" : ", contents as they should be"}`,
      );
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
    // What the build left beside the sources: the checkout reads the
    // packages from source (scripts/aurora-package.mjs), so nothing needs it.
    if (!keep)
      for (const pkg of PACKAGES) {
        const cwd = join(REPO, pkg.dir);
        for (const f of ["dist", ".svelte-kit"])
          rmSync(join(cwd, f), { recursive: true, force: true });
        for (const f of AGENT_INDEX.filter((x) => pkg.extra.includes(x)))
          rmSync(join(cwd, f), { force: true });
      }
  }
  if (failed) {
    console.error(`aurora:pack: ${failed} problem(s)`);
    process.exit(1);
  }
  console.log(
    "aurora:pack: both packages build, pack and pass publint and attw",
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
