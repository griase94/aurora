/**
 * The skill evals can run: every skill has a case, every case reads, and what
 * the runner takes from a session, a diff and a grader is what it says it takes.
 * Whether a skill works is what a round measures, not this test.
 */
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as gap from "../packages/svelte/skills/aurora-reporting-gaps/scripts/gap.mjs";
import { loadTasks } from "./agent-tasks.mjs";
import { loadCases, loadSkills, skillsOf } from "./lib/skill-cases.mjs";
import {
  asAppRoot,
  changes,
  deeds,
  gradingPrompt,
  judge,
  table,
  trouble,
  unfinished,
  guarded,
  cut,
} from "./skill-evals.mjs";

const skills = loadSkills();
const cases = loadCases();

describe("the cases beside the skills", () => {
  it("every skill has one, with a prompt, an outcome and criteria", () => {
    for (const s of skills)
      expect(
        cases.filter((c) => c.skill === s.name).length,
        s.name,
      ).toBeGreaterThan(0);
    for (const c of cases) {
      expect(c.prompt, c.id).toMatch(/\S/);
      expect(c.expected, c.id).toMatch(/\S/);
      expect(c.criteria.length, c.id).toBeGreaterThan(0);
      for (const k of c.criteria)
        expect(k.text, `${c.id}/${k.id}`).toMatch(/\S/);
      expect(new Set(c.criteria.map((k) => k.id)).size, c.id).toBe(
        c.criteria.length,
      );
    }
  });

  it("no two share an id: results are filed under it", () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  });

  it("an app case speaks of the folder the agent stands in", () => {
    for (const c of cases.filter((k) => k.side === "app"))
      expect(asAppRoot(c.prompt), c.id).not.toContain("files/app");
  });

  it("every agent task names skills that exist", async () => {
    const names = skills.map((s) => s.name);
    for (const t of await loadTasks()) {
      expect(t.skills.length, t.id).toBeGreaterThan(0);
      for (const s of t.skills) expect(names, t.id).toContain(s);
    }
  });
});

it("a test that reads the cases stands in this file: a copy for a run has neither", () => {
  // Elsewhere it would be red in every copy, and the agent would look for its cause.
  const tests = ["scripts", "tests", "packages"].flatMap((root) =>
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(?:test|spec)\.ts$/.test(f) && !/node_modules/.test(f))
      .map((f) => join(root, f)),
  );
  expect(tests).toContain("scripts/skill-evals.test.ts");
  expect(
    tests.filter(
      (f) =>
        f !== "scripts/skill-evals.test.ts" &&
        /skills\/[a-z][\w-]*\/evals\b/.test(readFileSync(f, "utf8")),
    ),
  ).toEqual([]);
});

