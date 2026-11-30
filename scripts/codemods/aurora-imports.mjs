#!/usr/bin/env node
/**
 * The one-pass import codemod to Aurora's package specifiers.
 *
 *   node scripts/codemods/aurora-imports.mjs            dry run: what would change, what cannot
 *   node scripts/codemods/aurora-imports.mjs --write    rewrite the files
 *   node scripts/codemods/aurora-imports.mjs --check    exit 1 when anything is left to rewrite or report
 *   node scripts/codemods/aurora-imports.mjs [--write] <paths…>   only these files or folders
 *
 * Every import an app file makes of a kit file (`$lib/components/ui/…`, the
 * engines, the locale packs, the SvelteKit adapter, utils, a11y, motion,
 * actions; by `$lib` or by relative path) becomes an import of the public
 * entry that hands out the same binding, found by tracing each entry's
 * exports to the declaring file (scripts/codemods/aurora-exports.mjs):
 *
 *   import DateField from '$lib/components/ui/date-field/DateField.svelte';
 *   import { formatMoney } from '$lib/components/ui/money/money.svelte';
 *   import { Button } from '$lib/components/ui/button/index.js';
 * →
 *   import { DateField } from '@aurora/svelte/date-field';
 *   import { formatMoney } from '@aurora/svelte/money-display';
 *   import { Button } from '@aurora/svelte/button';
 *
 * A default import of a component becomes a named import (aliased when the
 * local name differs); bindings from several entries split into one import
 * per entry; imports of one entry in one script block merge. Static imports,
 * re-exports, `import()` with a destructured or entry target and
 * `typeof import()` types are rewritten. Anything else that reaches a kit
 * file (a binding no entry exports, a namespace import of a deep file, a
 * side-effect import, `vi.mock` of a deep file) is left as it is and
 * reported, so a rerun after merging main shows exactly what needs a hand.
 *
 * Kit-internal imports (inside the core roots of
 * scripts/lint/core-boundary.mjs) and the kit site (`src/lib/kit`) are not
 * touched: they stay `$lib` or relative. Rerunning is safe: a migrated file
 * produces no edit.
 *
 * The story `importLine` strings and `IMPORT_LINE` constants the kit index
 * reads (scripts/kit-index.ts) are import lines too, written for app code to
 * copy: they get the same rewrite, in every story, kit stories included.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";
import {
  FAMILY_ROOT,
  REPO,
  SVELTE_PKG,
  underEntryRoot,
} from "../aurora-entries.mjs";
import { isCore } from "../lint/core-boundary.mjs";
import {
  buildPublicMap,
  originKey,
  parse,
  resolveSpec,
  scriptBlocks,
} from "./aurora-exports.mjs";

const EXT = /\.(ts|js|mjs|mts|svelte|mdx)$/;

/** Where app code lives: the files this codemod reads by default. */
export const APP_ROOTS = ["src", "tests", "tools/aurora-studio", ".storybook"];

/**
 * Paths inside APP_ROOTS that are not app code. The kit site is Aurora's own
 * docs app (it moves with the kit); a ref server's `.refs` are extracted git
 * copies of src/lib; generated files are regenerated. Aurora's packages
 * (`packages/`) are core, outside APP_ROOTS.
 * @param {string} rel
 */
export function isSkipped(rel) {
  return (
    isCore(rel) ||
    underEntryRoot(rel) ||
    rel.startsWith("src/lib/kit/") ||
    rel.startsWith("tools/aurora-studio/.refs/") ||
    /(^|\/)generated\//.test(rel) ||
    rel.endsWith(".d.ts")
  );
}

/** Names a family index hands out for a part, not for a whole component. */
const GENERIC = new Set([
  "Root",
  "Content",
  "Trigger",
  "Title",
  "Description",
  "Header",
  "Footer",
  "Overlay",
  "Portal",
  "Close",
  "Item",
  "Label",
  "Separator",
  "Props",
]);

/**
 * @param {ReturnType<typeof buildPublicMap>} map
 */
