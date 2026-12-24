import { globSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { checksFor, pageOf, runAll, storiesOf, verdict } from "./verify.mjs";

const UI = "packages/svelte/src/lib/components/ui";
const names = (change: Parameters<typeof checksFor>[0]) =>
  checksFor(change).map((check) => check.name);
const command = (change: Parameters<typeof checksFor>[0], name: string) =>
  checksFor(change)
    .find((check) => check.name === name)
    ?.command.join(" ");

describe("the pages of a change", () => {
  const folders: Record<string, string[]> = {
    [`${UI}/crate/`]: ["Crate.svelte", "Crate.stories.svelte", "index.ts"],
    [`${UI}/`]: ["Lid.svelte", "Lid.stories.svelte", "Box.stories.svelte"],
  };
  const list = (folder: string) => folders[folder] ?? [];

  it("are those of the folder a changed file stands in", () => {
    expect(storiesOf([`${UI}/crate/index.ts`], list)).toEqual([
      `${UI}/crate/Crate.stories.svelte`,
    ]);
  });

  it("are the file's own where a component stands beside the folders", () => {
    expect(storiesOf([`${UI}/Lid.svelte`], list)).toEqual([
      `${UI}/Lid.stories.svelte`,
    ]);
  });

  it("are none for a change elsewhere, or for a folder that is gone", () => {
    expect(storiesOf(["scripts/pack.mjs", `${UI}/gone/a.ts`], list)).toEqual(
      [],
    );
  });

  it("have a title in every stories file of the library", () => {
    const files = globSync(`${UI}/**/*.stories.svelte`);
    expect(files.length).toBeGreaterThan(0);
    const untitled = files.filter(
      (file) =>
        !/^[A-Z][^/]*\/./.test(pageOf(readFileSync(file, "utf8"))?.title ?? ""),
    );
    expect(untitled).toEqual([]);
  });

  it("say whether the keyboard has a story of its own", () => {
    const page = (story: string) =>
      pageOf(
        `<script module>const { Story } = defineMeta({ component: Crate, title: "Components/Crate" });</script>\n${story}`,
      );
    expect(page('<Story name="Keyboard" play={open} />')).toEqual({
      title: "Components/Crate",
      keyboard: true,
    });
    expect(page('<Story name="Sizes" />')?.keyboard).toBe(false);
  });
});

describe("the checks of a change", () => {
  const pages = [
    { title: "Components/Actions/Crate (old)", keyboard: false },
    { title: "Components/Actions/Lid", keyboard: true },
  ];

  it("need a browser only for a page", () => {
    expect(names({})).not.toContain("stories");
    expect(names({ pages })).toEqual(
      expect.arrayContaining(["handbook", "stories", "modes", "keyboard"]),
    );
    expect(names({ pages: pages.slice(0, 1) })).not.toContain("keyboard");
  });

  it("name the changed pages, and no other", () => {
    expect(command({ pages }, "stories")).toContain(
      "-g (Components/Actions/Crate \\(old\\)|Components/Actions/Lid) · ",
    );
    expect(command({ pages }, "keyboard")).toContain(
      "-g (components-actions-lid)--",
    );
  });

  it("say what to do first where one cannot run yet", () => {
    const blocked = (change: Parameters<typeof checksFor>[0]) =>
      Object.fromEntries(
        checksFor(change).flatMap(({ name, blocked }) =>
          blocked ? [[name, blocked]] : [],
        ),
      );
    expect(blocked({})).toEqual({});
    expect(blocked({ untracked: ["a.ts"], uncommitted: ["a.ts"] })).toEqual({
      files: "run: git add -N a.ts",
      look: "it reads commits: commit, then pnpm verify --only look",
    });
  });

  it("run scripts this repository has", () => {
    const has = (file: string) =>
      Object.keys(
        (
          JSON.parse(readFileSync(file, "utf8")) as {
            scripts: Record<string, string>;
          }
        ).scripts,
      );
    const [root, docs] = [has("package.json"), has("apps/docs/package.json")];
    for (const { command } of checksFor({ pages })) {
      if (command[0] !== "pnpm") continue;
      const inDocs = command[1] === "-C";
      expect(inDocs ? docs : root).toContain(command[inDocs ? 3 : 1]);
    }
  });
});

describe("a run", () => {
  const check = (name: string, more = {}) => ({
    name,
    says: "",
    command: [name],
    ...more,
  });

  it("goes on after a red check and ends with what is left", () => {
    const run = vi.fn(({ name }: { name: string }) => ({
      ok: name !== "api",
    }));
    const results = runAll(
      [check("api"), check("units"), check("look", { blocked: "commit" })],
      run,
    );
    expect(run).toHaveBeenCalledTimes(2);
    expect(results.map((r) => r.state)).toEqual(["red", "green", "blocked"]);
    expect(verdict(results)).toBe(
      "verify: red: api. did not run: look. After the fix: pnpm verify --only api,look",
    );
  });

  it("does not read an old Handbook when the new one did not build", () => {
    const run = vi.fn(() => ({ ok: false }));
    const results = runAll(
      [
        check("handbook", { browser: true }),
        check("stories", { browser: true }),
      ],
      run,
    );
    expect(run).toHaveBeenCalledTimes(1);
    expect(results[1]).toMatchObject({ name: "stories", state: "blocked" });
  });

  it("is green only when every check ran", () => {
    expect(verdict(runAll([check("api")], () => ({ ok: true })))).toBe(
      "verify: all 1 green",
    );
  });
});
