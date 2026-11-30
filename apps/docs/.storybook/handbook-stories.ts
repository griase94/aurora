import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * The stories and pages the docs Handbuch collects, relative to this folder.
 * One list for `main.ts` (what Storybook builds) and for `kit-index.ts` (which
 * components may be linked to a Handbuch page), so they cannot drift apart:
 * the product's own stories (`src/lib`) belong to the app's workshop Storybook.
 */
export const HANDBOOK_STORIES = [
  "../src/lib/**/*.stories.svelte",
  "../src/lib/**/*.mdx",
  "../../../packages/svelte/src/lib/**/*.stories.svelte",
  "../../../packages/svelte/src/lib/**/*.mdx",
];

/**
 * Folders under `src/lib/kit` whose pages only the internal build carries:
 * the maintainer's Workshop (status board, changelog, contributing). The
 * public build (`KIT_PUBLIC=1`, `pnpm site:atlas`) leaves them out, so they
 * are not in its sidebar, its index or its search.
 */
export const INTERNAL_KIT_DIRS = ["workshop"];

/**
 * The public build's story list: HANDBOOK_STORIES with the docs app's own
 * `src/lib/**` globs expanded to one glob per `src/lib/kit` folder, minus
 * INTERNAL_KIT_DIRS. `kitDirs` is injectable for the unit test.
 */
export function publicStories(kitDirs: string[] = pageDirs()): string[] {
  const keep = kitDirs.filter((d) => !INTERNAL_KIT_DIRS.includes(d)).sort();
  return HANDBOOK_STORIES.flatMap((glob) => {
    const own = /^\.\.\/src\/lib\/\*\*\/(.+)$/.exec(glob);
    if (!own) return [glob];
    return keep.map((d) => `../src/lib/kit/${d}/**/${own[1]}`);
  });
}

/** The `src/lib/kit` folders that hold at least one story or MDX page. */
function pageDirs(): string[] {
  const root = fileURLToPath(new URL("../src/lib/kit", import.meta.url));
  const dirs = new Set<string>();
  for (const f of readdirSync(root, { recursive: true, encoding: "utf8" }))
    if (/\.(stories\.svelte|mdx)$/.test(f) && f.includes("/"))
      dirs.add(f.split("/")[0]!);
  return [...dirs];
}