export function createRewriter(map) {
  const { reader, entries, byOrigin } = map;
  const entryByFile = new Map(entries.map((e) => [e.file, e]));
  /** Files some entry hands out a binding of: these count as kit files too. */
  const originFiles = new Set(
    [...byOrigin.keys()].map((k) => k.slice(0, k.lastIndexOf("#"))),
  );
  /** @param {string} rel */
  const isKitFile = (rel) => underEntryRoot(rel) || originFiles.has(rel);

  /**
   * The entry and exported name for one imported binding, or null.
   * @param {string} target the file the import names
   * @param {string} imported the name imported from it (`default` for a component)
   * @param {string} localName
   */
  function pick(target, imported, localName) {
    const info = reader.originOf(target, imported);
    const origin = info ? info.origin : { file: target, name: imported };
    const rows = byOrigin.get(originKey(origin));
    if (!rows || rows.length === 0) return null;
    /** @param {string} f */
    const dirOf = (f) =>
      f.endsWith("/index.ts") ? dirname(f) : f.replace(/\.\w+$/, "");
    /** @param {string} file @param {{ file: string }} row */
    const within = (file, row) =>
      file === row.file || file.startsWith(`${dirOf(row.file)}/`);
    /** @param {{ file: string }} row */
    const depth = (row) => dirOf(row.file).length;
    const own = entryByFile.get(target);
    const row =
      (own &&
        rows.find(
          (r) => r.specifier === own.specifier && r.names.includes(imported),
        )) ||
      rows.find((r) => r.file === origin.file) ||
      rows
        .filter((r) => within(origin.file, r))
        .sort((a, b) => depth(b) - depth(a))[0] ||
      rows
        .filter((r) => within(target, r))
        .sort((a, b) => depth(b) - depth(a))[0] ||
      [...rows].sort((a, b) => a.specifier.localeCompare(b.specifier))[0];
    if (!row) return null;
    const names = row.names;
    const name =
      (imported !== "default" && names.includes(imported) && imported) ||
      (names.includes(localName) && localName) ||
      [...names].sort(
        (a, b) =>
          Number(GENERIC.has(a)) - Number(GENERIC.has(b)) ||
          Number(a === "default") - Number(b === "default") ||
          b.length - a.length,
      )[0];
    if (!name || name === "default") return null;
    return { specifier: row.specifier, name, type: info?.type ?? false };
  }

  return { pick, isKitFile, entryByFile, exportsOf: reader.exportsOf };
}

/**
 * The public specifier of a family stylesheet, or null.
 * @param {string} target repo-relative
 */
export function cssSubpath(target) {
  const m = new RegExp(`^${FAMILY_ROOT}/([^_/][^/]*)/([^/]+\\.css)$`).exec(
    target,
  );
  return m ? `${SVELTE_PKG}/${m[1]}/${m[2]}` : null;
}

/**
 * @typedef {{ imported: string, local: string, type: boolean }} Binding
 * @typedef {{ kind: "import", specifier: string, declType: boolean, bindings: Binding[], namespace?: string, quote: string, semi: boolean }} ImportStmt
 * @typedef {{ file: string, line: number, spec: string, why: string }} Leftover
 */

/**
 * @param {ImportStmt} s
 * @param {string} indent
 * @param {string} unit
 * @param {boolean} trailingComma Prettier's style for TS; the hand-kept
 *   .svelte files write none
 */
function printImport(s, indent, unit, trailingComma = true) {
  const q = s.quote;
  const end = s.semi ? ";" : "";
  const head = s.declType ? "import type" : "import";
  if (s.namespace)
    return `${head} * as ${s.namespace} from ${q}${s.specifier}${q}${end}`;
  const parts = s.bindings.map((b) => {
    const t = b.type && !s.declType ? "type " : "";
    return b.imported === b.local
      ? `${t}${b.local}`
      : `${t}${b.imported} as ${b.local}`;
  });
  const one = `${head} { ${parts.join(", ")} } from ${q}${s.specifier}${q}${end}`;
  if (indent.length + one.length <= 100) return one;
  const comma = trailingComma ? "," : "";
  const lines = parts.map(
    (p, i) => `${indent}${unit}${p}${i < parts.length - 1 ? "," : comma}`,
  );
  return `${head} {\n${lines.join("\n")}\n${indent}} from ${q}${s.specifier}${q}${end}`;
}

/**
 * Rewrite one file's text. Returns the new text and what was left.
 * @param {string} rel repo-relative path
 * @param {string} text
 * @param {ReturnType<typeof createRewriter>} rw
 * @returns {{ text: string, leftovers: Leftover[], changed: number }}
 */
