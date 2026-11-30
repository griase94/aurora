import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { aliasTarget } from "../../../scripts/aurora-entries.mjs";
import { moved } from "../../../scripts/codemods/aurora-workspace.mjs";
import { REPO } from "./scan-roots";

/**
 * The import graph of a source tree, for the guards that ask "which way do
 * the imports point" (tests/unit/engines/dependency-direction*.test.ts).
 *
 * ESLint's `no-restricted-imports` only ever sees the specifier string, so a
 * relative path walks past it. This reader resolves every specifier to a real
 * file first: `$lib/…`, `./…` and `../…` alike, `.js` written for a `.ts`
 * file included.
 */
export const ROOT = REPO;
export const LIB = join(ROOT, "src/lib");
/** Aurora's package: the engines and the core live here. */
export const KIT_LIB = join(ROOT, "packages/svelte/src/lib");

/** `$lib/<rest>`: the app's src/lib, or where a moved kit path went. */
const libPath = (rest: string) => {
  const p = `src/lib/${rest}`;
  return join(ROOT, moved(p) ?? p);
};
export const rel = (abs: string) => relative(ROOT, abs);

export function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|svelte)$/.test(name) && !name.endsWith(".d.ts"))
      out.push(p);
  }
  return out;
}

/** Tests, stories and Atlas specimens are not shipped code. */
export const isShipped = (abs: string) =>
  !/\.(test|spec|stories|showcase)\.(ts|svelte)$/.test(abs) &&
  !/\.test\.svelte$/.test(abs) &&
  !abs.endsWith(".bench.ts");

/** Comments out, so prose about an import is never read as one. */
function stripComments(src: string): string {
  return src
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");
}

export interface ImportEdge {
  specifier: string;
  /** `import type` / `export type … from`: erased before runtime. */
  typeOnly: boolean;
}

export function importsOf(src: string): ImportEdge[] {
  const code = stripComments(src);
  const out: ImportEdge[] = [];
  const statement =
    /(?:^|[\n;])\s*(import|export)\s+(type\s+)?(?:[\w*\s{},$]*?\s+from\s+)?["']([^"']+)["']/g;
  for (const m of code.matchAll(statement)) {
    // `export const x = "…"` is not a re-export: only `export … from` counts.
    if (m[1] === "export" && !/from\s+["']/.test(m[0])) continue;
    out.push({ specifier: m[3]!, typeOnly: Boolean(m[2]) });
  }
  for (const m of code.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g))
    out.push({ specifier: m[1]!, typeOnly: false });
  return out;
}

/** The file a specifier names, or null for a package (or a missing file). */
export function resolveSpecifier(
  from: string,
  specifier: string,
): string | null {
  let base: string;
  if (specifier.startsWith("$lib/")) base = libPath(specifier.slice(5));
  else if (specifier === "$lib") base = LIB;
  else if (specifier.startsWith("@aurora/")) {
    const target = aliasTarget(specifier);
    if (target === null) return null;
    base = join(ROOT, target);
  } else if (specifier.startsWith("."))
    base = resolve(dirname(from), specifier);
  else return null;
  const stem = base.replace(/\.js$/, "");
  for (const candidate of [
    base,
    `${stem}.ts`,
    `${stem}.svelte.ts`,
    join(base, "index.ts"),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return base;
}

export type Edge = { to: string | null; edge: ImportEdge };

/** The resolved imports of each file. */
export function edgesOf(files: string[]): Map<string, Edge[]> {
  const out = new Map<string, Edge[]>();
  for (const f of files)
    out.set(
      f,
      importsOf(readFileSync(f, "utf-8")).map((edge) => ({
        to: resolveSpecifier(f, edge.specifier),
        edge,
      })),
    );
  return out;
}

export const under = (dir: string) => (abs: string | null) =>
  abs !== null && abs.startsWith(join(ROOT, dir) + "/");
