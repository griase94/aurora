import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, it } from "vitest";

/**
 * The one place a test learns which source trees it may read.
 *
 * Two repositories run the same guard files. The kit repository holds
 * `packages/`, `apps/docs` and `examples/` and nothing else; the application
 * repository also holds `src/` and `tools/`, and (until the kit left it) the
 * kit trees too. A guard that scans "the source" reads whichever of those
 * exist here, so the SAME file passes in both, and an assertion that is only
 * about application code is skipped, by name, where there is none.
 *
 * Nothing in this file names an application; a tree is "the application" by
 * being one of APP_ROOTS and present.
 */

/** The repository root: `tests/unit/helpers/` sits three levels below it. */
export const REPO = resolve(import.meta.dirname, "..", "..", "..");

/** The kit's own source trees (they move with the kit). */
export const KIT_ROOTS = ["packages", "apps/docs", "examples"] as const;

/** The source trees an application adds beside the kit. */
export const APP_ROOTS = ["src", "tools"] as const;

/** The kit's package sources, where a component or a token sheet lives. */
export const KIT_SOURCE_DIRS = [
  "packages/svelte/src",
  "packages/tokens/src",
] as const;

/** The application's own `src/`: the one root a guard of product code reads. */
export const APP_SOURCE_DIR = "src";

const present = (rel: string, root: string) => existsSync(join(root, rel));

/** The kit roots that exist under `root`, as repository-relative paths. */
export function kitRoots(root: string = REPO): string[] {
  return KIT_ROOTS.filter((r) => present(r, root));
}

/** The application roots that exist under `root`, as repository-relative paths. */
export function appRoots(root: string = REPO): string[] {
  return APP_ROOTS.filter((r) => present(r, root));
}

/** True when the tree holds an application beside (or instead of) the kit. */
export function hasApp(root: string = REPO): boolean {
  return present(APP_SOURCE_DIR, root);
}

/** True when the tree holds the kit's package sources. */
export function hasKit(root: string = REPO): boolean {
  return KIT_SOURCE_DIRS.every((d) => present(d, root));
}

/**
 * The source folders a guard reads, existing ones only: the application's
 * `src/` when there is one, then the kit's package sources.
 * Repository-relative; join with the root to read.
 */
export function sourceRoots(root: string = REPO): string[] {
  return [
    ...(hasApp(root) ? [APP_SOURCE_DIR] : []),
    ...KIT_SOURCE_DIRS.filter((d) => present(d, root)),
  ];
}

/** `sourceRoots` as absolute paths. */
export function sourceRootsAbs(root: string = REPO): string[] {
  return sourceRoots(root).map((d) => join(root, d));
}

/**
 * The marker every application-only test carries in its title. The bare-tree
 * run (scripts/aurora-split/bare-unit-run.sh) accepts a skip only when the
 * title names it, so "skipped" can never mean "forgotten".
 */
export const APP_ONLY = "[app tree only]";

/** `it`, skipped with a named reason where the tree has no application. */
export const itApp = (name: string, fn: () => void | Promise<void>) =>
  it.skipIf(!hasApp())(`${name} ${APP_ONLY}`, fn);

/** `describe`, skipped with a named reason where the tree has no application. */
export const describeApp = (name: string, fn: () => void) =>
  describe.skipIf(!hasApp())(`${name} ${APP_ONLY}`, fn);

/**
 * The files of an application-only scan, or none where the tree has no
 * application: `...ifApp(() => walk(join(REPO, "src/lib/components")))`.
 * The kit's own scans stay strict (a renamed kit folder fails loudly); only
 * the application's side is allowed to be absent.
 */
export function ifApp<T>(read: () => T[]): T[] {
  return hasApp() ? read() : [];
}
