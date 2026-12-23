// @vitest-environment node
/**
 * Atlas's single-file budget grows with the number of specimens, so the
 * count must see the kit's sources only: build output left in packages/ by
 * `pnpm aurora:pack` (svelte-package's `.svelte-kit/__package__`, `dist/`)
 * once doubled it and made the budget pass locally where CI failed.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  countSpecimens,
  walksInto,
} from "../../apps/docs/scripts/atlas-specimens.mjs";

const TMP = fileTempRoot("atlas-specimens");

const touch = (root: string, path: string) => {
  const file = join(root, path);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, "");
};

describe("countSpecimens", () => {
  it("counts the showcase files of the sources and nothing else", () => {
    const root = mkdtempSync(join(TMP, "count-"));
    touch(root, "svelte/src/lib/components/ui/button/Button.showcase.svelte");
    touch(root, "svelte/src/lib/components/ui/tabs/Tabs.showcase.svelte");
    touch(root, "svelte/src/lib/components/ui/tabs/Tabs.svelte");
    touch(root, "svelte/src/lib/components/ui/tabs/Tabs.showcase.ts");
    expect(countSpecimens(root)).toBe(2);
  });

  it("leaves out what a pack or a build leaves behind", () => {
    const root = mkdtempSync(join(TMP, "build-"));
    touch(root, "svelte/src/lib/a/A.showcase.svelte");
    touch(root, "svelte/.svelte-kit/__package__/a/A.showcase.svelte");
    touch(root, "svelte/dist/a/A.showcase.svelte");
    touch(root, "svelte/build/a/A.showcase.svelte");
    touch(root, "svelte/node_modules/x/A.showcase.svelte");
    expect(countSpecimens(root)).toBe(1);
  });

  it("is 0 for a folder that does not exist", () => {
    expect(countSpecimens(join(TMP, "missing"))).toBe(0);
  });

  it("walks into source folders, never into dot folders or build output", () => {
    expect(walksInto("components")).toBe(true);
    expect(walksInto("distance")).toBe(true);
    for (const name of [
      ".svelte-kit",
      ".cache",
      "dist",
      "build",
      "node_modules",
    ])
      expect(walksInto(name), name).toBe(false);
  });

  // Tracked and new (untracked, not ignored) files: what CI's checkout holds
  // once the change is pushed. Build output is git-ignored, so a doubled
  // count, or a source folder the walk skips, shows here.
  it("counts exactly the specimens git sees in this repository", () => {
    const listed = execFileSync(
      "git",
      [
        "ls-files",
        "--cached",
        "--others",
        "--exclude-standard",
        "--",
        "packages/**/*.showcase.svelte",
      ],
      { encoding: "utf8" },
    )
      .split("\n")
      .filter(Boolean);
    expect(listed.length).toBeGreaterThan(0);
    expect(countSpecimens(resolve("packages"))).toBe(listed.length);
  });
});
