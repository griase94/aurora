#!/usr/bin/env node
/**
 * The workspace move's path codemod (the extraction's
 * path move).
 *
 *   node scripts/codemods/aurora-workspace.mjs            dry run: the files it would change
 *   node scripts/codemods/aurora-workspace.mjs --write    rewrite them
 *   node scripts/codemods/aurora-workspace.mjs --check    exit 1 when anything is left
 *   node scripts/codemods/aurora-workspace.mjs [--write] <paths…>   only these files or folders
 *
 * The kit's sources left `src/lib` for the two workspace packages
 * (`packages/svelte`, `packages/tokens`). Two kinds of text named the old
 * places, and this rewrites both:
 *
 *  1. Import specifiers that no longer land on a file: a `$lib/…` or
 *     relative specifier is resolved where the file is now; when nothing is
 *     there, it is resolved as the old tree had it (the file at its old
 *     place, `$lib` = `src/lib`), moved through MOVES, and written again:
 *       - inside a package, a target in the same package is relative and a
 *         target left in the app is `$lib/…` (stories and tests only: the
 *         core-boundary rule keeps shipped files out of the app);
 *       - outside the packages, the target is relative. Shipped app code
 *         reaches the kit through `@aurora/*` entries, which never break
 *         here; what is left are tests, stories, the kit site and tooling,
 *         which may reach internals.
 *  2. Repo paths in prose, configs and tests (`src/lib/components/ui/…`,
 *     `src/lib/themes/aurora.css`), wherever the tree is a living document.
 *     Dated records (KEEP_PATHS, and a repository's own list in
 *     aurora-workspace.keep) describe the tree of their day and keep it.
 *
 * Rerunning is safe: a specifier that lands on a file and a path already
 * under `packages/` are left alone, and a line that names an old path on
 * purpose carries the mark `aurora-workspace: keep`. A branch that predates the move can merge
 * main and run this once with `--write`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * Old repo path → new repo path, by prefix, most specific first. A file
 * entry (`src/lib/utils`) maps the stem, so `.ts`, `.js` and `.test.ts`
 * follow it. `src/lib/themes/aurora-mail.ts` and `.roles.ts` stay: they
 * build the mail theme from the app's mail layer.
 * @type {[string, string][]}
 */
export const MOVES = [
  ["src/lib/components/ui", "packages/svelte/src/lib/components/ui"],
  ["src/lib/engines", "packages/svelte/src/lib/engines"],
  ["src/lib/a11y", "packages/svelte/src/lib/a11y"],
  ["src/lib/motion", "packages/svelte/src/lib/motion"],
  ["src/lib/actions", "packages/svelte/src/lib/actions"],
  ["src/lib/locale", "packages/svelte/src/lib/locale"],
  ["src/lib/styles", "packages/svelte/src/lib/styles"],
  ["src/lib/utils", "packages/svelte/src/lib/utils"],
  ["src/lib/aurora/sveltekit", "packages/svelte/src/lib/sveltekit"],
  ["src/lib/themes/aurora.css", "packages/tokens/src/lib/aurora.css"],
  [
    "src/lib/themes/aurora-mail.tokens",
    "packages/tokens/src/lib/aurora-mail.tokens",
  ],
  ["src/lib/themes/index", "packages/tokens/src/lib/index"],
];

const PACKAGES = ["packages/svelte", "packages/tokens"];

/**
 * Where a repo path went, or null when it did not move.
 * @param {string} rel
 * @returns {string | null}
 */
export function moved(rel) {
  for (const [from, to] of MOVES) {
    if (
      rel === from ||
      rel.startsWith(from + "/") ||
      rel.startsWith(from + ".")
    )
      return to + rel.slice(from.length);
  }
  return null;
}

/**
 * The old place of a file that now lives at `rel`.
 * @param {string} rel
 * @returns {string}
 */
export function oldPlace(rel) {
  for (const [from, to] of MOVES) {
    if (rel === to) return from;
    if (rel.startsWith(to + "/")) return from + rel.slice(to.length);
    if (rel.startsWith(to + ".")) return from + rel.slice(to.length);
  }
  return rel;
}

const pkgOf = (/** @type {string} */ rel) =>
  PACKAGES.find((p) => rel === p || rel.startsWith(p + "/")) ?? null;

/**
 * Whether a specifier's literal base lands on a file (Vite/TS resolution, roughly).
 * @param {string} abs
 */
function lands(abs) {
  const stem = abs.replace(/\.js$/, "");
  for (const c of [
    abs,
    `${stem}.ts`,
    `${stem}.svelte.ts`,
    `${abs}.ts`,
    `${abs}.svelte`,
    join(abs, "index.ts"),
    join(abs, "index.js"),
  ])
    if (existsSync(c) && statSync(c).isFile()) return true;
  return false;
}

const toPosix = (/** @type {string} */ p) => p.split("\\").join("/");

/**
 * `./x` or `../x` from `fromDir` (repo-relative) to `toRel`.
 * @param {string} fromDir
 * @param {string} toRel
 */
