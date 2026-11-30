/**
 * The Aurora core boundary: which folders are core, and what a core
 * file may import. One definition, read by the ESLint rule
 * `aurora/core-boundary` (eslint.config.js) and by the import-closure test
 * (tests/unit/core-boundary.test.ts).
 *
 * Core is what the extraction moves into `@aurora/svelte` and
 * `@aurora/tokens`: the components in `ui/`, the engines, a11y, motion, actions, utils,
 * locale, styles, tokens and the app-agnostic mail layer. A shipped core file
 * may import other core files and packages, nothing else: no `$app/*`, no
 * `$lib/domain`, `$lib/client` or `$lib/server`, no product component folder
 * (admin, auslagen, charts, files, forms, layout, portal, product, public),
 * no data, no kit site.
 *
 * `no-restricted-imports` only ever sees the specifier string, so a relative
 * escape (`../../domain/x.js`) walked straight past the old ui/** leaf list.
 * This module resolves every specifier to a repo path first, so `$lib/…`,
 * `./…` and `../…` are judged by where they land.
 *
 * The edges that still cross the line are listed, with the reason, in
 * tests/unit/core-boundary.allowlist.json. The list only shrinks: the test
 * fails on a new edge AND on a listed edge that is gone.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** The workspace packages: everything in them is core. */
export const PACKAGE_ROOTS = [
  "packages/svelte/src/lib",
  "packages/tokens/src/lib",
];

/**
 * Repo-relative core roots: a folder (with everything under it) or a file.
 * The two packages, plus the app-agnostic mail layer, which stays in the
 * app until it gets a subpath. The app's mail theme is its brand
 * (src/lib/brand), not core.
 */
export const CORE_ROOTS = [...PACKAGE_ROOTS, "src/lib/mail"];

/**
 * The SvelteKit adapter (`@aurora/svelte/sveltekit`): the one core
 * file that talks to `$app/*`, behind an optional peer on `@sveltejs/kit`.
 * Nothing else in core may (tests/unit/aurora-core-no-app-imports.test.ts).
 */
export const SVELTEKIT_ADAPTER = "packages/svelte/src/lib/sveltekit.ts";

/**
 * The package a repo-relative path belongs to, or null for app files.
 * @param {string} relPath
 */
export function packageOf(relPath) {
  return (
    PACKAGE_ROOTS.find((r) => relPath === r || relPath.startsWith(`${r}/`)) ??
    null
  );
}

export const ALLOWLIST_FILE = "tests/unit/core-boundary.allowlist.json";

/** @param {string} p */
const posix = (p) => p.split("\\").join("/");
/** @param {string} abs */
const toRel = (abs) => posix(relative(REPO, abs));

/**
 * Whether a repo-relative path lies inside core.
 * @param {string} relPath
 */
export function isCore(relPath) {
  return CORE_ROOTS.some((r) => relPath === r || relPath.startsWith(`${r}/`));
}

/**
 * Tests, stories, Atlas specimens and demos are documentation and
 * tooling, not the shipped component: they may reach fixtures and app data.
 * @param {string} relPath
 */
export function isShipped(relPath) {
  return (
    /\.(ts|svelte)$/.test(relPath) &&
    !relPath.endsWith(".d.ts") &&
    !/\.(test|spec|stories|showcase|demo|bench)\.(ts|svelte)$/.test(relPath) &&
    !/\.test\.(fixtures|helpers?)\.ts$/.test(relPath)
  );
}

/**
 * A shipped core file: what the rule and the closure test check.
 * @param {string} relPath
 */
export const isShippedCore = (relPath) => isCore(relPath) && isShipped(relPath);

/** SvelteKit's virtual modules: never core, whatever follows the prefix. */
const KIT_VIRTUAL = /^\$(app|env|service-worker)(\/|$)/;

/**
 * Where a specifier lands, seen from a repo-relative file:
 *  - `{ kind: "package" }` for a bare package (`svelte`, `bits-ui`, `node:fs`);
 *  - `{ kind: "virtual", target }` for `$app/*`, `$env/*`, `$service-worker`;
 *  - `{ kind: "file", target }` for `$lib/…` and relative paths, the target
 *    being the repo-relative file it resolves to (`.js` written for a `.ts`
 *    file, a folder's `index.ts`), or the bare joined path when nothing
 *    exists there (a generated or missing file still lands somewhere).
 * @param {string} fromRel
 * @param {string} specifier
 * @returns {{ kind: "package" } | { kind: "virtual" | "file"; target: string }}
 */
export function resolveImport(fromRel, specifier) {
  const spec = specifier.split("?")[0] ?? specifier;
  if (KIT_VIRTUAL.test(spec)) return { kind: "virtual", target: spec };
  let base;
  if (spec === "$lib") base = join(REPO, "src/lib");
  else if (spec.startsWith("$lib/"))
    base = join(REPO, "src/lib", spec.slice(5));
  else if (spec.startsWith(".")) base = resolve(REPO, dirname(fromRel), spec);
  else return { kind: "package" };
  const stem = base.replace(/\.js$/, "");
  for (const candidate of [
    base,
    `${stem}.ts`,
    `${stem}.svelte.ts`,
    join(base, "index.ts"),
    join(base, "index.js"),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile())
      return { kind: "file", target: toRel(candidate) };
  }
  return { kind: "file", target: toRel(base) };
}