export function rewriteFile(rel, text, rw) {
  /** @type {{ start: number, end: number, text: string }[]} */
  const edits = [];
  /** @type {Leftover[]} */
  const leftovers = [];
  let changed = 0;
  /** @param {number} pos */
  const lineOf = (pos) => text.slice(0, pos).split("\n").length;
  const svelteFile = rel.endsWith(".svelte");
  const unit = svelteFile && /\n\t/.test(text) ? "\t" : "  ";

  for (const block of scriptBlocks(rel, text)) {
    const sf = parse(block.code);
    /** @param {number} pos */
    const at = (pos) => block.offset + pos;
    /** @param {ts.Node} node */
    const indentOf = (node) => {
      const start = at(node.getStart(sf));
      const lineStart = text.lastIndexOf("\n", start - 1) + 1;
      const pre = text.slice(lineStart, start);
      return /^[ \t]*$/.test(pre) ? pre : "";
    };
    /** @param {ts.Node} node @param {string} spec @param {string} why */
    const leftover = (node, spec, why) =>
      leftovers.push({
        file: rel,
        line: lineOf(at(node.getStart(sf))),
        spec,
        why,
      });
    /** @param {string} spec */
    const kitTarget = (spec) => {
      if (spec.startsWith("@aurora/")) return null;
      const target = resolveSpec(rel, spec);
      return target && rw.isKitFile(target) ? target : null;
    };

    /** Merge groups: specifier + declType → the first statement's slot. */
    /** @type {Map<string, { stmt: ImportStmt, node: ts.Node, indent: string, dirty?: boolean }>} */
    const groups = new Map();
    /** Statements whose text is regenerated: node → statements. */
    /** @type {{ node: ts.Node, stmts: ImportStmt[], indent: string }[]} */
    const replaced = [];

    /** @param {ImportStmt} stmt @param {ts.Node} node @param {string} indent */
    const addGroup = (stmt, node, indent) => {
      if (stmt.namespace) return false;
      const key = `${stmt.specifier}\0${stmt.declType}`;
      const g = groups.get(key);
      if (!g) {
        groups.set(key, { stmt, node, indent });
        return false;
      }
      for (const b of stmt.bindings)
        if (!g.stmt.bindings.some((x) => x.local === b.local))
          g.stmt.bindings.push(b);
      g.dirty = true;
      return true;
    };

    for (const st of sf.statements) {
      if (
        ts.isImportDeclaration(st) &&
        ts.isStringLiteral(st.moduleSpecifier)
      ) {
        const spec = st.moduleSpecifier.text;
        const quote = st.moduleSpecifier.getText(sf)[0] ?? '"';
        const semi = st.getText(sf).trimEnd().endsWith(";");
        const clause = st.importClause;
        const indent = indentOf(st);
        if (spec.startsWith("@aurora/")) {
          // Already migrated: take part in merging only.
          if (
            clause &&
            !clause.name &&
            clause.namedBindings &&
            ts.isNamedImports(clause.namedBindings)
          ) {
            /** @type {ImportStmt} */
            const stmt = {
              kind: "import",
              specifier: spec,
              declType: !!clause.isTypeOnly,
              bindings: clause.namedBindings.elements.map((el) => ({
                imported: (el.propertyName ?? el.name).text,
                local: el.name.text,
                type: el.isTypeOnly,
              })),
              quote,
              semi,
            };
            if (addGroup(stmt, st, indent))
              replaced.push({ node: st, stmts: [], indent });
          }
          continue;
        }
        const target = kitTarget(spec);
        if (!target) continue;
        if (!clause) {
          // A family's own stylesheet, worn by an element the app renders
          // itself (MemberMatrix's context menu wears the menu rows):
          // `@aurora/svelte/<family>/<file>.css`.
          const css = cssSubpath(target);
          if (css) {
            edits.push({
              start: at(st.moduleSpecifier.getStart(sf)),
              end: at(st.moduleSpecifier.getEnd()),
              text: `${quote}${css}${quote}`,
            });
            changed++;
          } else leftover(st, spec, "side-effect import of a kit file");
          continue;
        }
        const declType = !!clause.isTypeOnly;
        const nb = clause.namedBindings;
        if (nb && ts.isNamespaceImport(nb)) {
          const own = rw.entryByFile.get(target);
          if (!own || clause.name) {
            leftover(
              st,
              spec,
              "namespace import of a file that is not an entry",
            );
            continue;
          }
          replaced.push({
            node: st,
            indent,
            stmts: [
              {
                kind: "import",
                specifier: own.specifier,
                declType,
                bindings: [],
                namespace: nb.name.text,
                quote,
                semi,
              },
            ],
          });
          continue;
        }
        /** @type {{ imported: string, local: string, type: boolean }[]} */
        const wanted = [];
        if (clause.name)
          wanted.push({
            imported: "default",
            local: clause.name.text,
            type: false,
          });
        if (nb && ts.isNamedImports(nb))
          for (const el of nb.elements)
            wanted.push({
              imported: (el.propertyName ?? el.name).text,
              local: el.name.text,
              type: el.isTypeOnly,
            });
        /** @type {Map<string, Binding[]>} */
        const bySpec = new Map();
        const missing = [];
        for (const w of wanted) {
          const p = rw.pick(target, w.imported, w.local);
          if (!p) {
            missing.push(
              w.imported === "default" ? `default (${w.local})` : w.imported,
            );
            continue;
          }
          const list = bySpec.get(p.specifier) ?? [];
          list.push({ imported: p.name, local: w.local, type: w.type });
          bySpec.set(p.specifier, list);
        }
        if (missing.length) {
          // A core file outside the entry roots (styles, mail, themes) is
          // only rewritten when every name has an entry; otherwise it stays.
          if (underEntryRoot(target))
            leftover(st, spec, `not public: ${missing.join(", ")}`);
          continue;
        }
        const stmts = [...bySpec].map(([specifier, bindings]) => ({
          kind: /** @type {const} */ ("import"),
          specifier,
          declType,
          bindings,
          quote,
          semi,
        }));
        const kept = stmts.filter((s) => !addGroup(s, st, indent));
        replaced.push({ node: st, stmts: kept, indent });
        changed++;
        continue;
      }

      if (
        ts.isExportDeclaration(st) &&
        st.moduleSpecifier &&
        ts.isStringLiteral(st.moduleSpecifier)
      ) {
        const spec = st.moduleSpecifier.text;
        const target = kitTarget(spec);
        if (!target) continue;
        const own = rw.entryByFile.get(target);
        const q = st.moduleSpecifier.getText(sf)[0] ?? '"';
        if (
          own &&
          (!st.exportClause || ts.isNamespaceExport(st.exportClause))
        ) {
          edits.push({
            start: at(st.moduleSpecifier.getStart(sf)),
            end: at(st.moduleSpecifier.getEnd()),
            text: `${q}${own.specifier}${q}`,
          });
          changed++;
          continue;
        }
        if (st.exportClause && !ts.isNamedExports(st.exportClause)) {
          leftover(st, spec, "export * as from a file that is not an entry");
          continue;
        }
        // `export * from` a deep file: the file's names, spelled out, so the
        // re-export keeps exactly the surface it had.
        const elements = st.exportClause
          ? st.exportClause.elements.map((el) => ({
              from: (el.propertyName ?? el.name).text,
              as: el.name.text,
              type: el.isTypeOnly,
            }))
          : [...rw.exportsOf(target)]
              .filter(([n]) => n !== "default")
              .map(([n, info]) => ({ from: n, as: n, type: info.type }));
        const els = elements.map((el) => ({
          ...el,
          p: rw.pick(target, el.from, el.as),
        }));
        const miss = els.filter((e) => !e.p);
        if (miss.length) {
          if (underEntryRoot(target))
            leftover(
              st,
              spec,
              `not public: ${miss.map((e) => e.from).join(", ")}`,
            );
          continue;
        }
        /** @type {Map<string, string[]>} */
        const bySpec = new Map();
        for (const e of els) {
          if (!e.p) continue;
          const list = bySpec.get(e.p.specifier) ?? [];
          const t = e.type ? "type " : "";
          list.push(
            e.p.name === e.as ? `${t}${e.as}` : `${t}${e.p.name} as ${e.as}`,
          );
          bySpec.set(e.p.specifier, list);
        }
        const head = st.isTypeOnly ? "export type" : "export";
        const semi = st.getText(sf).trimEnd().endsWith(";") ? ";" : "";
        const indent = indentOf(st);
        edits.push({
          start: at(st.getStart(sf)),
          end: at(st.getEnd()),
          text: [...bySpec]
            .map(
              ([s, parts]) =>
                `${head} { ${parts.join(", ")} } from ${q}${s}${q}${semi}`,
            )
            .join(`\n${indent}`),
        });
        changed++;
      }
    }

    // Dynamic imports and `typeof import()` anywhere in the block.
    /** @param {ts.Node} node */
    const visit = (node) => {
      if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        dynamicImport(node, node.arguments[0]);
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteral(node.argument.literal)
      ) {
        typeImport(node, node.argument.literal);
      } else if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression) &&
        node.expression.expression.text === "vi" &&
        /^(mock|doMock|importActual|importMock|unmock)$/.test(
          node.expression.name.text,
        ) &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        const spec = node.arguments[0].text;
        const target = kitTarget(spec);
        if (target) {
          const own = rw.entryByFile.get(target);
          if (own) {
            const q = node.arguments[0].getText(sf)[0];
            edits.push({
              start: at(node.arguments[0].getStart(sf)),
              end: at(node.arguments[0].getEnd()),
              text: `${q}${own.specifier}${q}`,
            });
            changed++;
          } else
            leftover(
              node,
              spec,
              `vi.${node.expression.name.text} of a file that is not an entry`,
            );
        }
      }
      ts.forEachChild(node, visit);
    };

    /** @param {ts.CallExpression} call @param {ts.StringLiteral} lit */
    function dynamicImport(call, lit) {
      const spec = lit.text;
      const target = kitTarget(spec);
      if (!target) return;
      const q = lit.getText(sf)[0];
      /** @param {string} s */
      const replace = (s) => {
        edits.push({
          start: at(lit.getStart(sf)),
          end: at(lit.getEnd()),
          text: `${q}${s}${q}`,
        });
        changed++;
      };
      const own = rw.entryByFile.get(target);
      if (own) return replace(own.specifier);
      // `const { a, b } = await import("…")`: the names say which entry.
      let p = call.parent;
      if (p && ts.isAwaitExpression(p)) p = p.parent;
      if (
        p &&
        ts.isVariableDeclaration(p) &&
        ts.isObjectBindingPattern(p.name)
      ) {
        const picks = p.name.elements.map((el) => {
          const name =
            el.propertyName && ts.isIdentifier(el.propertyName)
              ? el.propertyName
              : el.name;
          if (!ts.isIdentifier(name)) return null;
          const hit = rw.pick(target, name.text, name.text);
          return hit && hit.name === name.text ? hit : null;
        });
        const specs = [...new Set(picks.map((x) => x?.specifier))];
        if (picks.every(Boolean) && specs.length === 1 && specs[0])
          return replace(specs[0]);
      }
      leftover(call, spec, "import() of a file that is not an entry");
    }

    /** @param {ts.ImportTypeNode} node @param {ts.StringLiteral} lit */
    function typeImport(node, lit) {
      const spec = lit.text;
      const target = kitTarget(spec);
      if (!target) return;
      const q = lit.getText(sf)[0];
      const own = rw.entryByFile.get(target);
      if (own) {
        edits.push({
          start: at(lit.getStart(sf)),
          end: at(lit.getEnd()),
          text: `${q}${own.specifier}${q}`,
        });
        changed++;
        return;
      }
      const first =
        node.qualifier &&
        (ts.isIdentifier(node.qualifier)
          ? node.qualifier
          : node.qualifier.left);
      const hit =
        first && ts.isIdentifier(first)
          ? rw.pick(target, first.text, first.text)
          : null;
      if (hit && first && ts.isIdentifier(first) && hit.name === first.text) {
        edits.push({
          start: at(lit.getStart(sf)),
          end: at(lit.getEnd()),
          text: `${q}${hit.specifier}${q}`,
        });
        changed++;
        return;
      }
      leftover(node, spec, "typeof import() of a file that is not an entry");
    }

    ts.forEachChild(sf, visit);

    // Print the regenerated statements; merged-away ones lose their line.
    for (const r of replaced) {
      const start = at(r.node.getStart(sf));
      let end = at(r.node.getEnd());
      const stmts = r.stmts.map((s) => {
        const g = groups.get(`${s.specifier}\0${s.declType}`);
        return g && g.node === r.node ? g.stmt : s;
      });
      if (stmts.length === 0) {
        const lineStart = text.lastIndexOf("\n", start - 1) + 1;
        const nl = text.indexOf("\n", end);
        const s0 = /^[ \t]*$/.test(text.slice(lineStart, start))
          ? lineStart
          : start;
        const e0 =
          nl >= 0 && /^[ \t]*$/.test(text.slice(end, nl)) ? nl + 1 : end;
        edits.push({ start: s0, end: e0, text: "" });
        continue;
      }
      edits.push({
        start,
        end,
        text: stmts
          .map((s) => printImport(s, r.indent, unit, !svelteFile))
          .join(`\n${r.indent}`),
      });
    }
    // A merged-into statement that was not itself rewritten (an existing
    // @aurora import that gained bindings) is reprinted in place.
    for (const g of groups.values()) {
      if (!g.dirty || replaced.some((r) => r.node === g.node)) continue;
      edits.push({
        start: at(g.node.getStart(sf)),
        end: at(g.node.getEnd()),
        text: printImport(g.stmt, g.indent, unit, !svelteFile),
      });
    }
  }

  if (/\.stories\.svelte$/.test(rel))
    changed += rewriteImportLines(rel, text, rw, edits, leftovers);

  edits.sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of edits)
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return {
    text: out,
    leftovers,
    changed: edits.length ? changed || edits.length : 0,
  };
}

