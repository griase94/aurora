import { execFileSync } from "node:child_process";
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  checksFor,
  ownPages,
  lastCall,
  lastLine,
  pick,
  readChange,
  redSoFar,
  runAll,
  runCommand,
  stopTree,
  toLookAt,
  verdict,
} from "./verify.mjs";

const TMP = mkdtempSync(join(tmpdir(), "aurora-verify-test-"));
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

const UI = "packages/svelte/src/lib/components/ui";
const KIT = "apps/docs/tests/kit";
const stories = (title: string) =>
  `<script module>const { Story } = defineMeta({ component: C, title: "${title}" });</script>`;

/** A small library: a family in a folder, one with its stories beside it, two specs that name a page. */
const SOURCES: Record<string, string> = {
  [`${UI}/crate/Crate.svelte`]: "",
  [`${UI}/crate/Crate.stories.svelte`]: stories("Components/Crate"),
  [`${UI}/crate/CrateRow.stories.svelte`]: stories("Components/Crate row"),
  [`${UI}/crate/Crate.mdx`]: "<Meta of={Stories} />",
  [`${UI}/box-lid/index.ts`]: "",
  [`${UI}/BoxLid.svelte`]: "",
  [`${UI}/BoxLid.stories.svelte`]: stories("Components/Box lid"),
  [`${UI}/_shared/size.ts`]: "",
  "apps/docs/src/patterns/Form.stories.svelte": stories("Patterns/Form"),
  [`${KIT}/crate-look.spec.ts`]: 'await open("components-crate--sizes");',
  [`${KIT}/lid-look.spec.ts`]: 'await open("components-box-lid--sizes");',
  [`${KIT}/axe.spec.ts`]: 'read("index.json"); known("components-crate--a");',
};
const tree = {
  files: Object.keys(SOURCES),
  read: (file: string) => SOURCES[file] ?? "",
};
const reach = (units: string[] = [], kit = "units") => ({
  kit,
  units,
  specs: [],
  reason: "a token",
});

describe("a component's own pages", () => {
  it("are those of the folder a changed file stands in", () => {
    expect(ownPages([`${UI}/crate/Crate.svelte`], tree)).toEqual([
      "Components/Crate",
      "Components/Crate row",
    ]);
  });

  it("are found beside the folders, for a file there and for the folder", () => {
    for (const file of ["BoxLid.svelte", "box-lid/index.ts"])
      expect(ownPages([`${UI}/${file}`], tree)).toEqual(["Components/Box lid"]);
  });

  it("stay when a file of the folder is gone", () => {
    expect(ownPages([`${UI}/crate/gone.ts`], tree)).toContain(
      "Components/Crate",
    );
  });

  it("are a changed stories file's, wherever it stands", () => {
    expect(
      ownPages(["apps/docs/src/patterns/Form.stories.svelte"], tree),
    ).toEqual(["Patterns/Form"]);
  });

  it("are none for a shared file or a script", () => {
    expect(ownPages([`${UI}/_shared/size.ts`, "scripts/a.mjs"], tree)).toEqual(
      [],
    );
  });

  it("exist for every component folder with stories in the library", () => {
    const files = globSync(`${UI}/**/*.stories.svelte`);
    expect(files.length).toBeGreaterThan(0);
    const real = { files, read: (f: string) => readFileSync(f, "utf8") };
    expect(files.filter((file) => !ownPages([file], real).length)).toEqual([]);
  });
});

