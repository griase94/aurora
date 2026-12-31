import { dirname, relative, resolve, sep } from "node:path";
import ts from "typescript";
import { REPO } from "./scan-roots";

/**
 * What a kit file may not say about the application, read by the guard that
 * keeps `packages/**` standing without it (tests/unit/aurora-core-no-app-imports.test.ts).
 * One reader, two callers: that guard, which moves with the kit, and the
 * application's stay-side guard, which adds the private file list.
 */

/** The script blocks of a Svelte file, else the whole source. */
export function scriptsOf(file: string, source: string): string[] {
  if (!file.endsWith(".svelte")) return [source];
  return [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => m[1] ?? "",
  );
}

/** Every module specifier a source imports, re-exports or loads lazily. */
export function importsOf(source: string): string[] {
  return ts
    .preProcessFile(source, true, true)
    .importedFiles.map((f) => f.fileName);
}

/**
 * Handbook and Atlas content (stories, specimens, demos) cites and shows the
 * application's files on purpose, as text; the public-hygiene guard and the
 * docs-app census read those. Their IMPORTS are still checked: a story that
 * imports `$lib/components/product/...` would not build in the kit's own repo.
 */
export const isDocContent = (f: string) =>
  /\.(stories|showcase|demo)\.svelte$/.test(f);

/** Application folders a kit file may not name in a path. */
const APP_FOLDERS =
  "routes\\b|app\\.(css|html)\\b|lib\\/(components\\/(admin|product|layout|charts|auslagen|portal|files|public|forms|pwa)\\b|domain\\b|server\\b|client\\b|mail\\b|themes\\b|data\\b|brand\\b)";
const APP_PATH = new RegExp(`^\\/?src\\/(${APP_FOLDERS})`);
/** The same, anywhere in a path assembled from pieces, when no `packages/` leads it. */
const APP_PATH_ASSEMBLED = new RegExp(`(^|\\/)src\\/(${APP_FOLDERS})`);
/** The application's whole source tree, used as a scan root. */
const APP_ROOT = /^\/?src(\/lib)?\/?$/;
/** A path that starts in the application's `src/` (a glob included). */
const APP_SRC_PATH = /^\/?src\//;
/** The one `src/` path a package may name: its codemod keeps it (aurora-workspace). */
const KEPT_SRC = /^\/?src\/lib\/components\/ui(\/|$)/;
/** The application's other top folders: tooling, static files and the root test folders. */
const APP_TOP = /^\/?(tools|static|tests\/(helpers|e2e|visual))\//;
/** The same, anywhere in a path assembled from pieces. */
const APP_TOP_ASSEMBLED =
  /(^|\/)(tools|static|tests\/(helpers|e2e|visual))(\/|$)/;
/** A piece of a path that names a kit folder: what follows it is the kit's own. */
const KIT_PIECE = /(^|\/)(packages|apps|examples|node_modules)(\/|$)/;
/** Places a relative path may resolve to without being "the application": the roots above the kit. */
const KIT_ANCESTORS = new Set(["", "packages", "apps", "apps/docs"]);

/** A path (repo-relative, forward slashes) that is in the kit, or above it. */
function inTheKit(target: string): boolean {
  return (
    target.startsWith("packages/") ||
    target.startsWith("apps/docs/") ||
    KIT_ANCESTORS.has(target)
  );
}

const repoRel = (file: string, spec: string) =>
  relative(REPO, resolve(REPO, dirname(file), spec))
    .split(sep)
    .join("/");

/** A specifier no package file may import: the app's `$lib`, or a path out of packages/ and apps/docs. */
export function leavesTheKit(file: string, specifier: string): string | null {
  if (specifier === "$lib" || specifier.startsWith("$lib/"))
    return "the application's $lib";
  if (specifier.startsWith(".")) {
    const target = repoRel(file, specifier);
    if (!target.startsWith("packages/") && !target.startsWith("apps/docs/"))
      return `a path outside the kit (${target})`;
  }
  return null;
}

/** The TypeScript source text of a file: a Svelte file's scripts, joined. */
const codeOf = (file: string, source: string) =>
  scriptsOf(file, source).join("\n");

