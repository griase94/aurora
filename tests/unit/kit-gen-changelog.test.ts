// @vitest-environment node
/**
 * A component's History lists changes to it, not the work-in-progress
 * commits of the branch that made them (a "WIP: …" subject must never lead a
 * component's History).
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root.js";
import {
  changelog,
  isShallowRepo,
  keepInHistory,
  publicCallers,
  publicProse,
} from "../../apps/docs/scripts/kit-gen";
import { inHandbook } from "../../apps/docs/scripts/kit-index";
import { buildSha } from "../../apps/docs/src/lib/kit/showcase/plugins/kit-inventory";

describe("kit:gen history filter", () => {
  it("drops work-in-progress and fixup commits", () => {
    expect(keepInHistory("WIP: specimens: Select sized by its parent")).toBe(
      false,
    );
    expect(keepInHistory("wip: try")).toBe(false);
    expect(keepInHistory("fixup! Toaster centred")).toBe(false);
  });

  it("drops merge commits", () => {
    expect(keepInHistory("Merge origin/main into kit/sample")).toBe(false);
    expect(keepInHistory("Merge branch 'main' into kit/x")).toBe(false);
    expect(keepInHistory("Merge pull request #12 from a/b")).toBe(false);
    expect(keepInHistory("Merges the two pills into one Tone (#101)")).toBe(
      true,
    );
  });

  it("drops a commit that says Kit-History: skip", () => {
    expect(keepInHistory("Sweep: rename tokens", "skip")).toBe(false);
  });

  it("keeps a real change, including one that mentions WIP later", () => {
    expect(
      keepInHistory("Whole-euro amounts round half away from zero (#102)"),
    ).toBe(true);
    expect(keepInHistory("Toaster: undo reports the WIP state honestly")).toBe(
      true,
    );
  });
});

describe("kit:gen on a shallow clone (a Vercel build)", () => {
  const dir = fileTempRoot("kit-gen-shallow");
  const git = (cwd: string, ...args: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@example.com",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      { cwd, encoding: "utf8" },
    ).trim();

  it("detects a shallow repository and a full one", () => {
    const full = join(dir, "full");
    git(dir, "init", "-q", full);
    for (const n of ["one", "two"]) {
      writeFileSync(join(full, "f.txt"), n);
      git(full, "add", ".");
      git(full, "commit", "-q", "-m", n);
    }
    const shallow = join(dir, "shallow");
    git(dir, "clone", "-q", "--depth", "1", `file://${full}`, shallow);
    expect(isShallowRepo(full)).toBe(false);
    expect(isShallowRepo(shallow)).toBe(true);
  });

  it("publishes no history and no earlier count, and says so", () => {
    const rows = changelog(
      ["packages/svelte/src/lib/components/ui/button"],
      true,
    );
    expect(rows).toEqual([
      {
        folder: "packages/svelte/src/lib/components/ui/button",
        entries: [],
        earlier: 0,
        unavailable: true,
      },
    ]);
  });

  it("stamps the build with Vercel's commit when git has no remote refs", () => {
    const env = { VERCEL_GIT_COMMIT_SHA: "0123456789abcdef0123" };
    expect(buildSha(dir, new Set(), env)).toBe("01234567");
    expect(buildSha(dir, new Set(), {})).toBe("unknown");
  });
});

describe("the public Atlas build (KIT_PUBLIC)", () => {
  it("renames the app's route files and keeps the list as long", () => {
    const list = [
      "src/lib/components/layout/PageHeader.svelte",
      "src/routes/shop/a/+page.svelte",
      "src/routes/shop/b/+page.svelte",
    ];
    expect(publicCallers(list)).toEqual([
      "src/lib/components/layout/PageHeader.svelte",
      "app route 1",
      "app route 2",
    ]);
  });

  it("rewrites a route path in prose", () => {
    expect(
      publicProse(
        "kept (`src/routes/shop/items/[id]/z/+page.svelte:118`); see packages/x.ts",
      ),
    ).toBe("kept (`an app route`); see packages/x.ts");
  });

  it("links the Handbuch only for stories its Storybook collects", () => {
    expect(
      inHandbook(
        "packages/svelte/src/lib/components/ui/button/Button.stories.svelte",
      ),
    ).toBe(true);
    expect(
      inHandbook("apps/docs/src/lib/kit/patterns/Confirm.stories.svelte"),
    ).toBe(true);
    expect(
      inHandbook("src/lib/components/charts/cashflow/Cashflow.stories.svelte"),
    ).toBe(false);
  });
});
