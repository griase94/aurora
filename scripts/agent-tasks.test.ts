/**
 * The agent tasks (tests/agent-tasks) stay well formed: every task is named
 * after its file and says what it asks, every answer it loads exists, the
 * report counts, and nothing in the folder names a real person or a machine.
 * Whether a check tells a solved copy from an unsolved one is `prove`'s job:
 * it installs and builds, so it is not a unit test.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  namesSource,
  privateConfig,
} from "../apps/docs/scripts/private-names.mjs";
import {
  copyToolkit,
  helpers,
  isCopy,
  loadTasks,
  rates,
  withoutTasks,
  withoutTaskSentences,
} from "./agent-tasks.mjs";
import { REPO } from "./lib/packages.mjs";

const TASKS = join(REPO, "tests/agent-tasks");
const files = readdirSync(TASKS)
  .filter((f) => f.endsWith(".task.mjs"))
  .sort();
const tasks = await loadTasks();

describe("agent tasks", () => {
  it("every task has its file's name, a side, a title and a prompt", () => {
    expect(tasks.map((t) => t.id)).toEqual(
      files.map((f) => basename(f, ".task.mjs")),
    );
    for (const t of tasks) {
      expect(["toolkit", "app"], t.id).toContain(t.side);
      expect(t.title, t.id).toMatch(/\S/);
      expect(t.prompt, t.id).toMatch(/\S/);
      expect(typeof t.solve, t.id).toBe("function");
      expect(typeof t.check, t.id).toBe("function");
    }
  });

  it("every answer a task loads exists, and none is left over", () => {
    const named = new Set(
      files.flatMap((f) =>
        [
          ...readFileSync(join(TASKS, f), "utf8").matchAll(
            /\bsolution\("([^"]+)"\)/g,
          ),
        ].map((m) => m[1] ?? ""),
      ),
    );
    for (const name of named)
      expect(existsSync(join(TASKS, "solutions", name)), name).toBe(true);
    expect(readdirSync(join(TASKS, "solutions")).sort()).toEqual(
      [...named].sort(),
    );
  });

  it("names no private name and no path of a machine", () => {
    const { names, denylist } = privateConfig();
    const found = [
      new RegExp(namesSource(names)),
      ...denylist.map((d) => d.re),
    ];
    found.push(/\/(Users|home)\/\w/);
    const hits = readdirSync(TASKS, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => join(e.parentPath, e.name))
      .filter((p) => found.some((re) => re.test(readFileSync(p, "utf8"))));
    expect(hits).toEqual([]);
  });
});

// A task plants its defect in the library's own files. When one of them is
// rewritten the task no longer starts, and nobody notices before the next run.
describe("a library task still fits the library", async () => {
  const toolkit = (await loadTasks()).filter((t) => t.side === "toolkit");
  it.each(toolkit.map((t) => [t.id, t] as const))("%s", (_, task) => {
    const dir = mkdtempSync(join(tmpdir(), "agent-tasks-fit-"));
    try {
      copyToolkit(dir, "HEAD");
      const h = helpers(dir);
      task.seed?.(h);
      // The answer up to its first command: that needs an install, and `prove` runs it.
      const command = new Error("a command");
      const run = () => {
        throw command;
      };
      try {
        task.solve({ ...h, run });
      } catch (error) {
        if (error !== command) throw error;
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("a copy", () => {
  it("does not say that it is measured", () => {
    const notes = readFileSync(join(REPO, "AGENTS.md"), "utf8");
    const left = withoutTasks(notes);
    expect(notes).toContain("agent-tasks");
    expect(left).not.toContain("agent-tasks");
    // whole lines went, and only the ones about the tasks
    const lines = (text: string) => text.split("\n").filter(Boolean);
    const kept = lines(left);
    const gone = lines(notes).filter((l) => !kept.includes(l));
    expect(lines(notes).filter((l) => kept.includes(l))).toEqual(kept);
    expect(gone.length).toBeLessThan(10);
  });

  it("leaves no sentence in a skill that names a file it lacks", () => {
    const step = [
      "5. **Guard it.** Write a test.",
      "6. **Run it again**, same prompt. Where",
      "   a task of `scripts/agent-tasks.mjs` covers it, use that one: a",
      "   script says whether it is right (`tests/agent-tasks/README.md`). Right",
      "   outcome: done.",
      "",
      "## Next",
      "",
      "- One more thing",
      "",
    ].join("\n");
    expect(withoutTaskSentences(step)).toBe(
      [
        "5. **Guard it.** Write a test.",
        "6. **Run it again**, same prompt. Right",
        "   outcome: done.",
        "",
        "## Next",
        "",
        "- One more thing",
        "",
      ].join("\n"),
    );
    // a paragraph of its own goes whole and takes no heading with it
    expect(
      withoutTaskSentences("## A\n\nSee scripts/agent-tasks.mjs\n\n## B\n"),
    ).toBe("## A\n\n## B\n");
    const other = "Read e.g. `a.md`. Then go on.\n";
    expect(withoutTaskSentences(other)).toBe(other);
  });

  it("is told from every other folder", () => {
    expect(isCopy(REPO)).toBe(false);
    expect(isCopy(join(REPO, "tests"))).toBe(false);
  });
});

describe("a mistake in the call is no result of a run", () => {
  const call = (...args: string[]) => {
    const r = spawnSync(
      process.execPath,
      [join(REPO, "scripts/agent-tasks.mjs"), ...args],
      { encoding: "utf8" },
    );
    return `${r.status} ${r.stderr}`;
  };
  const outside = mkdtempSync(join(tmpdir(), "agent-tasks-test-"));
  afterAll(() => rmSync(outside, { recursive: true }));

  it("refuses a commit for an app task, which measures a pack", () => {
    expect(
      call("prepare", "build-list-page", outside, "--ref", "HEAD"),
    ).toMatch(/^2 .*measures the tarballs in --pack/);
  });

  it("refuses a folder in this repository", () => {
    expect(
      call("prepare", "triage-gap-reports", join(REPO, "tests/copy")),
    ).toMatch(/^2 .*inside this repository/);
  });

  it("refuses to judge or to empty a folder it did not make", () => {
    const file = join(outside, "mine.txt");
    const json = join(outside, "verdict.json");
    writeFileSync(file, "mine");
    expect(
      call("check", "triage-gap-reports", outside, "--json", json),
    ).toMatch(/^2 .*not a copy/);
    expect(call("prepare", "triage-gap-reports", outside, "--reuse")).toMatch(
      /^2 .*not a copy/,
    );
    expect(existsSync(json)).toBe(false);
    expect(readFileSync(file, "utf8")).toBe("mine");
  });
});

describe("rates", () => {
  it("counts runs, passes and what failed, per task", () => {
    const ok = { name: "a", ok: true };
    const bad = { name: "b", ok: false };
    expect(
      rates([
        { task: "one", passed: true, results: [ok] },
        { task: "one", passed: false, results: [ok, bad] },
        { task: "one", passed: false, results: [bad] },
        { task: "two", passed: true, results: [ok] },
      ]),
    ).toEqual({
      one: { runs: 3, passed: 1, failed: { b: 2 } },
      two: { runs: 1, passed: 1, failed: {} },
    });
  });

  it("has nothing to say about no runs", () => {
    expect(rates([])).toEqual({});
  });
});
