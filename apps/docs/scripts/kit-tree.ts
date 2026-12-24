/**
 * The kit's tree: the paths that move to the Aurora repository with the docs
 * app (the split's move manifest), and the only paths the Handbook
 * and the Atlas may read.
 *
 * Two guards use it. `tests/unit/docs-app-reach.test.ts` reads the source:
 * imports, globs, config paths, path expressions, and the paths a stylesheet
 * reads (`@import`, `@reference`, `@source`, `@plugin`, `@config`).
 * `kitTreeGuard()` (below) sits in both Vite builds and fails on any JS module
 * the build loads from outside this tree, whatever syntax named it (an alias,
 * a glob, a plugin). It does not see CSS: the CSS pipeline and Tailwind
 * resolve a stylesheet's imports without Vite's `load` hook, so the census
 * covers stylesheets statically.
 */
import { relative, sep } from "node:path";
import type { Plugin } from "vite";

/** Folders that move whole. */
export const KIT_DIRS = ["apps/docs", "packages", "examples", "node_modules"];

/**
 * Folders of the package that no docs build reads: what it ships for upgrades
 * and for agents. CI runs no kit, no Atlas and no site for a change to them
 * alone (`UNREAD_BY_DOCS` in scripts/ci/kit-units.mjs), so a build that needs
 * one takes it out of both lists; tests/unit/kit-unread-folders.test.ts holds
 * that.
 */
export const UNREAD_DIRS = [
  "packages/svelte/codemods",
  "packages/svelte/skills",
  "packages/svelte/upgrade-notes",
];

/**
 * Root files outside those folders that move with the kit and that a docs or
 * package file imports: the entry table, the codemods, the kit's CI suite and
 * the named test helpers. Named one by one, so a helper that reads the app
 * cannot slip in with its folder. `scripts/aurora-split/bare-docs-build.sh`
 * copies each of them (its unit test holds the two lists together).
 */
export const KIT_ROOT_FILES = [
  "scripts/aurora-entries.mjs",
  "scripts/lib/install-channel.mjs",
  "scripts/lib/tarball-name.mjs",
  "scripts/slot.mjs",
  "scripts/ci-select/suites/kit-shape.ts",
  "scripts/codemods/aurora-exports.mjs",
  "scripts/codemods/aurora-imports.mjs",
  "scripts/codemods/aurora-workspace.mjs",
  "tests/_helpers/shard.ts",
  "tests/_helpers/slot-guard.ts",
  "tests/_helpers/timings-reporter.ts",
  "tests/_helpers/trace-hint-reporter.ts",
  "tests/unit/helpers/aurora-contrast-pairs.ts",
  "tests/unit/helpers/aurora-tokens.ts",
  "tests/unit/helpers/color.ts",
  "tests/unit/helpers/unlayer.ts",
];

/** The workspace files at the root, which the Aurora repository has its own of. */
export const KIT_WORKSPACE_FILES = [
  "package.json",
  "pnpm-workspace.yaml",
  "pnpm-lock.yaml",
  ".npmrc",
  ".nvmrc",
];

const stem = (p: string) => p.replace(/\.(?:[cm]?[jt]s|tsx)$/, "");
const ROOT_STEMS = new Set(KIT_ROOT_FILES.map(stem));

const unreadDir = (path: string) =>
  UNREAD_DIRS.find((d) => path === d || path.startsWith(`${d}/`));

/**
 * Whether the docs builds may read a repository-relative path: it is in the
 * kit's tree and not in one of UNREAD_DIRS. A specifier names a helper by
 * `.js` or by no extension, so root files compare by stem.
 */
export function insideKit(path: string): boolean {
  if (unreadDir(path)) return false;
  return (
    KIT_DIRS.some((d) => path === d || path.startsWith(`${d}/`)) ||
    ROOT_STEMS.has(stem(path)) ||
    KIT_WORKSPACE_FILES.includes(path)
  );
}

/**
 * A Vite plugin for the docs app's builds: any JS module the build loads
 * from this repository but outside the kit's tree is a build error (a
 * stylesheet's own imports are the census's, see above). Virtual
 * modules and files outside the repository (Storybook's own entries, temp
 * files) are not the guard's business.
 */
export function kitTreeGuard(repo: string): Plugin {
  return {
    name: "aurora:kit-tree-guard",
    enforce: "pre",
    load(id) {
      if (id.startsWith("\0") || id.startsWith("virtual:")) return null;
      const file = id.split("?")[0]!;
      const rel = relative(repo, file).split(sep).join("/");
      if (rel === "" || rel.startsWith("../") || rel.startsWith("/"))
        return null;
      const unread = unreadDir(rel);
      if (unread)
        this.error(
          `${rel}: no docs build reads ${unread} so far, and CI skips the kit, the Atlas and the site for a change to it. ` +
            "To read it, take it out of UNREAD_DIRS (apps/docs/scripts/kit-tree.ts) and UNREAD_BY_DOCS (scripts/ci/kit-units.mjs)",
        );
      else if (!insideKit(rel))
        this.error(
          `${rel} is outside Aurora's tree (apps/docs, packages, examples, node_modules and the kit's root files): ` +
            "the docs app renders the kit and its own stand-ins only (apps/docs/scripts/kit-tree.ts)",
        );
      return null;
    },
  };
}