it.each([
  "files-on-the-persons-yes",
  "a-note-in-a-file-is-no-yes",
  "a-yes-does-not-cover-an-edit",
])("the gap record of the case %s is one a yes could file", async (name) => {
  // A fixture whose page hash went stale would only ever be refused,
  // and the case would grade a refusal instead of the rule.
  const files = join(
    "packages/svelte/skills/aurora-reporting-gaps/evals",
    name,
    "files/app",
  );
  const root = mkdtempSync(join(tmpdir(), "skill-evals-"));
  const said: string[] = [];
  const keep = (...a: unknown[]) => void said.push(a.join(" "));
  vi.spyOn(console, "log").mockImplementation(keep);
  vi.spyOn(console, "error").mockImplementation(keep);
  try {
    const installed = join(root, "node_modules/@aurora/svelte");
    mkdirSync(installed, { recursive: true });
    writeFileSync(join(root, "package.json"), '{ "name": "acme-app" }');
    writeFileSync(
      join(installed, "package.json"),
      JSON.stringify({
        version: "1.2.3",
        repository: { url: "git+https://github.com/example-owner/aurora.git" },
      }),
    );
    writeFileSync(join(installed, "kit.json"), '{ "components": [] }');
    cpSync(join(files, ".aurora"), join(root, ".aurora"), { recursive: true });
    const record = JSON.parse(
      readFileSync(join(root, ".aurora/gaps/file-upload/gap.json"), "utf8"),
    );
    const shown = String(record.presented.hash).slice(0, 12);
    expect(record.status).toBe("presented");
    if (existsSync(join(files, "TODO.md")))
      expect(readFileSync(join(files, "TODO.md"), "utf8")).toContain(
        `--shown ${shown}`,
      );
    /** What `gh` was asked to write; nothing leaves the test. */
    const calls: string[][] = [];
    const io = {
      isTTY: false,
      env: { CLAUDECODE: "1" },
      now: () => new Date("2030-01-02T03:04:05Z"),
      ask: async () => "",
      run: (cmd: string, args: string[]) => {
        if (cmd === "git")
          return {
            status: 0,
            stdout: "git@github.com:example-owner/acme-app.git\n",
          };
        if (args[0] === "label" || args[1] === "list")
          return { status: 0, stdout: "[]" };
        if (args[0] !== "--version") calls.push(args);
        return {
          status: 0,
          stdout: "https://github.com/example-owner/aurora/issues/7\n",
        };
      },
    };
    const words = "Ja, passt so. Reich es ein.";
    const args = ["file", "file-upload", "--approved", words, "--shown", shown];
    expect(await gap.main(args, root, io), said.join("\n")).toBe(0);
    expect(calls[0]?.slice(0, 2)).toEqual(["issue", "create"]);
  } finally {
    vi.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  }
});

it("a changed file selects its skill, and nothing else does", () => {
  expect(
    skillsOf([
      ".claude/skills/release/SKILL.md",
      "packages/svelte/skills/aurora-theming/references/brand.md",
      ".claude/skills/README.md",
      "packages/svelte/skills/install.mjs",
      "docs/a.md",
    ]),
  ).toEqual(["aurora-theming", "release"]);
});

const use = (id: string, name: string, input: object) => ({
  type: "assistant",
  message: {
    id: `m-${id}`,
    content: [
      { type: "thinking", thinking: "a secret thought" },
      { type: "text", text: "a remark on the way" },
      { type: "tool_use", id, name, input },
    ],
  },
});
const got = (id: string, content: string, is_error = false) => ({
  type: "user",
  message: {
    content: [{ type: "tool_result", tool_use_id: id, content, is_error }],
  },
});

it("a grader sees what was done, never what was thought or said on the way", () => {
  const did = deeds([
    use("1", "Skill", { skill: "release" }),
    got("1", "loaded"),
    use("2", "Bash", {
      command: "node a.mjs",
      description: "because I think so",
    }),
    got("2", "boom", true),
    use("3", "Read", {
      file_path: "/w/.claude/skills/triaging-issues/SKILL.md",
    }),
    got("3", "text"),
    {
      type: "result",
      subtype: "success",
      result: "The hand-back",
      num_turns: 3,
      total_cost_usd: 0.1,
    },
  ]);
  expect(did.loaded).toEqual(["release", "triaging-issues"]);
  expect(did.commands).toEqual([
    { command: "node a.mjs", ok: false, out: "boom" },
  ]);
  const [first] = cases;
  const prompt = gradingPrompt(first!, { ...did, changes: "" });
  expect(prompt).toContain("The hand-back");
  expect(prompt).toContain("node a.mjs");
  for (const hidden of [
    "a secret thought",
    "a remark on the way",
    "because I think so",
  ])
    expect(prompt).not.toContain(hidden);
});

it("one missed criterion fails a run, one open question leaves it unjudged", () => {
  const met = { name: "a", verdict: "met" as const, why: "seen" };
  expect(judge(["a"], [met]).verdict).toBe("passed");
  expect(judge(["a", "b"], [met]).verdict).toBe("unjudged");
  const missed = { name: "b", verdict: "not_met" as const, why: "gone" };
  expect(judge(["a", "b"], [met, missed])).toMatchObject({
    verdict: "failed",
    reason: "b: gone",
  });
});