/**
 * Another way a path is judged: by name, for a file that must never reach the
 * public repository. The kit's own guard knows none (it moves, and a list of
 * private file names would move with it); the application's stay-side guard
 * (tests/unit/aurora-split-no-app-paths.test.ts) passes the hygiene list.
 */
export type NeverMoves = (path: string) => boolean;

/** The first argument of `vi.mock(...)` and its kin: a module specifier in a string. */
const MOCK_CALL = /^vi\.(mock|doMock|unmock|doUnmock|importActual)$/;

/**
 * The ways a file can name an application path as a string, read from the
 * syntax tree (so a comment or a string inside a string is not one):
 *  - a literal or glob that starts in the application's `src/` (`src/**`,
 *    `/src/lib/...`), bar the one folder the workspace codemod keeps;
 *  - a literal in the application's `tools/`, `static/` or root test folders;
 *  - a relative literal that resolves, from the file, outside the kit
 *    (a `new URL(...)` that climbs out of `packages/` into the application);
 *  - the pieces of a `join(...)` / `resolve(...)` that together name one
 *    (`join(root, "src", "lib", "domain")`, `join(ROOT, "tools", "x")`);
 *  - a template literal that names one after a variable root
 *    (a `${ROOT}/` template that continues into the application), its head and spans read together;
 *  - the application's whole `src/` or `src/lib` as a scan root;
 *  - a module specifier handed to `vi.mock` and its kin;
 *  - a path `neverMoves` rejects, whole or assembled.
 */
/**
 * The variables the kit's own code names a package root by. A template that
 * continues from one of them into `src/` stays in the package; any other root
 * is judged as the application's, whatever its name says (`appPackageRoot`).
 */
const PACKAGE_ROOTS = new Set([
  "PKG",
  "PKG_DIR",
  "PKG_ROOT",
  "pkgDir",
  "pkgRoot",
  "packageDir",
  "packageRoot",
  "TOKENS_DIR",
  "SVELTE_DIR",
]);