/**
 * The docs import lines of a story (`importLine=…` and `IMPORT_LINE = …`):
 * rewritten like code, printed with double quotes, attribute form as
 * `importLine={'…'}` so the line never needs an HTML entity.
 */
/**
 * @param {string} rel
 * @param {string} text
 * @param {ReturnType<typeof createRewriter>} rw
 * @param {{ start: number, end: number, text: string }[]} edits
 * @param {Leftover[]} leftovers
 */
function rewriteImportLines(rel, text, rw, edits, leftovers) {
  let n = 0;
  const forms = [
    /\bimportLine=\{\s*(['"`])(import\s[^'"`]*?(?:"[^"]*"|'[^']*')[^'"`]*?)\1\s*\}/g,
    /\bimportLine="(import\s[^"]*?)"/g,
    /\bIMPORT_LINE\s*=\s*(['"`])(import\s[\s\S]*?)\1/g,
  ];
  for (const re of forms) {
    let m;
    while ((m = re.exec(text))) {
      const attrForm = m.length === 2;
      const raw = (attrForm ? m[1] : m[2]) ?? "";
      const line = raw
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
      const next = rewriteLine(rel, line, rw);
      if (next === null) {
        const spec = /from\s*["']([^"']+)["']/.exec(line)?.[1] ?? line;
        if (/components\/ui|engines\//.test(spec))
          leftovers.push({
            file: rel,
            line: text.slice(0, m.index).split("\n").length,
            spec,
            why: "importLine names no public entry",
          });
        continue;
      }
      if (next === line) continue;
      const start = m.index;
      const end = m.index + m[0].length;
      let replacement;
      if (attrForm || m[0].startsWith("importLine={")) {
        replacement = `importLine={'${next}'}`;
      } else {
        const q = m[1] ?? '"';
        replacement = m[0].slice(0, m[0].indexOf(q)) + q + next + q;
      }
      if (replacement !== m[0]) {
        edits.push({ start, end, text: replacement });
        n++;
      }
    }
  }
  return n;
}

/**
 * One import line as text, rewritten to its entry; the same line when it
 * already names one or names no kit file; null when it names a kit file no
 * entry serves.
 */
/**
 * @param {string} rel
 * @param {string} line
 * @param {ReturnType<typeof createRewriter>} rw
 * @returns {string | null}
 */
export function rewriteLine(rel, line, rw) {
  const sf = parse(line);
  const st = sf.statements[0];
  if (
    !st ||
    !ts.isImportDeclaration(st) ||
    !ts.isStringLiteral(st.moduleSpecifier)
  )
    return line;
  const spec = st.moduleSpecifier.text;
  if (spec.startsWith("@aurora/")) return line;
  // A story's line is written as if from app code: `$lib` paths.
  const target = resolveSpec(rel, spec);
  if (!target || !rw.isKitFile(target)) return line;
  const clause = st.importClause;
  if (!clause) return null;
  const wanted = [];
  if (clause.name)
    wanted.push({ imported: "default", local: clause.name.text, type: false });
  const nb = clause.namedBindings;
  if (nb && ts.isNamespaceImport(nb)) {
    const own = rw.entryByFile.get(target);
    return own ? `import * as ${nb.name.text} from "${own.specifier}";` : null;
  }
  if (nb && ts.isNamedImports(nb))
    for (const el of nb.elements)
      wanted.push({
        imported: (el.propertyName ?? el.name).text,
        local: el.name.text,
        type: el.isTypeOnly,
      });
  const by = new Map();
  for (const w of wanted) {
    const p = rw.pick(target, w.imported, w.local);
    if (!p) return null;
    const list = by.get(p.specifier) ?? [];
    list.push(p.name === w.local ? w.local : `${p.name} as ${w.local}`);
    by.set(p.specifier, list);
  }
  return [...by]
    .map(
      ([s, parts]) =>
        `import${clause.isTypeOnly ? " type" : ""} { ${parts.join(", ")} } from "${s}";`,
    )
    .join(" ");
}

/**
 * Only the docs import lines of a story, for the kit's own stories.
 * @param {string} rel
 * @param {string} text
 * @param {ReturnType<typeof createRewriter>} rw
 */
export function rewriteStoryLines(rel, text, rw) {
  /** @type {{ start: number, end: number, text: string }[]} */
  const edits = [];
  /** @type {Leftover[]} */
  const leftovers = [];
  rewriteImportLines(rel, text, rw, edits, leftovers);
  edits.sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of edits)
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return { text: out, leftovers };
}

/** Every story under the given paths, kit stories included. */
/** @param {string[]} paths */
function storyFiles(paths) {
  const out = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", ...paths],
    { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  return out
    .split("\n")
    .filter(
      (f) => f.endsWith(".stories.svelte") && !f.startsWith("src/lib/kit/"),
    );
}

/** The default file set: app files under APP_ROOTS, tracked or new. */
export function appFiles(paths = APP_ROOTS) {
  const out = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", ...paths],
    { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  return out.split("\n").filter((f) => f && EXT.test(f) && !isSkipped(f));
}

function main() {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const check = args.includes("--check");
  const json = args.includes("--json");
  const paths = args.filter((a) => !a.startsWith("--"));
  const files = appFiles(paths.length ? paths : APP_ROOTS);
  const rw = createRewriter(buildPublicMap(REPO));
  let filesChanged = 0;
  /** @type {Leftover[]} */
  const leftovers = [];
  const changedFiles = [];
  for (const rel of files) {
    const abs = join(REPO, rel);
    const text = readFileSync(abs, "utf8");
    if (!/\bimport\b|\bexport\b/.test(text)) continue;
    const r = rewriteFile(rel, text, rw);
    leftovers.push(...r.leftovers);
    if (r.text !== text) {
      filesChanged++;
      changedFiles.push(rel);
      if (write) writeFileSync(abs, r.text);
    }
  }
  // The kit's own stories: only their docs import lines, which app code copies.
  for (const rel of storyFiles(
    paths.length ? paths : ["src/lib", "packages/svelte/src/lib"],
  )) {
    if (!isSkipped(rel)) continue; // app stories went through rewriteFile
    const abs = join(REPO, rel);
    const text = readFileSync(abs, "utf8");
    const r = rewriteStoryLines(rel, text, rw);
    leftovers.push(...r.leftovers);
    if (r.text !== text) {
      filesChanged++;
      changedFiles.push(rel);
      if (write) writeFileSync(abs, r.text);
    }
  }
  if (json) {
    process.stdout.write(
      `${JSON.stringify({ changed: changedFiles, leftovers }, null, 2)}\n`,
    );
  } else {
    for (const l of leftovers)
      console.log(`left  ${l.file}:${l.line}  ${l.spec}  (${l.why})`);
    console.log(
      `${write ? "rewrote" : "would rewrite"} ${filesChanged} file(s); ${leftovers.length} import(s) left for a hand`,
    );
  }
  if (check && (filesChanged > 0 || leftovers.length > 0)) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