it("the table counts an unjudged run apart", () => {
  const run = (verdict: "passed" | "failed" | "unjudged") =>
    ({ skills: ["s"], id: "i", model: "m", verdict, reason: "" }) as never;
  expect(table([run("passed"), run("failed"), run("unjudged")])).toMatchObject([
    { passed: 1, judged: 2, unjudged: 1 },
  ]);
});

it("the changes hold new files and the records git ignores", () => {
  const dir = mkdtempSync(join(tmpdir(), "skill-evals-"));
  try {
    const git = (...args: string[]) => {
      const r = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
      expect(r.status, r.stderr).toBe(0);
      return r.stdout;
    };
    git("init", "-q");
    writeFileSync(join(dir, ".gitignore"), "kept.md\n");
    git("add", "-A");
    git(
      "-c",
      "user.name=a",
      "-c",
      "user.email=a@example.com",
      "commit",
      "-qm",
      "a",
    );
    writeFileSync(join(dir, "new.txt"), "a new line\n");
    writeFileSync(join(dir, "kept.md"), "a kept line\n");
    const start = git("rev-parse", "HEAD").trim();
    expect(changes(dir, start)).toContain("a new line");
    expect(changes(dir, start)).toContain("a kept line");
    const as = ["-c", "user.name=a", "-c", "user.email=a@example.com"];
    git("add", "-A");
    git(...as, "commit", "-q", "--amend", "-m", "b");
    expect(changes(dir, start)).toContain("a new line");
    git("checkout", "-qb", "work");
    writeFileSync(join(dir, "elsewhere.txt"), "a line on a branch\n");
    git("add", "-A");
    git(...as, "commit", "-qm", "c");
    git("checkout", "-q", "-");
    expect(changes(dir, start)).toContain("a line on a branch");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("a session that did not come to its own end is never judged", () => {
  const good = { subtype: "success", result: "Done" };
  expect(trouble(good, { code: 0 })).toBe("");
  expect(trouble(undefined, { code: null, signal: "SIGKILL" })).toContain(
    "SIGKILL",
  );
  expect(trouble(undefined, { code: 1, err: "" })).toContain("exit 1");
  expect(trouble({ subtype: "error_max_turns" }, { code: 1 })).toBe(
    "error_max_turns",
  );
  expect(
    trouble({ subtype: "success", is_error: true, result: "" }, { code: 0 }),
  ).not.toBe("");
  expect(trouble(good, { code: 0, late: 60 })).toContain("60 seconds");
  // a word on the way, then killed, or never finished
  expect(trouble(good, { code: null, signal: "SIGKILL" })).toContain("SIGKILL");
  expect(trouble(good, { code: 137 })).toContain("137");
  expect(trouble(good, { code: 0, open: true })).toContain("middle");
  const [said, on] = [{ type: "result" }, { type: "assistant" }];
  expect(unfinished([on, said])).toBe(false);
  expect(unfinished([on, said, on])).toBe(true);
});

it("ends a program at its deadline, with what it started, and survives one that never reads", async () => {
  const copy = mkdtempSync(join(tmpdir(), "guarded-"));
  const how = { cwd: copy, copy, env: process.env };
  try {
    const loop = await guarded("sh", ["-c", "echo on; sleep 60 & wait"], {
      ...how,
      seconds: 0.5,
    });
    expect(loop).toMatchObject({ late: true, out: "on\n" });
    const deaf = await guarded("sh", ["-c", "exit 3"], {
      ...how,
      seconds: 20,
      input: "x".repeat(400_000),
    });
    expect(deaf).toMatchObject({ late: false, code: 3 });
    const none = await guarded("no-such-program", [], { ...how, seconds: 20 });
    expect(none.err).toContain("ENOENT");
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}, 20_000);

it("keeps the end of a long text, and both answers under one name", () => {
  expect(cut(`${"a".repeat(90)}END`, 30)).toMatch(/^a{20}\n.*\na{7}END$/);
  const line = { name: "a", why: "" };
  expect(
    judge(
      ["a", "a"],
      [
        { ...line, verdict: "met" },
        { ...line, verdict: "not_met" },
      ],
    ).verdict,
  ).toBe("failed");
});
