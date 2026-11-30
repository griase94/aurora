import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * The repo's own source folders: an application's `src/` (when the tree has
 * one) and the `src/` of each of Aurora's workspace packages. Before the move the kit lived in
 * `src/lib`, so a guard that reads "the source" reads all of them, or it
 * would quietly stop checking the kit.
 */
export const SOURCE_DIRS = [
  "src",
  "packages/svelte/src",
  "packages/tokens/src",
] as const;

/**
 * SOURCE_DIRS as absolute paths under `root`: the ones this tree has. A tree
 * that is only the kit has no application `src/`, and the same guard reads
 * what is there (see ./scan-roots.ts).
 */
export function sourceDirs(root: string): string[] {
  // Only the application's folder may be absent; the kit's package folders are
  // read unconditionally, so a renamed kit folder fails loudly.
  return SOURCE_DIRS.map((d) => join(root, d)).filter(
    (d) => d !== join(root, "src") || existsSync(d),
  );
}

/** Aurora's component package source, where the kit's `ui/` folder went. */
export const KIT_SRC = "packages/svelte/src";
/** Aurora's tokens package source, where the token stylesheet went. */
export const TOKENS_SRC = "packages/tokens/src";
