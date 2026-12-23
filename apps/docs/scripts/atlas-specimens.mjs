// The kit's specimens, as Atlas's single-file budget counts them: one
// `*.showcase.svelte` per specimen, beside its component in packages/.
//
// Build output is not the kit: `pnpm aurora:pack` leaves svelte-package's
// copy of the sources in `packages/svelte/.svelte-kit/__package__`, and
// `dist/` holds another. Counting them doubled the specimens, and with them
// the single file's allowance, in any worktree that had packed once, so an
// overshoot passed there and failed in CI. Directories whose name starts
// with a dot, and `dist`, `build` and `node_modules`, are never walked.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** Directory names a specimen count never enters. */
const SKIPPED = new Set(["dist", "build", "node_modules"]);

/** Whether the count walks into a directory of this name. */
export function walksInto(/** @type {string} */ name) {
  return !name.startsWith(".") && !SKIPPED.has(name);
}

/** The `*.showcase.svelte` files under `dir`, build output left out; 0 when `dir` is missing. */
export function countSpecimens(/** @type {string} */ dir) {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) =>
      n +
      (e.isDirectory()
        ? walksInto(e.name)
          ? countSpecimens(join(dir, e.name))
          : 0
        : e.name.endsWith(".showcase.svelte")
          ? 1
          : 0),
    0,
  );
}