describe("what the browser opens", () => {
  it("is the component's pages and the specs that name them", () => {
    expect(
      toLookAt({
        changed: [`${UI}/BoxLid.svelte`],
        tree,
        reach: reach(["Components/Box lid", `${KIT}/other.spec.ts`]),
      }),
    ).toEqual({
      titles: ["Components/Box lid"],
      specs: [`${KIT}/lid-look.spec.ts`],
    });
  });

  it("never holds a spec whole that makes one test per page", () => {
    const { specs } = toLookAt({
      changed: [`${UI}/crate/Crate.svelte`],
      tree,
      reach: reach(["Components/Crate"]),
    });
    expect(specs).toEqual([`${KIT}/crate-look.spec.ts`]);
  });

  it("says which pages only CI opens", () => {
    const beyond = (units: string[], kit?: string) =>
      toLookAt({
        changed: [`${UI}/BoxLid.svelte`],
        tree,
        reach: reach(units, kit),
      }).beyond;
    expect(beyond(["Components/Box lid"])).toBeUndefined();
    expect(beyond(["Components/Box lid", "Patterns/Form"])).toBe(
      "Patterns/Form",
    );
    expect(beyond([..."abcdefg"])).toBe("a, b, c, d, e and 2 more");
    expect(beyond([], "full")).toBe("every page (a token)");
  });

  it("is what CI selects for a shared file, while that is little", () => {
    const changed = [`${UI}/_shared/size.ts`];
    expect(
      toLookAt({ changed, tree, reach: reach(["Components/Crate"]) }).titles,
    ).toEqual(["Components/Crate"]);
    for (const wide of [reach([..."abcdefghijklm"]), reach([], "full")])
      expect(toLookAt({ changed, tree, reach: wide }).blocked).toContain(
        "--page",
      );
    expect(
      toLookAt({
        changed,
        named: ["Patterns/Form"],
        tree,
        reach: reach([], "full"),
      }),
    ).toEqual({
      titles: ["Patterns/Form"],
      specs: [],
      beyond: "every page (a token)",
    });
  });

  it("is a changed spec, and nothing for a change no page shows", () => {
    const spec = `${KIT}/lid-look.spec.ts`;
    expect(
      toLookAt({ changed: [spec], tree, reach: reach([], "specs") }),
    ).toEqual({ titles: [], specs: [spec] });
    expect(
      toLookAt({ changed: ["a.md"], tree, reach: reach([], "none") }),
    ).toEqual({ titles: [], specs: [] });
  });
});

