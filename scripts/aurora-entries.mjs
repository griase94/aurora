/**
 * The public entry points of Aurora's two workspace packages
 * (the import specifiers and subpath exports of the extraction).
 *
 * App code imports the kit only through these specifiers. Since the
 * workspace step they are real packages: `packages/svelte`
 * (`@griase94/aurora-svelte`) and `packages/tokens`
 * (`@griase94/aurora-tokens`), which the app installs under the names
 * `@aurora/svelte` and `@aurora/tokens` through pnpm aliases
 * (`workspace:@griase94/aurora-svelte@*`). After the split the same names
 * point at the published versions (`npm:@griase94/aurora-svelte@x.y.z`), so
 * no app import changes again.
 *
 * One definition, read by:
 *  - the packages' `exports` maps (scripts/aurora-package.mjs writes them
 *    from this table; a unit test fails on drift);
 *  - a ref server, which renders the kit of an older commit
 *    (`viteAliases`);
 *  - the import codemod (scripts/codemods/aurora-imports.mjs);
 *  - the ESLint rule `aurora/kit-entry` (scripts/lint/kit-entry.mjs);
 *  - kit-gen's caller count, the kit index's import lines and the CI
 *    selection graph, which resolve these specifiers back to files.
 *
 * Plain JavaScript on purpose: ESLint and the package scripts load it in
 * Node without a TypeScript loader.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export const SVELTE_PKG = "@aurora/svelte";
export const TOKENS_PKG = "@aurora/tokens";

/** The workspace packages, repo-relative, and their published names. */
export const SVELTE_DIR = "packages/svelte";
export const TOKENS_DIR = "packages/tokens";
export const SVELTE_NAME = "@griase94/aurora-svelte";
export const TOKENS_NAME = "@griase94/aurora-tokens";

/** What each package builds from (svelte-package's input). */
export const SVELTE_LIB = `${SVELTE_DIR}/src/lib`;
export const TOKENS_ROOT = `${TOKENS_DIR}/src/lib`;

/** Component families: `@aurora/svelte/<folder>` is `<folder>/index.ts`. */
export const FAMILY_ROOT = `${SVELTE_LIB}/components/ui`;

/**
 * Subpaths that are not a family folder, repo-relative. A folder means its
 * `index.ts`; a file is the entry itself.
 *
 * - `/query`, `/date`, `/money`: the framework-free engines, server-safe.
 * - `/number`: reading, writing and stepping a number in a locale, server-safe.
 * - `/collection`: the item model and sort contract every list-like
 *   component shares (types, `parseSort`), server-safe.
 * - `/value`: the value-format vocabulary and `formatValue`, server-safe.
 * - `/money-display`: the `<Money>` family (folder `ui/money`), whose natural
 *   name the money engine holds; the component and its helpers live here.
 * - `/parse/iban`: IBAN parsing without the field, server-safe.
 * - `/tone/vocabulary`: the Tone vocabulary and its token map without the
 *   glyph components `/tone` adds, server-safe, so domain code, the mail
 *   layer and plain Node scripts can name a tone.
 * - `/sveltekit`: the router adapter.
 * - `/studio-looks`: the comparison knobs of the smart fields (the names their
 *   `@studio` props take and the look each ships with). UNSTABLE by design:
 *   it may change in any 0.x minor and the Handbook does not list it.
 * - `/nav`: the framework-free navigation model: matching a URL against a
 *   tree, the bottom-bar split and the navigation mode for a width.
 * - `/utils`, `/a11y`, `/motion`, `/actions`: the framework-level helpers
 *   core ships beside the components (`cn`, the announcer, springs, actions).
 */