/**
 * The boundary verdict for one import of a shipped core file: null when the
 * edge stays inside core (or names a package), else the edge's key,
 * `"<from> -> <target>"`, as the allowlist spells it.
 * @param {string} fromRel
 * @param {string} specifier
 * @returns {string | null}
 */
export function crossingEdge(fromRel, specifier) {
  const hit = resolveImport(fromRel, specifier);
  if (hit.kind === "package") return null;
  if (
    fromRel === SVELTEKIT_ADAPTER &&
    hit.kind === "virtual" &&
    /^\$app\//.test(hit.target)
  )
    return null;
  const own = packageOf(fromRel);
  // A package file stays in its own package: another package is a
  // dependency by name (`@aurora/tokens`), and `$lib` would mean the
  // consuming app's src/lib.
  if (own) {
    if (hit.kind === "file" && packageOf(hit.target) === own) return null;
    return `${fromRel} -> ${hit.target}`;
  }
  if (hit.kind === "file" && isCore(hit.target)) return null;
  return `${fromRel} -> ${hit.target}`;
}

/** The allowlisted edges and their reasons. */
export function loadAllowlist() {
  const raw = JSON.parse(readFileSync(join(REPO, ALLOWLIST_FILE), "utf8"));
  return /** @type {Record<string, string>} */ (raw.edges);
}

/**
 * Comments out, so prose about an import is never read as one. HTML comments
 * too: a .svelte file's markup may quote an import line. The JS comments are
 * found by a scan that steps over string literals, so a string holding `/*`
 * (a glob, say) cannot open a "comment" that swallows the imports after it.
 * A quote string ends at its line's end at the latest, so a stray
 * apostrophe in markup costs at most the rest of that line. A `//` comment is
 * only read at a line's start, as before: mid-line, `//` is as likely a regex
 * or a URL fragment.
 * @param {string} src
 */
function stripComments(src) {
  const s = src.replace(/<!--[\s\S]*?-->/g, "");
  let out = "";
  let i = 0;
  let lineStart = true;
  while (i < s.length) {
    const c = s[i];
    if (c === "/" && s[i + 1] === "*") {
      const end = s.indexOf("*/", i + 2);
      const body = s.slice(i, end < 0 ? s.length : end + 2);
      out += body.replace(/[^\n]/g, " ");
      i += body.length;
      continue;
    }
    if (lineStart && c === "/" && s[i + 1] === "/") {
      const end = s.indexOf("\n", i);
      i = end < 0 ? s.length : end;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < s.length && s[j] !== c) {
        if (s[j] === "\\") j++;
        else if (c !== "`" && s[j] === "\n") break;
        j++;
      }
      const lit = s.slice(i, Math.min(j + 1, s.length));
      out += lit;
      i += lit.length;
      lineStart = lit.endsWith("\n");
      continue;
    }
    out += c;
    if (c === "\n") lineStart = true;
    else if (c !== " " && c !== "\t") lineStart = false;
    i++;
  }
  return out;
}

/**
 * Every import a source file makes: static, re-export, side-effect and
 * dynamic. `typeOnly` marks `import type` / `export type … from`. Type-only
 * edges count for the boundary too: core has to compile from its own folder,
 * and a type chain into the server (`AuslageStatusChip` → status-presentation
 * → server/domain) breaks that as surely as a value import.
 * @param {string} src
 * @returns {{ specifier: string; typeOnly: boolean }[]}
 */
export function importsOf(src) {
  const code = stripComments(src);
  /** @type {{ specifier: string; typeOnly: boolean }[]} */
  const out = [];
  const statement =
    /(?:^|[\n;>])\s*(import|export)\s+(type\s+)?(?:[\w*\s{},$]*?\s+from\s+)?["']([^"']+)["']/g;
  for (const m of code.matchAll(statement)) {
    if (m[1] === "export" && !/from\s+["']/.test(m[0])) continue;
    out.push({ specifier: m[3] ?? "", typeOnly: Boolean(m[2]) });
  }
  for (const m of code.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g))
    out.push({ specifier: m[1] ?? "", typeOnly: false });
  return out;
}

/**
 * ESLint rule `aurora/core-boundary`: every import of a shipped core file
 * resolves inside core, unless the allowlist names the edge. It reads the
 * resolved path, so a relative escape is caught like an alias.
 * @type {import("eslint").Rule.RuleModule}
 */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description: "A shipped Aurora core file imports only core and packages.",
    },
    schema: [],
    messages: {
      crossing:
        "Aurora core may not import {{target}}: core compiles from its own folder. Take it as a prop or a context, move it into core (a package file stays in its own package and names another one by its package name), or move this file out of core. The edges still allowed are listed in tests/unit/core-boundary.allowlist.json, which only shrinks.",
    },
  },
  create(context) {
    const fromRel = toRel(context.filename);
    if (!isShippedCore(fromRel)) return {};
    const allowed = loadAllowlist();
    /** @param {{ type: string; value?: unknown } | null | undefined} source */
    const check = (source) => {
      if (!source || source.type !== "Literal") return;
      if (typeof source.value !== "string") return;
      const edge = crossingEdge(fromRel, source.value);
      if (!edge || edge in allowed) return;
      context.report({
        node: /** @type {import("eslint").Rule.Node} */ (
          /** @type {unknown} */ (source)
        ),
        messageId: "crossing",
        data: { target: edge.split(" -> ")[1] ?? edge },
      });
    };
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
    };
  },
};

export const coreBoundaryPlugin = { rules: { "core-boundary": rule } };