function rel(fromDir, toRel) {
  let r = toPosix(relative(join(REPO, fromDir), join(REPO, toRel)));
  if (!r.startsWith(".")) r = "./" + r;
  return r;
}

/**
 * The new specifier for `spec` in the file now at `fileRel`, or null to keep
 * it.
 * @param {string} fileRel
 * @param {string} spec
 * @returns {string | null}
 */
export function respecify(fileRel, spec) {
  const [path = "", query = ""] = spec.split(/(?=\?)/);
  const q = query;
  const nowDir = dirname(fileRel);
  // 1. Does it land as written, from where the file is now?
  let nowBase;
  if (path === "$lib" || path.startsWith("$lib/"))
    nowBase = join("src/lib", path.slice(4));
  else if (path.startsWith(".")) nowBase = posix.join(nowDir, path);
  else return null;
  const filePkg = pkgOf(fileRel);
  // `$lib` inside a package means the app's src/lib (stories and tests run
  // in the app's Storybook and Vitest), so it lands where the app has it.
  if (lands(join(REPO, nowBase))) return null;
  // 2. As the old tree had it.
  const oldDir = dirname(oldPlace(fileRel));
  const oldBase =
    path === "$lib" || path.startsWith("$lib/")
      ? posix.normalize(join("src/lib", path.slice(4)))
      : posix.normalize(posix.join(oldDir, path));
  const target = moved(oldBase) ?? oldBase;
  if (!lands(join(REPO, target))) return null;
  const targetPkg = pkgOf(target);
  let out;
  if (filePkg && targetPkg === filePkg) out = rel(nowDir, target);
  else if (filePkg && !targetPkg && target.startsWith("src/lib/"))
    out = "$lib/" + target.slice("src/lib/".length);
  else if (filePkg && !targetPkg && target === "src/lib") out = "$lib";
  else out = rel(nowDir, target);
  return out === path ? null : out + q;
}

/**
 * Import specifiers: a statement that starts its line (so a code sample in a
 * template string is left alone), `import()`, `vi.mock()` and friends, and
 * CSS `@import`.
 */
const STATIC =
  /^(\s*(?:import|export)\b[^'"`\n]*?(?:\bfrom\s*)?|\s*\}\s*from\s*)(['"])([^'"\n]+)\2/gm;