export function appPathsIn(
  file: string,
  source: string,
  neverMoves: NeverMoves = () => false,
): string[] {
  const out: string[] = [];
  const sf = ts.createSourceFile(
    file.endsWith(".svelte") ? `${file}.ts` : file,
    codeOf(file, source),
    ts.ScriptTarget.Latest,
    true,
  );
  const isModuleSpecifier = (n: ts.Node) =>
    ts.isImportDeclaration(n.parent) || ts.isExportDeclaration(n.parent);
  const isMockArg = (n: ts.Node) =>
    ts.isCallExpression(n.parent) &&
    n.parent.arguments[0] === n &&
    MOCK_CALL.test(n.parent.expression.getText(sf));
  const isText = (a: ts.Node): a is ts.StringLiteral =>
    ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a);
  const visit = (n: ts.Node) => {
    if (isText(n) && !isModuleSpecifier(n) && !isMockArg(n)) {
      const lit = n.text;
      if (APP_PATH.test(lit)) out.push(lit);
      else if (APP_SRC_PATH.test(lit) && !KEPT_SRC.test(lit)) out.push(lit);
      else if (APP_TOP.test(lit)) out.push(lit);
      else if (APP_ROOT.test(lit) && ts.isArrayLiteralExpression(n.parent))
        out.push(`${lit} (the application's whole source tree)`);
      else if (lit.startsWith("./") || lit.startsWith("../")) {
        const target = repoRel(file, lit);
        if (!inTheKit(target)) out.push(`${lit} (resolves to ${target})`);
        else if (neverMoves(target)) out.push(`${lit} (resolves to ${target})`);
      } else if (lit.includes("/") && neverMoves(lit.replace(/^\//, "")))
        out.push(`${lit} (never moves)`);
    }
    if (ts.isTemplateExpression(n) && !isModuleSpecifier(n)) {
      // The head and the spans' text, joined: the expressions are unknown, so
      // a path that starts at one is judged by what follows it.
      const text = [n.head.text, ...n.templateSpans.map((x) => x.literal.text)];
      const assembled = text.join("");
      if (!KIT_PIECE.test(assembled)) {
        // A `src/` that follows a variable root is the application's, as the
        // same path in a plain string is, unless the root is a package's own
        // folder (`${PKG}/src/lib/...`).
        const srcAfterRoot = n.templateSpans.some(
          (span) =>
            /^\/?src\//.test(span.literal.text) &&
            !KEPT_SRC.test(span.literal.text) &&
            !PACKAGE_ROOTS.has(span.expression.getText(sf)),
        );
        if (
          APP_PATH_ASSEMBLED.test(assembled) ||
          APP_TOP_ASSEMBLED.test(assembled) ||
          (APP_SRC_PATH.test(n.head.text) && !KEPT_SRC.test(n.head.text)) ||
          srcAfterRoot
        )
          out.push(`${assembled} (a template)`);
        else if (
          assembled.includes("/") &&
          neverMoves(assembled.replace(/^\//, ""))
        )
          out.push(`${assembled} (a template, never moves)`);
      }
    }
    if (
      ts.isCallExpression(n) &&
      MOCK_CALL.test(n.expression.getText(sf)) &&
      n.arguments[0] &&
      isText(n.arguments[0])
    ) {
      const spec = n.arguments[0].text;
      const why = leavesTheKit(file, spec);
      if (why) out.push(`${n.expression.getText(sf)}(${spec}): ${why}`);
      else if (APP_SRC_PATH.test(spec) && !KEPT_SRC.test(spec))
        out.push(`${n.expression.getText(sf)}(${spec})`);
    }
    if (
      ts.isCallExpression(n) &&
      /^(?:path\.)?(?:join|resolve)$/.test(n.expression.getText(sf))
    ) {
      const parts = n.arguments.map((a) => (isText(a) ? a.text : null));
      const literal = parts.filter((p): p is string => p !== null);
      const assembled = literal.join("/");
      // pieces after a `packages` / `apps` / `examples` piece are the kit's
      const firstKit = literal.findIndex((p) => KIT_PIECE.test(p));
      const own = firstKit === -1 ? literal : [];
      if (
        own.some(
          (p) =>
            APP_PATH.test(p) ||
            APP_TOP.test(p) ||
            (APP_SRC_PATH.test(p) && !KEPT_SRC.test(p)),
        )
      ) {
        // a single literal already says so
      } else if (own.length && APP_PATH_ASSEMBLED.test(own.join("/")))
        out.push(`${assembled} (assembled)`);
      else if (own.length && APP_TOP_ASSEMBLED.test(own.join("/")))
        out.push(`${assembled} (assembled)`);
      else if (own.length && neverMoves(own.join("/")))
        out.push(`${assembled} (assembled, never moves)`);
      else if (
        firstKit === -1 &&
        parts.some((p, i) => i > 0 && p !== null && APP_ROOT.test(p))
      )
        out.push(`${assembled} (the application's whole source tree)`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** A folder of the application as a whole piece of a string: `"src"`, `/tools/`, `}static/`. */
const APP_WORD = /["'`/}](src|tools|static|tests)["'`/$]/;
/** A string that starts as `$lib` or as a relative path does (a bare `..` too). */
const SPECIFIER = /["'`]((?:\$lib|\.)[^"'`]*)/g;

/**
 * Whether a source holds any text a finding can come from. Every finding is a
 * string that names one of the folders above, `$lib`, or a relative path out
 * of the kit, so a source without one needs no parsing. Parsing is nearly the
 * whole cost of the scan, and most files hold none. It may say yes too often
 * (a comment counts), never no where the parser would find something.
 */
function mayReachTheApp(file: string, source: string): boolean {
  const code = codeOf(file, source);
  if (APP_WORD.test(code)) return true;
  for (const [, text = ""] of code.matchAll(SPECIFIER))
    if (leavesTheKit(file, text)) return true;
  return false;
}

export function offendersOf(
  file: string,
  source: string,
  neverMoves?: NeverMoves,
): string[] {
  // `neverMoves` judges any path, so with one every source is parsed.
  if (!neverMoves && !mayReachTheApp(file, source)) return [];
  const out: string[] = [];
  for (const spec of scriptsOf(file, source).flatMap(importsOf)) {
    const why = leavesTheKit(file, spec);
    if (why) out.push(`${file} imports ${spec}: ${why}`);
  }
  if (!isDocContent(file))
    for (const lit of appPathsIn(file, source, neverMoves))
      out.push(`${file} names an application path: ${lit}`);
  return out;
}