export const NAMED_ENTRIES = {
  [`${SVELTE_PKG}/query`]: `${SVELTE_LIB}/engines/query`,
  [`${SVELTE_PKG}/date`]: `${SVELTE_LIB}/engines/date`,
  [`${SVELTE_PKG}/money`]: `${SVELTE_LIB}/engines/money`,
  [`${SVELTE_PKG}/number`]: `${SVELTE_LIB}/engines/number`,
  [`${SVELTE_PKG}/collection`]: `${SVELTE_LIB}/engines/collection`,
  [`${SVELTE_PKG}/value`]: `${SVELTE_LIB}/engines/value`,
  [`${SVELTE_PKG}/money-display`]: `${FAMILY_ROOT}/money`,
  [`${SVELTE_PKG}/parse/iban`]: `${FAMILY_ROOT}/iban-field/iban.ts`,
  [`${SVELTE_PKG}/tone/vocabulary`]: `${SVELTE_LIB}/styles/tone.ts`,
  [`${SVELTE_PKG}/sveltekit`]: `${SVELTE_LIB}/sveltekit.ts`,
  [`${SVELTE_PKG}/studio-looks`]: `${SVELTE_LIB}/studio-looks.ts`,
  [`${SVELTE_PKG}/utils`]: `${SVELTE_LIB}/utils.ts`,
  [`${SVELTE_PKG}/a11y`]: `${SVELTE_LIB}/a11y`,
  [`${SVELTE_PKG}/motion`]: `${SVELTE_LIB}/motion`,
  [`${SVELTE_PKG}/actions`]: `${SVELTE_LIB}/actions`,
  [`${SVELTE_PKG}/nav`]: `${SVELTE_LIB}/nav`,
};

/**
 * The package's stylesheet entries:
 *
 * - `/css`: the CSS entry. The cascade-layer order, the tokens as a
 *   Tailwind theme, the kit's styles and utilities, and the package's own
 *   `@source`, so a consumer's Tailwind finds every class without naming a
 *   path. It comes before `@import "tailwindcss"` (styles/index.css says
 *   why).
 * - `/fonts.css`: the self-hosted Inter faces, a separate import because
 *   hosting a font is the app's call.
 */
export const SVELTE_CSS_ENTRIES = {
  [`${SVELTE_PKG}/css`]: `${SVELTE_LIB}/styles/index.css`,
  [`${SVELTE_PKG}/fonts.css`]: `${SVELTE_LIB}/styles/fonts.css`,
};

/** `@aurora/svelte/locales/<lang>` is `<LOCALES_ROOT>/<lang>/index.ts`. */
export const LOCALES_PREFIX = `${SVELTE_PKG}/locales`;
export const LOCALES_ROOT = `${SVELTE_LIB}/locales`;

/**
 * The tokens package.
 * - `.`: mode helpers for a server-rendered Light/Dark switch.
 * - `/tokens`: the token list, the source every stylesheet is generated from.
 * - `/generate`: the renderers (a brand as CSS, the mode blocks for tools).
 * - `/brand`: `createBrand`, a complete contrast-checked brand from two
 *   seed colours, with its mail and PDF colours.
 * - `/aurora.css`: core, the default brand, the deprecated names and the
 *   product tier in one file; `/tailwind.css`: that plus the bridge onto
 *   Tailwind's namespaces.
 * - `/core.css`, `/brands/*.css`, `/aliases.css`, `/product.css`: the same
 *   parts one by one, for a consumer that composes its own.
 * - `/tokens.json`, `/tokens.dark.json`: the DTCG export, Light and Dark.
 * - `/deprecated.json`: the deprecated custom properties and their
 *   successors; `/custom-properties.json`: every custom property the
 *   stylesheets declare and the sheet it comes from.
 */
