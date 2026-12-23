import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addTree,
  childEnv,
  exitCode,
  merge,
  parseArgs,
  parseRows,
  pickRows,
  remove,
  removeStale,
  run,
  summary,
} from "./train-budgets.mjs";

// Built from parts, so the scope check does not read these fixtures as real names.
const entry = (name: string) => `@${"aurora"}/svelte/${name}`;

/** A row as kit-entry-size.mjs prints it. */
const line = (name: string, bytes: number, budget: string) =>
  `${entry(name).padEnd(48)} ${String(bytes).padStart(7)} B  budget ${budget}`;

const row = (name: string, bytes: number, budget: number | null) => ({
  specifier: entry(name),
  bytes,
  budget,
});

const result = (over: Partial<Parameters<typeof summary>[0]> = {}) => ({
  base: "origin/main (0000000)",
  merged: ["a"],
  conflicts: [],
  rows: [row("button", 900, 1000)],
  checkStatus: 0,
  checkErrors: "",
  atlas: null,
  ...over,
});

describe("parseArgs", () => {
  it("reads flags and keeps the order of the refs", () => {
    expect(
      parseArgs(["--atlas", "b", "--base", "origin/x", "--", "a"]),
    ).toEqual({
      base: "origin/x",
      atlas: true,
      keep: false,
      fetch: false,
      refs: ["b", "a"],
    });
    expect(parseArgs(["--keep", "--fetch", "a"])).toMatchObject({
      base: "origin/main",
      keep: true,
      fetch: true,
    });
  });

  it("refuses an unknown option, a --base without a ref and no ref", () => {
    expect(() => parseArgs(["--atlsa", "a"])).toThrow(/unknown option/);
    expect(() => parseArgs(["--base", "--atlas", "a"])).toThrow(/--base/);
    expect(() => parseArgs(["--atlas"])).toThrow(/no ref/);
  });
});

describe("parseRows", () => {
  it("reads plain, raised and missing budgets and skips other lines", () => {
    const output = [
      line("button", 1234, "1300"),
      line("table", 9000, "8800 + raises 300 (one, two)"),
      line("a-name-that-is-longer-than-the-column-it-is-padded-to", 5, "-"),
      "vite: a warning",
      "",
    ].join("\n");
    expect(parseRows(output)).toEqual([
      row("button", 1234, 1300),
      row("table", 9000, 9100),
      row("a-name-that-is-longer-than-the-column-it-is-padded-to", 5, null),
    ]);
  });
});

describe("pickRows", () => {
  it("lists over, unbudgeted and within 1 %, least headroom first", () => {
    const rows = [
      row("roomy", 989, 1000),
      row("near", 990, 1000),
      row("full", 1000, 1000),
      row("over", 1001, 1000),
      row("new", 10, null),
    ];
    expect(pickRows(rows).map((r) => r.specifier)).toEqual(
      ["new", "over", "full", "near"].map(entry),
    );
  });
});

describe("summary and exit code", () => {
  it("passes within budget", () => {
    expect(exitCode(result())).toBe(0);
    expect(summary(result())).toContain("result: within budget");
  });

  it("fails an entry over its budget", () => {
    const r = result({ rows: [row("button", 1001, 1000)], checkStatus: 1 });
    expect(exitCode(r)).toBe(1);
    expect(summary(r)).toContain(
      `OVER ${entry("button")}: 1001 B of 1000 B, headroom -1 B`,
    );
  });

  it("fails a check or an Atlas budget that no row shows", () => {
    const stale = result({ checkStatus: 1, checkErrors: "stale budget\n" });
    expect(exitCode(stale)).toBe(1);
    expect(summary(stale)).toContain("  stale budget");
    const atlas = result({ atlas: { ok: false, lines: ["✗ over budget"] } });
    expect(exitCode(atlas)).toBe(1);
    expect(summary(atlas)).toContain("atlas budgets: FAILED\n  ✗ over budget");
  });

  it("says that a conflicting ref was not measured", () => {
    const r = result({
      conflicts: [{ ref: "b", files: ["x.ts", "y.ts"], detail: "" }],
    });
    expect(exitCode(r)).toBe(3);
    expect(summary(r)).toContain(
      "NOT MERGED, not measured: b: conflicts in x.ts, y.ts",
    );
  });
});

