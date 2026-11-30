/**
 * What every Aurora entry exports, and where each export is declared.
 *
 * Shared by the import codemod (scripts/codemods/aurora-imports.mjs) and the
 * ESLint rule `aurora/kit-entry`: both need to know, for a binding an app
 * file imports from a kit file, which public entry hands out the same
 * binding. The answer is computed from the source (TypeScript's parser over
 * each entry, following re-exports to the declaring file), never from a
 * hand-kept table, so a new export in an index is picked up by the next run.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";
import { REPO, aliasTarget, publicEntries } from "../aurora-entries.mjs";
import { moved } from "./aurora-workspace.mjs";

/** @param {string} p */
const posix = (p) => p.split("\\").join("/");

/**
 * The script blocks of a file, each with its offset: a .svelte file's
 * `<script>` tags (instance and module), an .mdx file's leading ESM import
 * lines, or the whole of a TS/JS file.
 * @param {string} file repo-relative path
 * @param {string} text
 * @returns {{ code: string, offset: number, module: boolean }[]}
 */
export function scriptBlocks(file, text) {
  if (file.endsWith(".svelte")) {
    const out = [];
    const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
    let m;
    while ((m = re.exec(text))) {
      const attrs = m[1] ?? "";
      const code = m[2] ?? "";
      out.push({
        code,
        offset: m.index + m[0].indexOf(">") + 1,
        module: /\bmodule\b|context=["']module["']/.test(attrs),
      });
    }
    return out;
  }
  if (file.endsWith(".mdx")) {
    const out = [];
    const re =
      /^(?:import|export)\s[^\n]*?(?:\n(?![\n#<]|import\s|export\s)[^\n]*)*/gm;
    let m;
    while ((m = re.exec(text))) {
      if (!/\bfrom\s*["'][^"']+["']|^import\s*["']/.test(m[0])) continue;
      out.push({ code: m[0], offset: m.index, module: true });
    }
    return out;
  }
  return [{ code: text, offset: 0, module: true }];
}

/** @param {string} code */
export function parse(code) {
  return ts.createSourceFile(
    "x.ts",
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
}

/**
 * The repo file a specifier names from a repo-relative file: `$lib/…`,
 * relative paths and `@aurora/*` (through the aliases), with `.js` written
 * for `.ts`, a folder's `index.ts` and `.svelte.ts`. Null for packages,
 * virtual modules and anything that does not exist.
 * @param {string} fromRel
 * @param {string} spec
 * @param {string} [repo]
 */
export function resolveSpec(fromRel, spec, repo = REPO) {
  const clean = spec.split(/[?#]/)[0] ?? spec;
  let base;
  if (clean === "$lib") base = join(repo, "src/lib");
  else if (clean.startsWith("$lib/"))
    base = join(repo, "src/lib", clean.slice(5));
  else if (clean.startsWith(".")) base = resolve(repo, dirname(fromRel), clean);
  else {
    const t = aliasTarget(clean);
    if (t === null) return null;
    base = join(repo, t);
  }
  const found = landOn(base, repo);
  if (found !== null || !(clean.startsWith("$lib/") || clean.startsWith(".")))
    return found;
  // A path into the kit's old place (`$lib/components/ui/…`, `../ui/…`, from
  // a branch older than the workspace move) names the moved file.
  const now = moved(posix(relative(repo, base)));
  return now === null ? null : landOn(join(repo, now), repo);
}

/**
 * The file a path names, as a bundler resolves it: as written, `.js`
 * written for `.ts`, `.svelte.ts`, a folder's index. Null when none exists.
 * @param {string} base absolute
 * @param {string} repo
 */
function landOn(base, repo) {
  const stem = base.replace(/\.js$/, "");
  for (const c of [
    base,
    `${stem}.ts`,
    `${stem}.svelte.ts`,
    `${base}.ts`,
    `${base}.svelte`,
    join(base, "index.ts"),
    join(base, "index.js"),
  ]) {
    if (existsSync(c) && statSync(c).isFile()) return posix(relative(repo, c));
  }
  return null;
}

/**
 * @typedef {{ file: string, name: string }} Origin  where a binding is declared
 * @typedef {{ origin: Origin, type: boolean }} ExportInfo
 */

/**
 * A module's exports, each traced to its declaring file. `default` is a
 * .svelte file's component; `*` marks a namespace re-export.
 * @param {string} repo
 */
export function createExportReader(repo = REPO) {
  /** @type {Map<string, Map<string, ExportInfo>>} */
  const cache = new Map();

  /**
   * @param {string} file repo-relative
   * @returns {Map<string, ExportInfo>}
   */
  function exportsOf(file) {
    const hit = cache.get(file);
    if (hit) return hit;
    /** @type {Map<string, ExportInfo>} */
    const out = new Map();
    cache.set(file, out); // cycles end here
    const abs = join(repo, file);
    if (!existsSync(abs)) return out;
    const text = readFileSync(abs, "utf8");
    if (file.endsWith(".svelte")) {
      out.set("default", { origin: { file, name: "default" }, type: false });
      for (const block of scriptBlocks(file, text)) {
        if (block.module) readStatements(file, parse(block.code), out);
      }
      return out;
    }
    if (!/\.(ts|js|mjs)$/.test(file)) return out;
    readStatements(file, parse(text), out);
    return out;
  }

  /**
   * @param {string} file
   * @param {string} name
   * @returns {ExportInfo | null}
   */
  function originOf(file, name) {
    return exportsOf(file).get(name) ?? null;
  }

  /**
   * @param {string} file
   * @param {ts.SourceFile} sf
   * @param {Map<string, ExportInfo>} out
   */
  function readStatements(file, sf, out) {
    /** @type {Map<string, { spec: string, name: string, type: boolean }>} */
    const imported = new Map();
    for (const st of sf.statements) {
      if (
        ts.isImportDeclaration(st) &&
        ts.isStringLiteral(st.moduleSpecifier)
      ) {
        const spec = st.moduleSpecifier.text;
        const clause = st.importClause;
        if (!clause) continue;
        const declType = !!clause.isTypeOnly;
        if (clause.name)
          imported.set(clause.name.text, {
            spec,
            name: "default",
            type: declType,
          });
        const nb = clause.namedBindings;
        if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements)
            imported.set(el.name.text, {
              spec,
              name: (el.propertyName ?? el.name).text,
              type: declType || el.isTypeOnly,
            });
        } else if (nb && ts.isNamespaceImport(nb)) {
          imported.set(nb.name.text, { spec, name: "*", type: declType });
        }
      }
    }
    /** @param {string} name @param {boolean} type @returns {ExportInfo} */
    const local = (name, type) => ({ origin: { file, name }, type });
    /** @param {string} localName @param {boolean} fallbackType @returns {ExportInfo | null} */
    const viaImport = (localName, fallbackType) => {
      const imp = imported.get(localName);
      if (!imp) return null;
      const target = resolveSpec(file, imp.spec, repo);
      if (!target) return null;
      if (imp.name === "*")
        return { origin: { file: target, name: "*" }, type: imp.type };
      const o = originOf(target, imp.name);
      return o
        ? { origin: o.origin, type: imp.type || o.type || fallbackType }
        : {
            origin: { file: target, name: imp.name },
            type: imp.type || fallbackType,
          };
    };

    for (const st of sf.statements) {
      const mods = ts.canHaveModifiers(st) ? (ts.getModifiers(st) ?? []) : [];
      const exported = mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      const isDefault = mods.some(
        (m) => m.kind === ts.SyntaxKind.DefaultKeyword,
      );
      if (ts.isExportDeclaration(st)) {
        const declType = st.isTypeOnly;
        if (st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)) {
          const target = resolveSpec(file, st.moduleSpecifier.text, repo);
          if (!target) continue;
          const clause = st.exportClause;
          if (!clause) {
            for (const [name, info] of exportsOf(target)) {
              if (name === "default" || out.has(name)) continue;
              out.set(name, {
                origin: info.origin,
                type: info.type || declType,
              });
            }
          } else if (ts.isNamespaceExport(clause)) {
            out.set(clause.name.text, {
              origin: { file: target, name: "*" },
              type: declType,
            });
          } else {
            for (const el of clause.elements) {
              const from = (el.propertyName ?? el.name).text;
              const o = originOf(target, from);
              out.set(el.name.text, {
                origin: o ? o.origin : { file: target, name: from },
                type: declType || el.isTypeOnly || (o?.type ?? false),
              });
            }
          }
        } else if (st.exportClause && ts.isNamedExports(st.exportClause)) {
          for (const el of st.exportClause.elements) {
            const from = (el.propertyName ?? el.name).text;
            const t = declType || el.isTypeOnly;
            out.set(el.name.text, viaImport(from, t) ?? local(from, t));
          }
        }
        continue;
      }
      if (ts.isExportAssignment(st)) {
        out.set("default", local("default", false));
        continue;
      }
      if (!exported) continue;
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations)
          if (ts.isIdentifier(d.name))
            out.set(d.name.text, local(d.name.text, false));
      } else if (
        ts.isFunctionDeclaration(st) ||
        ts.isClassDeclaration(st) ||
        ts.isEnumDeclaration(st)
      ) {
        const name = isDefault ? "default" : st.name?.text;
        if (name) out.set(name, local(name, false));
      } else if (
        ts.isInterfaceDeclaration(st) ||
        ts.isTypeAliasDeclaration(st)
      ) {
        out.set(st.name.text, local(st.name.text, true));
      }
    }
  }

  return { exportsOf, originOf };
}

/** @param {Origin} o */
export const originKey = (o) => `${o.file}#${o.name}`;

/**
 * The public map: for each declaring origin, every entry that hands it out
 * and under which names.
 * @param {string} [repo]
 */
export function buildPublicMap(repo = REPO) {
  const reader = createExportReader(repo);
  const entries = publicEntries(repo);
  /** @type {Map<string, { specifier: string, file: string, names: string[] }[]>} */
  const byOrigin = new Map();
  for (const e of entries) {
    for (const [name, info] of reader.exportsOf(e.file)) {
      const key = originKey(info.origin);
      let list = byOrigin.get(key);
      if (!list) byOrigin.set(key, (list = []));
      let row = list.find((r) => r.specifier === e.specifier);
      if (!row)
        list.push((row = { specifier: e.specifier, file: e.file, names: [] }));
      row.names.push(name);
    }
  }
  return { reader, entries, byOrigin };
}