export const TOKENS_ENTRIES = {
  [`${TOKENS_PKG}/tokens`]: `${TOKENS_ROOT}/tokens/index.ts`,
  [`${TOKENS_PKG}/generate`]: `${TOKENS_ROOT}/generate.ts`,
  [`${TOKENS_PKG}/brand`]: `${TOKENS_ROOT}/brand/index.ts`,
  [`${TOKENS_PKG}/aurora.css`]: `${TOKENS_ROOT}/aurora.css`,
  [`${TOKENS_PKG}/core.css`]: `${TOKENS_ROOT}/core.css`,
  [`${TOKENS_PKG}/aliases.css`]: `${TOKENS_ROOT}/aliases.css`,
  [`${TOKENS_PKG}/product.css`]: `${TOKENS_ROOT}/product.css`,
  [`${TOKENS_PKG}/brands/default.css`]: `${TOKENS_ROOT}/brands/default.css`,
  [`${TOKENS_PKG}/brands/neutral.css`]: `${TOKENS_ROOT}/brands/neutral.css`,
  [`${TOKENS_PKG}/tokens.json`]: `${TOKENS_ROOT}/tokens.json`,
  [`${TOKENS_PKG}/tokens.dark.json`]: `${TOKENS_ROOT}/tokens.dark.json`,
  [`${TOKENS_PKG}/deprecated.json`]: `${TOKENS_ROOT}/deprecated.json`,
  [`${TOKENS_PKG}/custom-properties.json`]: `${TOKENS_ROOT}/custom-properties.json`,
  [`${TOKENS_PKG}/tailwind.css`]: `${TOKENS_ROOT}/tailwind.css`,
  [TOKENS_PKG]: `${TOKENS_ROOT}/index.ts`,
};

/** Family folders that are not an entry: shared internals of the kit. */
const PRIVATE_FOLDER = /^_/;

/**
 * Specifier → repo path, most specific key first: exact entries, the
 * locale wildcard, then `@aurora/svelte/<family>` as a prefix onto the
 * family folders.
 */
export const ENTRY_PATHS = {
  ...NAMED_ENTRIES,
  ...SVELTE_CSS_ENTRIES,
  // The CSS entry imports its sibling by the published name (a package
  // cannot know the alias an app installs it under); a tree that resolves
  // through this table (a ref server, the CI graph) needs it too.
  [`${TOKENS_NAME}/tailwind.css`]: `${TOKENS_ROOT}/tailwind.css`,
  [`${LOCALES_PREFIX}/*`]: `${LOCALES_ROOT}/*`,
  ...TOKENS_ENTRIES,
  [SVELTE_PKG]: FAMILY_ROOT,
};

/**
 * The table before the workspace move, for a tree that predates it:
 * a tree that renders an older commit's kit for a change entry's before
 * side. Kept until no ref older than the move is rendered any more.
 */
export const LEGACY_ENTRY_PATHS = {
  [`${SVELTE_PKG}/query`]: "src/lib/engines/query",
  [`${SVELTE_PKG}/date`]: "src/lib/engines/date",
  [`${SVELTE_PKG}/money`]: "src/lib/engines/money",
  [`${SVELTE_PKG}/money-display`]: "src/lib/components/ui/money",
  [`${SVELTE_PKG}/parse/iban`]: "src/lib/components/ui/iban-field/iban.ts",
  [`${SVELTE_PKG}/tone/vocabulary`]: "src/lib/styles/tone.ts",
  [`${SVELTE_PKG}/sveltekit`]: "src/lib/aurora/sveltekit.ts",
  [`${SVELTE_PKG}/utils`]: "src/lib/utils.ts",
  [`${SVELTE_PKG}/a11y`]: "src/lib/a11y",
  [`${SVELTE_PKG}/motion`]: "src/lib/motion",
  [`${SVELTE_PKG}/actions`]: "src/lib/actions",
  [`${LOCALES_PREFIX}/*`]: "src/lib/locales/*",
  [`${TOKENS_PKG}/aurora.css`]: "src/lib/themes/aurora.css",
  [TOKENS_PKG]: "src/lib/themes/index.ts",
  [SVELTE_PKG]: "src/lib/components/ui",
};

/** Keys that only match themselves (every key but the family prefix). */
const isPrefixKey = (/** @type {string} */ key) => key === SVELTE_PKG;

/** @param {string} s */
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Whether a tree (a checkout or an extracted ref) has the workspace layout.
 * @param {string} tree
 */
export const hasWorkspace = (tree) =>
  existsSync(join(tree, SVELTE_DIR, "package.json"));

