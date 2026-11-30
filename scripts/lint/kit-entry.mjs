/**
 * ESLint rule `aurora/kit-entry`: app code reaches Aurora only
 * through its package specifiers (scripts/aurora-entries.mjs).
 *
 * In an app file (anything outside the core roots and the kit site):
 *  - an `@aurora/*` specifier must name a public entry
 *    (`@aurora/svelte/<family>`, a named subpath such as `/query` or
 *    `/locales/de`, a family stylesheet `@aurora/svelte/<family>/<file>.css`,
 *    or an entry of `@aurora/tokens`); a deep path or a `.svelte` file is an
 *    error;
 *  - a `$lib` or relative import that lands in a kit file is an error. When
 *    an entry hands out every imported binding, the message names it (the
 *    codemod rewrites it: `node scripts/codemods/aurora-imports.mjs --write`).
 *    When it does not, the binding is internal to the kit. Tooling may still
 *    reach it by path: tests, stories, Atlas specimens, demos, the
 *    app's tools and `apps/docs/.storybook` exercise the kit's insides on
 *    purpose. Shipped
 *    app code may not.
 *
 * In a package file the reverse holds: imports inside the package stay
 * relative, never its own `@aurora/*` name, so a package never depends on
 * its own published name; the other package is named by its entries, as
 * app code names them (core-boundary keeps each file inside its package).
 *
 * The kit site (`apps/docs/src/lib/kit`) is Aurora's own docs app and moves with the
 * kit; it is not checked here.
 */
import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import {
  REPO,
  SVELTE_PKG,
  TOKENS_ENTRIES,
  TOKENS_PKG,
  aliasTarget,
  underEntryRoot,
} from "../aurora-entries.mjs";
import { buildPublicMap, resolveSpec } from "../codemods/aurora-exports.mjs";
import { createRewriter, cssSubpath } from "../codemods/aurora-imports.mjs";
import { packageOf } from "./core-boundary.mjs";

/** @param {string} p */
const posix = (p) => p.split("\\").join("/");

/** @type {ReturnType<typeof createRewriter> | null} */
let rewriter = null;
/** @type {Set<string> | null} */
let specifiers = null;
const rw = () => (rewriter ??= createRewriter(buildPublicMap(REPO)));
const entrySpecifiers = () =>
  (specifiers ??= new Set(
    [...rw().entryByFile.values()].map((e) => e.specifier),
  ));

/**
 * Where a file stands: core (a file of one of Aurora's packages), the kit
 * site (unchecked), tooling (may reach kit internals), or shipped app code.
 * The mail layer and its theme are core by the boundary rule but live in
 * the app: they reach the packages through entries like app code.
 * @param {string} rel
 * @returns {"core" | "site" | "tooling" | "app"}
 */
export function standing(rel) {
  if (packageOf(rel)) return "core";
  if (rel.startsWith("apps/docs/src/lib/kit/")) return "site";
  if (
    rel.startsWith("tests/") ||
    rel.startsWith("tools/aurora-studio/") ||
    rel.startsWith("apps/docs/.storybook/") ||
    rel.startsWith("scripts/") ||
    /\.(test|spec|stories|showcase|demo)\.(ts|js|svelte)$/.test(rel) ||
    /\.test\.(fixtures|helpers?)\.ts$/.test(rel)
  )
    return "tooling";
  return "app";
}

/**
 * Whether a package file names its own package (`@aurora/svelte/…` inside
 * packages/svelte): the other package is a dependency, its own name is not.
 * @param {string} rel
 * @param {string} spec
 */
function ownName(rel, spec) {
  const pkg = packageOf(rel)?.startsWith("packages/tokens/")
    ? TOKENS_PKG
    : SVELTE_PKG;
  return spec === pkg || spec.startsWith(`${pkg}/`);
}

/**
 * Whether an `@aurora/*` specifier names something public.
 * @param {string} spec
 */
export function isPublicSpecifier(spec) {
  if (entrySpecifiers().has(spec)) return true;
  if (spec.startsWith(`${TOKENS_PKG}/`) || spec === TOKENS_PKG)
    return spec in TOKENS_ENTRIES;
  if (spec.startsWith(`${SVELTE_PKG}/`) && spec.endsWith(".css")) {
    const t = aliasTarget(spec);
    return Boolean(t && cssSubpath(t) === spec && existsSync(join(REPO, t)));
  }
  return false;
}

/**
 * @typedef {{ imported: string, local: string }} Wanted
 */