describe("the checks of a change", () => {
  const look = { titles: ["Components/Crate"], specs: [] };
  const names = (change: Parameters<typeof checksFor>[0]) =>
    checksFor(change).map((check) => check.name);

  it("need a browser only for a page or a spec", () => {
    expect(checksFor({}).some((check) => check.browser)).toBe(false);
    expect(names({ look })).toEqual(
      expect.arrayContaining(["handbook", "stories", "geometry"]),
    );
    expect(names({ look: { titles: [], specs: ["a"] } })).not.toContain(
      "geometry",
    );
  });

  it("say what to do first where one cannot run yet", () => {
    const blocked = (change: Parameters<typeof checksFor>[0]) =>
      Object.fromEntries(
        checksFor(change).flatMap(({ name, blocked }) =>
          blocked ? [[name, blocked]] : [],
        ),
      );
    expect(blocked({ look })).toEqual({});
    expect(
      blocked({
        look: { titles: [], specs: [], blocked: "too many" },
        untracked: ["a.ts"],
        uncommitted: ["a.ts"],
      }),
    ).toEqual({
      files: "run: git add -N a.ts",
      units: "its guards see no file git does not know, run: git add -N a.ts",
      look: "it reads commits: commit, then pnpm verify --only look",
      stories: "too many",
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
    for (const { command } of checksFor({ look })) {
      if (command[0] !== "pnpm") continue;
      const inDocs = command[1] === "-C";
      expect(inDocs ? docs : root).toContain(command[inDocs ? 3 : 1]);
    }
  });

  it("bring the Handbook's build when one that reads it is asked for", () => {
    const only = (...asked: string[]) =>
      pick(checksFor({ look }), { only: asked }).checks.map((c) => c.name);
    expect(only("stories")).toEqual(["handbook", "stories"]);
    expect(only("types")).toEqual(["types"]);
  });

  it("tell a name this change does not need from an unknown one", () => {
    expect(pick(checksFor({}), { only: ["stories", "types"] })).toMatchObject({
      checks: [{ name: "types" }],
      notNeeded: ["stories"],
    });
    expect(() => pick(checksFor({}), { only: ["typo"] })).toThrow(
      /no check typo; there are files, .*geometry/,
    );
  });
});

describe("a run", () => {
  const check = (name: string, more = {}) => ({
    name,
    says: "",
    command: [name],
    ...more,
  });

  it("goes on after a red check and ends with what is left", async () => {
    const run = vi.fn(({ name }: { name: string }) =>
      Promise.resolve({ ok: name !== "api" }),
    );
    const results = await runAll(
      [check("api"), check("units"), check("look", { blocked: "commit" })],
      run,
    );
    expect(run).toHaveBeenCalledTimes(2);
    expect(results.map((r) => r.state)).toEqual(["red", "green", "blocked"]);
    expect(verdict(results)).toBe(
      "verify: red: api. did not run: look. After the fix: pnpm verify --only api,look. To finish, on the final commit: pnpm verify",
    );
  });

  it("does not read an old Handbook when the new one did not build", async () => {
    const run = vi.fn(() => Promise.resolve({ ok: false }));
    const results = await runAll(
      [
        check("handbook", { browser: true }),
        check("stories", { browser: true }),
      ],
      run,
    );
    expect(run).toHaveBeenCalledTimes(1);
    expect(results[1]).toMatchObject({ name: "stories", state: "blocked" });
  });

  it("is green only when every check ran, and names what it left out", async () => {
    const green = await runAll([check("api")], () =>
      Promise.resolve({ ok: true }),
    );
    expect(verdict(green)).toBe("verify: all 1 green");
    expect(
      verdict(green, {
        notRun: "the browser checks",
        whole: "pnpm verify --browser",
      }),
    ).toBe(
      "verify: all 1 green; not run: the browser checks. To finish, on the final commit: pnpm verify --browser",
    );
    expect(verdict(green, { wasRed: ["pages", "units"] })).toBe(
      "verify: all 1 green; red on the way: pages, units",
    );
  });

  it("names in the last green line what was red in a call before it", async () => {
    const file = join(TMP, "new-folder/red.json");
    const call = async (branch: string, ok: boolean, only = false) =>
      lastLine(
        file,
        branch,
        await runAll([check("pages")], () => Promise.resolve({ ok })),
        { only },
      );
    expect(await call("one", true)).toBe("verify: all 1 green");
    expect(await call("one", false)).toMatch(/^verify: red: pages\./);
    expect(await call("one", true, true)).not.toContain("on the way");
    expect(await call("one", true)).toBe(
      "verify: all 1 green; red on the way: pages",
    );
    expect(await call("two", true)).toBe("verify: all 1 green");
  });

  it("keeps the red checks of each branch apart, and not for ever", () => {
    const file = join(TMP, "red.json");
    const day = 86_400_000;
    redSoFar(file, "one", ["pages"], day);
    redSoFar(file, "two", ["lint"], day);
    redSoFar(file, "one", ["units", "pages"], 2 * day);
    expect(redSoFar(file, "one", [], 3 * day)).toEqual(["pages", "units"]);
    expect(redSoFar(file, "two", [], 3 * day)).toEqual(["lint"]);
    expect(redSoFar(file, "two", [], 20 * day)).toEqual([]);
    writeFileSync(file, "{");
    expect(redSoFar(file, "one")).toEqual([]);
  });

  it("ends with the call that finishes the work", () => {
    const values = { base: "origin/main", page: [], browser: false };
    const quiet = [check("api")];
    const pages = [...quiet, check("stories", { browser: true })];
    const shared = [
      ...quiet,
      check("stories", { browser: true, blocked: "too many" }),
    ];
    expect(lastCall(values, quiet, quiet)).toEqual({
      call: "pnpm verify",
      whole: "pnpm verify",
      only: false,
    });
    expect(lastCall({ ...values, only: "api" }, pages, quiet)).toMatchObject({
      whole: "pnpm verify --browser",
      only: true,
      notRun: "the browser checks",
    });
    expect(
      lastCall({ ...values, base: "origin/next", page: ["A/B"] }, pages, pages),
    ).toEqual({
      call: 'pnpm verify --base origin/next --page "A/B"',
      whole: 'pnpm verify --base origin/next --page "A/B" --browser',
      only: false,
    });
    // The same call again would not open a page either.
    expect(lastCall(values, shared, shared)).toMatchObject({
      call: 'pnpm verify --page "<a page it is about>"',
      whole: 'pnpm verify --page "<a page it is about>" --browser',
    });
    expect(verdict([], { only: true })).toBe(
      "verify: nothing ran. To finish, on the final commit: pnpm verify",
    );
  });

  it("does not call a run of named checks the end", async () => {
    const green = await runAll([check("files"), check("look")], () =>
      Promise.resolve({ ok: true }),
    );
    expect(verdict(green, { only: true, whole: "pnpm verify --browser" })).toBe(
      "verify: files, look green, and nothing else ran. To finish, on the final commit: pnpm verify --browser",
    );
  });
});

describe("one command", () => {
  const run = (...command: string[]) => runCommand(command, join(TMP, "log"));
  const node = (code: string) => run(process.execPath, "-e", code);

  it("is red with the end of its output", async () => {
    expect(await node("process.exit(0)")).toEqual({ ok: true });
    const red = await node(
      'for (let i = 0; i < 60; i++) console.log("line " + i); process.exit(1)',
    );
    expect(red.ok).toBe(false);
    expect(red.detail).toMatch(/all of it: .*log\nline 20\n[^]*line 59$/);
  });

  it("did not run when the machine had no room for it", async () => {
    expect(await node("process.exit(75)")).toMatchObject({
      ok: false,
      blocked: true,
    });
  });

  it("says why it could not start or was ended", async () => {
    expect((await run("aurora-no-such-command")).detail).toContain("ENOENT");
    const ended = await node('process.kill(process.pid, "SIGKILL")');
    expect(ended).toMatchObject({ ok: false });
    expect(ended.detail).toContain("ended by SIGKILL");
  });

  it("takes what it started with it when it is stopped", async () => {
    const log = join(TMP, "tree.log");
    const started = () => Number(readFileSync(log, "utf8"));
    let pid = 0;
    const run = runCommand(
      ["sh", "-c", "sleep 60 & echo $!; wait"],
      log,
      (c) => {
        pid = c.pid ?? 0;
      },
    );
    await vi.waitFor(() => expect(started()).toBeGreaterThan(0));
    await stopTree(pid, "SIGTERM");
    expect((await run).detail).toContain("ended by SIGTERM");
    expect(() => process.kill(started(), 0)).toThrow("ESRCH");
  });

  it("does not wait for a program that is too busy to hear the signal", async () => {
    let pid = 0;
    const log = join(TMP, "busy.log");
    const run = runCommand(
      [
        process.execPath,
        "-e",
        'process.on("SIGTERM", () => {}); console.log("up"); for (;;);',
      ],
      log,
      (child) => (pid = child.pid ?? 0),
    );
    await vi.waitFor(() => expect(readFileSync(log, "utf8")).toContain("up"));
    await stopTree(pid, "SIGTERM", 200);
    expect((await run).detail).toContain("ended by SIGKILL");
  });
});

describe("the change of a checkout", () => {
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };
  const root = join(TMP, "repo");
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, env, encoding: "utf8" });
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };

  it("holds commits, edits, new files, deleted files and both paths of a move", () => {
    mkdirSync(root);
    git("init", "-q", "-b", "main");
    for (const name of ["same", "moved", "deleted", "edited"])
      write(`packages/${name}.ts`, `export const ${name} = "${name}";\n`);
    git("add", "-A");
    git("commit", "-q", "-m", "one");
    git("checkout", "-q", "-b", "change");
    git("mv", "packages/moved.ts", "packages/new-place.ts");
    git("commit", "-q", "-m", "two");
    rmSync(join(root, "packages/deleted.ts"));
    write("packages/edited.ts", "export const edited = 2;\n");
    write("packages/new.ts", "export const added = 1;\n");
    write("notes.txt", "mine\n");

    const change = readChange("main", root);
    expect(change.branch).toBe("change");
    expect(change.changed).toEqual([
      "notes.txt",
      "packages/deleted.ts",
      "packages/edited.ts",
      "packages/moved.ts",
      "packages/new-place.ts",
      "packages/new.ts",
    ]);
    expect(change.untracked).toEqual(["packages/new.ts"]);
    expect(change.uncommitted).toEqual([
      "packages/deleted.ts",
      "packages/edited.ts",
      "packages/new.ts",
    ]);
    expect(change.files).not.toContain("packages/deleted.ts");
    git("checkout", "-q", "--detach");
    expect(readChange("main", root).branch).toBe(
      git("rev-parse", "HEAD").trim(),
    );
    expect(() => readChange("nowhere", root)).toThrow(/git fetch origin main/);
  });
});