/**
 * The entries as a Vite `resolve.alias` array onto a tree's own sources.
 * The app and the kit sandboxes resolve `@aurora/*` through the installed
 * packages and need none; a ref server does, because a ref is
 * extracted beside the checkout and its bare imports would otherwise reach
 * the checkout's kit. A tree from before the move gets the old table.
 * @param {string} [tree]
 * @returns {{ find: RegExp, replacement: string }[]}
 */
export function viteAliases(tree = REPO) {
  const table = hasWorkspace(tree) ? ENTRY_PATHS : LEGACY_ENTRY_PATHS;
  return Object.entries(table).map(([key, value]) => {
    if (key.endsWith("/*")) {
      return {
        find: new RegExp(`^${escape(key.slice(0, -2))}/(.+)$`),
        replacement: `${join(tree, value.slice(0, -2))}/$1`,
      };
    }
    return {
      find: new RegExp(`^${escape(key)}${isPrefixKey(key) ? "(?=/|$)" : "$"}`),
      replacement: join(tree, value),
    };
  });
}

/** @param {string} abs */
const isDir = (abs) => existsSync(abs) && statSync(abs).isDirectory();

/**
 * Every public entry of `@aurora/svelte`: its specifier and the file that
 * defines it (repo-relative). A family is any folder under FAMILY_ROOT with
 * an `index.ts` whose name does not start with `_`; a locale is any folder
 * under LOCALES_ROOT with an `index.ts`.
 * @param {string} [repo]
 * @returns {{ specifier: string, file: string, kind: "family" | "named" | "locale" }[]}
 */
export function publicEntries(repo = REPO) {
  /** @type {{ specifier: string, file: string, kind: "family" | "named" | "locale" }[]} */
  const out = [];
  for (const [specifier, target] of Object.entries(NAMED_ENTRIES)) {
    const file = /\.\w+$/.test(target) ? target : `${target}/index.ts`;
    out.push({ specifier, file, kind: "named" });
  }
  for (const name of readdirSync(join(repo, LOCALES_ROOT)).sort()) {
    const index = `${LOCALES_ROOT}/${name}/index.ts`;
    if (isDir(join(repo, LOCALES_ROOT, name)) && existsSync(join(repo, index)))
      out.push({
        specifier: `${LOCALES_PREFIX}/${name}`,
        file: index,
        kind: "locale",
      });
  }
  const named = new Set(Object.values(NAMED_ENTRIES));
  for (const name of readdirSync(join(repo, FAMILY_ROOT)).sort()) {
    if (PRIVATE_FOLDER.test(name)) continue;
    const folder = `${FAMILY_ROOT}/${name}`;
    if (
      !isDir(join(repo, folder)) ||
      !existsSync(join(repo, folder, "index.ts"))
    )
      continue;
    // A folder another subpath already serves (ui/money is /money-display).
    if (named.has(folder)) continue;
    out.push({
      specifier: `${SVELTE_PKG}/${name}`,
      file: `${folder}/index.ts`,
      kind: "family",
    });
  }
  return out;
}

/**
 * The family stylesheets a consumer imports beside a family
 * (`@aurora/svelte/dropdown-menu/dropdown-menu.css`): every `.css` file
 * directly in a public family folder, story stylesheets aside.
 * @param {string} [repo]
 * @returns {{ specifier: string, file: string }[]}
 */
export function familyStylesheets(repo = REPO) {
  /** @type {{ specifier: string, file: string }[]} */
  const out = [];
  for (const name of readdirSync(join(repo, FAMILY_ROOT)).sort()) {
    if (PRIVATE_FOLDER.test(name) || !isDir(join(repo, FAMILY_ROOT, name)))
      continue;
    for (const f of readdirSync(join(repo, FAMILY_ROOT, name)).sort())
      if (f.endsWith(".css") && !f.endsWith(".stories.css"))
        out.push({
          specifier: `${SVELTE_PKG}/${name}/${f}`,
          file: `${FAMILY_ROOT}/${name}/${f}`,
        });
  }
  return out;
}