// git on a throwaway repository; no pnpm, no build.
describe("git steps", () => {
  const saved = { ...process.env };
  let root = "";
  let repo = "";
  let dir = "";
  let tree = "";

  const git = (cwd: string, ...args: string[]) =>
    execFileSync(
      "git",
      ["-c", "user.name=t", "-c", "user.email=t@invalid", ...args],
      { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ).trim();

  const commitFile = (name: string, text: string) => {
    writeFileSync(join(repo, name), text);
    git(repo, "add", name);
    git(repo, "commit", "-q", "-m", name);
  };

  /** A branch off main that writes one file; its commit. */
  const branch = (name: string, file: string, text: string) => {
    git(repo, "checkout", "-q", "-b", name, "main");
    commitFile(file, text);
    const sha = git(repo, "rev-parse", "HEAD");
    git(repo, "checkout", "-q", "main");
    return sha;
  };

  const addWorktree = () =>
    git(repo, "worktree", "add", "-q", "--detach", tree, "main");
  const worktrees = () =>
    git(repo, "worktree", "list", "--porcelain").match(/^worktree /gm)?.length;

  beforeEach(() => {
    for (const key of Object.keys(process.env))
      if (key.startsWith("GIT_") || key === "EMAIL") delete process.env[key];
    root = realpathSync(mkdtempSync(join(tmpdir(), "train-budgets-test-")));
    repo = join(root, "repo");
    dir = join(root, "run");
    tree = join(dir, "tree");
    mkdirSync(repo);
    mkdirSync(dir);
    // A home without an identity, and git may not guess one.
    writeFileSync(join(root, ".gitconfig"), "[user]\nuseConfigOnly = true\n");
    Object.assign(process.env, {
      HOME: root,
      XDG_CONFIG_HOME: root,
      GIT_CONFIG_GLOBAL: join(root, ".gitconfig"),
      GIT_CONFIG_NOSYSTEM: "1",
    });
    git(repo, "init", "-q", "-b", "main");
    commitFile("a.txt", "base\n");
  });

  afterEach(() => {
    for (const key of Object.keys(process.env))
      if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
    rmSync(root, { recursive: true, force: true });
  });

  it("merges a clean head without any git identity", () => {
    const sha = branch("x", "b.txt", "x\n");
    addWorktree();
    expect(merge(tree, "x", sha)).toBeNull();
    expect(existsSync(join(tree, "b.txt"))).toBe(true);
  });

  it("reports a conflict, aborts it and leaves the tree clean", () => {
    const x = branch("x", "a.txt", "x\n");
    const y = branch("y", "a.txt", "y\n");
    addWorktree();
    expect(merge(tree, "x", x)).toBeNull();
    expect(merge(tree, "y", y)).toMatchObject({ ref: "y", files: ["a.txt"] });
    expect(git(tree, "status", "--porcelain")).toBe("");
    expect(readFileSync(join(tree, "a.txt"), "utf8")).toBe("x\n");
  });

  it("throws for a merge that fails without a conflict", () => {
    git(repo, "checkout", "-q", "--orphan", "unrelated");
    commitFile("c.txt", "c\n");
    const sha = git(repo, "rev-parse", "HEAD");
    git(repo, "checkout", "-q", "main");
    addWorktree();
    expect(() => merge(tree, "unrelated", sha)).toThrow(/failed/);
  });

  it("merges in its own tree whatever GIT_DIR it inherits", () => {
    const sha = branch("x", "b.txt", "x\n");
    addWorktree();
    const head = git(repo, "rev-parse", "HEAD");
    process.env.GIT_DIR = join(repo, ".git");
    process.env.GIT_WORK_TREE = repo;
    process.env.GIT_SSH_COMMAND = "ssh -v";
    expect(childEnv().GIT_SSH_COMMAND).toBe("ssh -v");
    expect(merge(tree, "x", sha)).toBeNull();
    delete process.env.GIT_DIR;
    delete process.env.GIT_WORK_TREE;
    expect(git(repo, "rev-parse", "HEAD")).toBe(head);
    expect(existsSync(join(tree, "b.txt"))).toBe(true);
  });

  it("removes the worktree with what a build left in it", () => {
    addWorktree();
    writeFileSync(join(tree, "a.txt"), "rewritten\n");
    writeFileSync(join(tree, "out.txt"), "built\n");
    remove(dir, tree, true, repo);
    expect(existsSync(dir)).toBe(false);
    expect(worktrees()).toBe(1);
  });

  it("runs no hook of the clone for the temporary tree", () => {
    const ran = join(root, "hook-ran");
    for (const hook of ["post-checkout", "reference-transaction"])
      writeFileSync(
        join(repo, ".git", "hooks", hook),
        `#!/bin/sh\ntouch '${ran}'\n`,
        { mode: 0o755 },
      );
    addTree(repo, tree, "main");
    writeFileSync(join(tree, "out.txt"), "built\n");
    remove(dir, tree, true, repo);
    expect(existsSync(ran)).toBe(false);
  });

  it("drops only its own entries of worktrees that are gone", () => {
    const other = join(root, "other");
    git(repo, "worktree", "add", "-q", "--detach", other, "main");
    addWorktree();
    rmSync(other, { recursive: true });
    rmSync(dir, { recursive: true });
    removeStale(repo, (path) => path === tree);
    expect(worktrees()).toBe(2);
  });

  it("removes what a half-done worktree add left", () => {
    addWorktree();
    remove(dir, tree, false, repo);
    expect(existsSync(dir)).toBe(false);
    expect(worktrees()).toBe(1);
  });
});

describe("interruption", () => {
  it("throws for a child that exits with a signal's code, not for git's 128", () => {
    expect(() => run(tmpdir(), "sh", ["-c", "exit 130"])).toThrow(
      /interrupted/,
    );
    expect(run(tmpdir(), "sh", ["-c", "exit 128"]).status).toBe(128);
  });

  // In a process of its own: the test sends it a real signal.
  it("notices a signal that arrived during a synchronous child", () => {
    const script = new URL("./train-budgets.mjs", import.meta.url).href;
    const r = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { spawnSync } from "node:child_process";
         import { checkpoint, watchSignals } from ${JSON.stringify(script)};
         watchSignals();
         spawnSync("sh", ["-c", "kill -TERM $PPID; sleep 0.2"]);
         await checkpoint().catch((e) => console.log(e.message));`,
      ],
      { encoding: "utf8" },
    );
    expect(r.stdout.trim()).toBe("interrupted by SIGTERM");
  });
});
