/**
 * The agent tasks (tests/agent-tasks) stay well formed: every task is named
 * after its file and says what it asks, every answer it loads exists, the
 * report counts, and nothing in the folder names a real person or a machine.
 * Whether a check tells a solved copy from an unsolved one is `prove`'s job:
 * it installs and builds, so it is not a unit test.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  namesSource,
  privateConfig,
} from "../apps/docs/scripts/private-names.mjs";
import { loadTasks, rates } from "./agent-tasks.mjs";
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