/** @type {import("eslint").Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "App code imports Aurora through its package entries (@aurora/svelte/<family>).",
    },
    schema: [],
    messages: {
      deepAurora:
        "`{{spec}}` is not an Aurora entry. Import from `@aurora/svelte/<family>` (or a named subpath such as `/query`, `/locales/de`); deep paths and .svelte files are not part of the package.",
      selfName:
        "Aurora core imports itself by `$lib` or a relative path, never by its package name `{{spec}}`.",
      useEntry:
        "Import from `{{entry}}` instead of `{{spec}}` (node scripts/codemods/aurora-imports.mjs --write rewrites it).",
      internal:
        "`{{spec}}` is internal to Aurora{{names}}: app code uses the package entries only. Export it from its family's index.ts if it is public API, or keep the code that needs it in the kit.",
    },
  },
  create(context) {
    const rel = posix(relative(REPO, context.filename));
    const where = standing(rel);
    if (where === "site") return {};

    /**
     * @param {import("eslint").Rule.Node} node
     * @param {string} spec
     * @param {Wanted[] | null} wanted null: the module as a whole
     * @param {boolean} sideEffect
     */
    const check = (node, spec, wanted, sideEffect = false) => {
      if (spec.startsWith("@aurora/")) {
        if (where === "core" && ownName(rel, spec)) {
          context.report({ node, messageId: "selfName", data: { spec } });
        } else if (!isPublicSpecifier(spec)) {
          context.report({ node, messageId: "deepAurora", data: { spec } });
        }
        return;
      }
      if (where === "core") return;
      const target = resolveSpec(rel, spec);
      if (!target || !rw().isKitFile(target)) return;
      const r = rw();
      const own = r.entryByFile.get(target);
      if (sideEffect) {
        const css = cssSubpath(target);
        if (css)
          return context.report({
            node,
            messageId: "useEntry",
            data: { spec, entry: css },
          });
        return report(node, spec, []);
      }
      if (wanted === null) {
        if (own)
          return context.report({
            node,
            messageId: "useEntry",
            data: { spec, entry: own.specifier },
          });
        return report(node, spec, []);
      }
      const picks = wanted.map((w) => ({
        w,
        p: r.pick(target, w.imported, w.local),
      }));
      const missing = picks
        .filter((x) => !x.p)
        .map((x) => (x.w.imported === "default" ? x.w.local : x.w.imported));
      if (missing.length === 0) {
        const entries = [...new Set(picks.map((x) => x.p?.specifier))].join(
          "`, `",
        );
        return context.report({
          node,
          messageId: "useEntry",
          data: { spec, entry: entries },
        });
      }
      // A core file outside the entry roots (styles, mail, themes) has no
      // subpath of its own yet: only a fully public import is redirected.
      if (!underEntryRoot(target)) return;
      report(node, spec, missing);
    };

    /** @param {import("eslint").Rule.Node} node @param {string} spec @param {string[]} names */
    const report = (node, spec, names) => {
      if (where === "tooling") return;
      context.report({
        node,
        messageId: "internal",
        data: { spec, names: names.length ? ` (${names.join(", ")})` : "" },
      });
    };

    /** @param {any} source */
    const literal = (source) =>
      source && source.type === "Literal" && typeof source.value === "string"
        ? /** @type {string} */ (source.value)
        : null;

    return {
      /** @param {any} node */
      ImportDeclaration(node) {
        const spec = literal(node.source);
        if (spec === null) return;
        if (node.specifiers.length === 0) return check(node, spec, null, true);
        if (
          node.specifiers.some(
            (/** @type {any} */ s) => s.type === "ImportNamespaceSpecifier",
          )
        )
          return check(node, spec, null);
        check(
          node,
          spec,
          node.specifiers.map((/** @type {any} */ s) => ({
            imported:
              s.type === "ImportDefaultSpecifier"
                ? "default"
                : s.imported.type === "Identifier"
                  ? s.imported.name
                  : String(s.imported.value),
            local: s.local.name,
          })),
        );
      },
      /** @param {any} node */
      ExportNamedDeclaration(node) {
        const spec = literal(node.source);
        if (spec === null) return;
        check(
          node,
          spec,
          node.specifiers.map((/** @type {any} */ s) => ({
            imported:
              s.local.type === "Identifier"
                ? s.local.name
                : String(s.local.value),
            local:
              s.exported.type === "Identifier"
                ? s.exported.name
                : String(s.exported.value),
          })),
        );
      },
      /** @param {any} node */
      ExportAllDeclaration(node) {
        const spec = literal(node.source);
        if (spec !== null) check(node, spec, null);
      },
      /** @param {any} node */
      ImportExpression(node) {
        const spec = literal(node.source);
        if (spec !== null) check(node, spec, null);
      },
      /** @param {any} node */
      TSImportType(node) {
        const lit =
          node.argument?.literal ?? node.parameter?.literal ?? node.argument;
        const spec = literal(lit);
        if (spec === null) return;
        const name =
          node.qualifier?.type === "Identifier" ? node.qualifier.name : null;
        check(node, spec, name ? [{ imported: name, local: name }] : null);
      },
    };
  },
};

export const kitEntryRule = rule;