const DYNAMIC =
  /(\b(?:import|mock|doMock|importActual|importOriginal|unmock)\s*\(\s*)(['"])([^'"\n]+)\2/g;
const CSS_IMPORT = /(@import\s+)(['"])([^'"\n]+)\2/g;

/**
 * The ranges of a source that are text, not code: string and template
 * literal bodies (a code sample such as a Start skeleton or a test fixture
 * spells imports there) and, in MDX, fenced code blocks. A match that starts
 * inside one is a sample and keeps its text (owns the samples).
 * @param {string} text
 * @param {boolean} mdx
 * @returns {[number, number][]}
 */
export function sampleRanges(text, mdx) {
  /** @type {[number, number][]} */
  const out = [];
  if (mdx) {
    const fence = /^\s*(```|~~~)[^\n]*\n[\s\S]*?^\s*\1[^\n]*$/gm;
    for (const m of text.matchAll(fence))
      out.push([m.index, m.index + m[0].length]);
    return out;
  }
  /** @type {string} */
  let state = "code";
  /**
   * Template nesting: each `${` pushes; its `}` returns to the template.
   * @type {number[]}
   */
  const holes = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (state === "code") {
      if (c === "/" && text[i + 1] === "/") {
        const end = text.indexOf("\n", i);
        i = end < 0 ? text.length : end;
      } else if (c === "/" && text[i + 1] === "*") {
        const end = text.indexOf("*/", i + 2);
        i = end < 0 ? text.length : end + 1;
      } else if (c === "'" || c === '"' || c === "`") {
        state = c;
        start = i;
      } else if (c === "{" && holes.length) {
        const top = holes.length - 1;
        holes[top] = (holes[top] ?? 0) + 1;
      } else if (c === "}" && holes.length) {
        const top = holes.length - 1;
        if (holes[top] === 0) {
          holes.pop();
          state = "`";
          start = i;
        } else holes[top] = (holes[top] ?? 1) - 1;
      }
    } else if (c === "\\") i++;
    else if (c === state) {
      out.push([start, i]);
      state = "code";
    } else if (state !== "`" && c === "\n") {
      // A quote that never closes on its line was markup text, not a string.
      state = "code";
    } else if (state === "`" && c === "$" && text[i + 1] === "{") {
      out.push([start, i]);
      holes.push(0);
      state = "code";
      i++;
    }
  }
  return out;
}

/**
 * The file's text with every import that no longer lands written again, or
 * null when nothing changed.
 * @param {string} fileRel
 * @param {string} text
 * @returns {string | null}
 */
export function rewriteSpecifiers(fileRel, text) {
  let changed = false;
  const samples = sampleRanges(text, fileRel.endsWith(".mdx"));
  const inSample = (/** @type {number} */ at) =>
    samples.some(([a, b]) => at > a && at < b);
  /**
   * @param {string} whole
   * @param {string} head
   * @param {string} qt
   * @param {string} spec
   * @param {number} offset
   */
  const fix = (whole, head, qt, spec, offset) => {
    // The statement's first non-blank character: is it code or text?
    const at = offset + (whole.length - whole.trimStart().length);
    if (inSample(at)) return whole;
    const next = respecify(fileRel, spec);
    if (next === null) return whole;
    changed = true;
    return `${head}${qt}${next}${qt}`;
  };
  let out = text;
  if (/\.(css)$/.test(fileRel)) out = out.replace(CSS_IMPORT, fix);
  else {
    out = out.replace(STATIC, fix).replace(DYNAMIC, fix);
    if (/\.(svelte|mdx)$/.test(fileRel)) out = out.replace(CSS_IMPORT, fix);
  }
  return changed ? out : null;
}

/** Repo paths in text: each old prefix, unless it is already the tail of a new one. */
const PATHS = MOVES.map(([from, to]) => ({
  re: new RegExp(
    `(?<![\\w./-])((?:\\.\\.?/)*|/)${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[/.'"\`\\s:),\\]#*}]|$)`,
    "g",
  ),
  to,
}));

/** A line that names a pre-move path on purpose says so with this mark. */
export const KEEP_MARK = "aurora-workspace: keep";

/**
 * The text with every pre-move repo path written as it is now, or null.
 * @param {string} text
 * @returns {string | null}
 */
export function rewritePaths(text) {
  const out = text
    .split("\n")
    .map((line) => {
      if (line.includes(KEEP_MARK)) return line;
      let next = line;
      // A relative lead (`../src/lib/…`) keeps its climb: from a folder at
      // the repo root it reaches the same root, so the new path is right.
      for (const { re, to } of PATHS)
        next = next.replace(
          re,
          (/** @type {string} */ _m, /** @type {string} */ lead) =>
            `${lead}${to}`,
        );
      return next;
    })
    .join("\n");
  return out === text ? null : out;
}

/**
 * Files that keep the tree of their day: this codemod and its fixtures, the
 * changelog, the leak scanner's fingerprints, the package manifests and the
 * tarball tests (their paths are package-relative). A repository adds its own
 * dated records (audits, plans, migrations and the like) in
 * `scripts/codemods/aurora-workspace.keep`, one regular expression per line
 * (`#` starts a comment); without that file only this list applies.
 */
const KEEP_PATHS = [
  /^scripts\/codemods\/aurora-workspace\.mjs$/,
  /^tests\/unit\/aurora-workspace-codemod\.test\.ts$/,
  // The pre-move table a ref server needs for older commits.
  /^scripts\/aurora-entries\.mjs$/,
  /^tests\/kit\/citations\.lock\.json$/,
  // A fingerprint names the path a finding had in its commit.
  /^\.gitleaksignore$/,
  /^CHANGELOG\.md$/,
  // A package's manifest names its files from the package folder.
  /^packages\/[^/]+\/package\.json$/,
  // A tarball's paths are package-relative too (scripts/aurora-pack.mjs).
  /^tests\/unit\/aurora-pack\.test\.ts$/,
  /^scripts\/codemods\/aurora-imports\.mjs$/,
  ...keepFile(join(REPO, "scripts/codemods/aurora-workspace.keep")),
];

/**
 * The patterns of a keep file, or none when it does not exist.
 * @param {string} file
 * @returns {RegExp[]}
 */
function keepFile(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => new RegExp(l));
}

const CODE = /\.(ts|js|mjs|cjs|svelte|mdx|css)$/;
const TEXT =
  /\.(ts|js|mjs|cjs|svelte|mdx|css|md|json|ya?ml|html|txt|sh|py)$|^\.[\w-]+ignore$|(^|\/)\.gitleaksignore$/;

/** @param {string[]} paths */
function tracked(paths) {
  const out = execFileSync("git", ["ls-files", "-z", "--", ...paths], {
    cwd: REPO,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return out.split("\0").filter(Boolean);
}

/**
 * Every tracked file the codemod would change (and, with `write`, does).
 * @param {{ write?: boolean, paths?: string[] }} [opts]
 * @returns {string[]}
 */
export function run({ write = false, paths = [] } = {}) {
  /** @type {string[]} */
  const changed = [];
  for (const file of tracked(paths)) {
    if (!TEXT.test(file) && !TEXT.test(file.split("/").pop() ?? "")) continue;
    const abs = join(REPO, file);
    if (!existsSync(abs)) continue;
    const before = readFileSync(abs, "utf8");
    let text = before;
    if (CODE.test(file)) text = rewriteSpecifiers(file, text) ?? text;
    if (!KEEP_PATHS.some((k) => k.test(file)))
      text = rewritePaths(text) ?? text;
    if (text !== before) {
      changed.push(file);
      if (write) writeFileSync(abs, text);
    }
  }
  return changed;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const check = args.includes("--check");
  const paths = args.filter((a) => !a.startsWith("--"));
  const changed = run({ write, paths });
  for (const f of changed)
    console.log(`${write ? "rewrote" : "would rewrite"} ${f}`);
  console.log(`${changed.length} file(s)`);
  if (check && changed.length) process.exit(1);
}