/**
 * The repo file an `@aurora/*` specifier names, or null when it names no
 * public entry (a deep path, a `.svelte` file, a private folder).
 * @param {string} specifier
 * @param {string} [repo]
 */
export function entryFile(specifier, repo = REPO) {
  const hit = publicEntries(repo).find((e) => e.specifier === specifier);
  if (hit) return hit.file;
  return (
    /** @type {Record<string, string>} */ ({
      ...SVELTE_CSS_ENTRIES,
      ...TOKENS_ENTRIES,
    })[specifier] ?? null
  );
}

/**
 * The repo path (no extension resolution) an `@aurora/*` specifier points
 * at through the table, entry or not: what a resolver would try to load.
 * Null for any other specifier.
 * @param {string} specifier
 */
export function aliasTarget(specifier) {
  for (const [key, value] of Object.entries(ENTRY_PATHS)) {
    if (key.endsWith("/*")) {
      const prefix = key.slice(0, -1);
      if (specifier.startsWith(prefix))
        return value.slice(0, -1) + specifier.slice(prefix.length);
    } else if (specifier === key) {
      return value;
    } else if (isPrefixKey(key) && specifier.startsWith(`${key}/`)) {
      return value + specifier.slice(key.length);
    }
  }
  return null;
}

/**
 * Repo paths (folders and files) whose code app files reach only through an
 * entry above. The styles folder and the tokens package are core too
 * (scripts/lint/core-boundary.mjs); mail stays in the app until it gets a
 * subpath.
 */
export const ENTRY_ROOTS = [
  FAMILY_ROOT,
  `${SVELTE_LIB}/engines`,
  LOCALES_ROOT,
  `${SVELTE_LIB}/sveltekit.ts`,
  `${SVELTE_LIB}/utils.ts`,
  `${SVELTE_LIB}/a11y`,
  `${SVELTE_LIB}/motion`,
  `${SVELTE_LIB}/actions`,
];

/** @param {string} rel */
export function underEntryRoot(rel) {
  return ENTRY_ROOTS.some((r) => rel === r || rel.startsWith(`${r}/`));
}

/**
 * The bundler rules that make an entry cost what it is used for.
 *
 * An entry is a barrel: `@aurora/svelte/list-query` re-exports every part of
 * the family. Rollup and Rolldown keep any module they cannot prove free of
 * side effects, and a compiled Svelte component's top level calls into the
 * runtime, so without a hint a route that wants one helper from a family
 * would load all of it. The package says the same in its package.json
 * (`"sideEffects": ["**\/*.css"]`); these rules say it to the app build
 * exactly as before the move, entry root by entry root, so the chunks stay
 * what they were. Modules outside the entry roots keep the bundler's
 * default (and a dependency its own package.json).
 * @param {string} [repo]
 * @returns {{ test: RegExp, sideEffects: boolean }[]}
 */
export function auroraSideEffectRules(repo = REPO) {
  const roots = ENTRY_ROOTS.map((r) => escape(join(repo, r)));
  return [
    // A stylesheet, the kit's own or a component's extracted <style>.
    { test: /\.css($|\?)|[?&]type=style/, sideEffects: true },
    { test: new RegExp(`^(?:${roots.join("|")})(?:/|$)`), sideEffects: false },
  ];
}

/**
 * The packages every Vite config resolves from the app's root, never from
 * a package's own node_modules: a second
 * copy of Svelte, bits-ui or the toast store would split their contexts and
 * stores. Today pnpm links one copy anyway; after the split, or with a
 * linked Aurora checkout, this is what keeps it one. Vite's SSR runner
 * looks a deduped package it externalizes up from the Vite root only, never
 * from the importer, so each one is declared by the workspace root or the
 * docs app, not only by @aurora/svelte (tests/unit/aurora-entries.test.ts).
 */
export const AURORA_DEDUPE = [
  "svelte",
  "bits-ui",
  "@lucide/svelte",
  "svelte-sonner",
  "tailwind-merge",
  "@internationalized/date",
];
