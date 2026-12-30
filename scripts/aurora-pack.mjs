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
 *     kit.json, llms.txt and catalog.json (what `aurora-skills choose` reads)
 *     from kit:gen, always generated fresh in the public mode (KIT_PUBLIC=1)
 *     into a scratch folder, llms.txt without the docs site's own links
 *     (`packagedIndex`);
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
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const AGENT_INDEX = ["kit.json", "llms.txt", "catalog.json", "DESIGN.md"];

/** Files a consumer never needs: they stay in the repo. */
const NOT_SHIPPED =
  /\.(test|spec|stories|showcase|demo)\.|\.test\.(fixtures|helpers?)\.|\.mdx$|-demo\.|\/demo-/;

const PACKAGES = [
  { dir: "packages/tokens", extra: ["AGENTS.md"] },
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
 * Dependencies whose types a packed `.d.ts` must not name. A consumer who
 * imports a type from them needs them installed and in step with the version
 * Aurora was built against; Aurora's own types stand in front of them. A name
 * ending in `/` stands for the whole scope (`@tanstack/`).
 */
export const NO_DEPENDENCY_TYPES = [
  "bits-ui",
  "@tanstack/",
  "svelte-sonner",
  "@lucide/svelte",
];

/** Whether a module specifier is one of `deps` (or inside a listed scope). */
function inDeps(
  /** @type {string} */ spec,
  /** @type {readonly string[]} */ deps,
) {
  return deps.some((d) =>
    d.endsWith("/")
      ? spec.startsWith(d)
      : spec === d || spec.startsWith(`${d}/`),
  );
}

/**
 * The modules of `deps` a declaration file takes types from: `import … from`,
 * `export … from`, `import("…")` types, `import x = require("…")` and
 * `/// <reference types="…" />`. A bare side-effect import
 * (`import "x.css"`) names no type and is not counted.
 * @param {string} dtsText
 * @param {readonly string[]} [deps]
 * @returns {string[]} the module specifiers, sorted, each once
 */
export function dependencyTypeLeaks(dtsText, deps = NO_DEPENDENCY_TYPES) {
  const found = new Set();
  const patterns = [
    /\b(?:import|export)\b[^;'"`]*?\bfrom\s*["']([^"']+)["']/g,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /\bimport\s+\w+\s*=\s*require\(\s*["']([^"']+)["']\s*\)/g,
    /\/\/\/\s*<reference\s+types\s*=\s*["']([^"']+)["']/g,
  ];
  for (const re of patterns)
    for (const m of dtsText.matchAll(re))
      if (inDeps(String(m[1]), deps)) found.add(String(m[1]));
  return [...found].sort();
}

/** Every `.d.ts` under a folder: `{ [path relative to base]: text }`. */
export function readDeclarations(
  /** @type {string} */ dir,
  /** @type {string} */ base = dir,
) {
  /** @type {Record<string, string>} */
  const out = {};
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) Object.assign(out, readDeclarations(p, base));
    else if (e.name.endsWith(".d.ts"))
      out[relative(base, p).split("\\").join("/")] = readFileSync(p, "utf8");
  }
  return out;
}

/**
 * The pack guard: declarations that name a type of `NO_DEPENDENCY_TYPES`,
 * minus the ones on the allow list, and allow-list rows that no longer leak.
 *
 * The allow list (scripts/pack-type-leaks.json) only shrinks, and this is how
 * it is held to that: a leak that is not on it fails the pack, and a row that
 * no longer leaks fails the pack until it is deleted, so the list always
 * equals today's leaks and a fix always shrinks it. tests/unit/aurora-pack.test.ts
 * pins its size, so adding a row to excuse a new leak needs a visible edit of
 * that number too, which a reviewer refuses.
 * @param {Record<string, string>} declarations `.d.ts` path (inside the
 *   package) to its text
 * @param {Record<string, string[]>} allow `.d.ts` path to the modules it may
 *   leak
 * @param {readonly string[]} [deps]
 * @returns {string[]}
 */
export function typeLeakProblems(
  declarations,
  allow,
  deps = NO_DEPENDENCY_TYPES,
) {
  const problems = [];
  for (const [file, text] of Object.entries(declarations)) {
    const allowed = new Set(allow[file] ?? []);
    for (const spec of dependencyTypeLeaks(text, deps))
      if (!allowed.has(spec))
        problems.push(
          `${file} takes a type from ${spec}; export an Aurora type instead (a dependency's types may not reach a consumer)`,
        );
  }
  for (const [file, specs] of Object.entries(allow)) {
    const text = declarations[file];
    const now = new Set(
      text === undefined ? [] : dependencyTypeLeaks(text, deps),
    );
    for (const spec of specs)
      if (!now.has(spec))
        problems.push(
          `${file} no longer takes a type from ${spec}; delete its row from scripts/pack-type-leaks.json (the list only shrinks)`,
        );
  }
  return problems;
}

/**
 * The allow list of the pack guard (scripts/pack-type-leaks.json): per
 * package name, the `.d.ts` paths inside it and the modules each may leak.
 */
export function readTypeLeakAllow(
  /** @type {string} */ file = join(REPO, "scripts/pack-type-leaks.json"),
) {
  /** @type {Record<string, Record<string, string[]>>} */
  const rows = JSON.parse(readFileSync(file, "utf8"));
  return rows;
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
  // templates/ is source an app copies, not a built component
  for (const f of inside)
    if (
      f.endsWith(".svelte") &&
      !f.startsWith("templates/") &&
      !inside.has(`${f}.d.ts`)
    )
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

const PACKAGE_INTRO =
  '> Aurora is a design system for Svelte 5 (Tailwind CSS 4, bits-ui, Lucide). This is the index of the version installed here: every component with its status, its purpose and its import line. `pnpm exec aurora-skills choose "<what the person does>"` finds the right one, `pnpm exec aurora-skills component <Name>` prints its props, the values they take and an example, `pnpm exec aurora-templates list` the whole screens to start from. `CHARTER.md` beside this file holds the rules every component\'s API follows.';

/**
 * `llms.txt` as the package carries it. kit:gen writes the file for the docs
 * site, where every line links to a page beside it; in `node_modules` those
 * links lead nowhere. So the lines that are only a link to a page go (the
 * patterns too: they are pages, with nothing to import), a component keeps its
 * name without the link, and the first paragraph names the commands that print
 * what the pages would.
 * @param {string} text
 */
export const packagedIndex = (text) =>
  text
    .split("\n")
    .filter((l) => !/^- \[[^\]]+\]\(\/(?:p\/|llms-full\.txt)/.test(l))
    .filter((l) => !/^- \[[^\]]+\]\(\/c\//.test(l) || l.includes("`import "))
    .map((l) =>
      l.startsWith("> Aurora ")
        ? PACKAGE_INTRO
        : l
            .replace(/ \[docs\]\(\/[^)]*\)/g, "")
            .replace(/\[([^\]]+)\]\(\/[^)]*\)/g, "$1"),
    )
    .join("\n")
    // A group whose lines are all gone keeps no heading.
    .replace(/^## .+\n+(?=## |(?![\s\S]))/gm, "");

/**
 * The design document as the package carries it, so an app's own document can
 * point at the version it has installed instead of describing Aurora again. A
 * link to a file beside it in the package stays one; any other file of the
 * repository is read there, as that version had it. It reads the inline links
 * the document is written with; the unit test refuses any other kind. A change
 * to the document alone cuts no release: it comes with the next one.
 * @param {string} text DESIGN.md of the repository's root
 * @param {string} tree `https://github.com/<owner>/<repo>/blob/<ref>`
 * @param {readonly string[]} beside the files at the package's root
 */
export const packagedDesign = (text, tree, beside) =>
  text.replace(/\]\((?![a-z]+:|#)([^)\s]+)\)/g, (_, path) => {
    const own = path.replace(/^packages\/svelte\//, "");
    return own !== path && beside.includes(own.replace(/#.*$/, ""))
      ? `](${own})`
      : `](${tree}/${path})`;
  });

/**
 * The agent index a tarball carries (kit.json, llms.txt, catalog.json, and the
 * design document). Always generated fresh in the public mode (KIT_PUBLIC=1: no maintainer rows, no private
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
  const dir = join(scratch, "public");
  const llms = join(dir, "llms.txt");
  writeFileSync(llms, packagedIndex(readFileSync(llms, "utf8")));
  const svelte = JSON.parse(
    readFileSync(join(REPO, "packages/svelte/package.json"), "utf8"),
  );
  const repository = svelte.repository.url.replace(/^git\+|\.git$/g, "");
  const ref = svelte.version === "0.0.0" ? "main" : `v${svelte.version}`;
  writeFileSync(
    join(dir, "DESIGN.md"),
    packagedDesign(
      readFileSync(join(REPO, "DESIGN.md"), "utf8"),
      `${repository}/blob/${ref}`,
      svelte.files,
    ),
  );
  return dir;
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

/**
 * The pack guard over a built package: its `dist` declarations against the
 * allow list rows of that package.
 * @param {string} cwd the package folder (its `dist` is the packed tree)
 * @param {string} name the package name
 */
export function packedTypeLeaks(cwd, name) {
  const own = readTypeLeakAllow()[name] ?? {};
  return typeLeakProblems(readDeclarations(join(cwd, "dist")), own);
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
      problems.push(...packedTypeLeaks(cwd, name));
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
