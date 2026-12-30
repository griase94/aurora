/**
 * The skill evals can run: every skill has a case, every case reads, and what
 * the runner takes from a session, a diff and a grader is what it says it takes.
 * Whether a skill works is what a round measures, not this test.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, matchesGlob } from "node:path";
import { describe, expect, it } from "vitest";
import { LEFT_OUT, loadTasks } from "./agent-tasks.mjs";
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
  hasSpoken,
  owners,
  settings,
  cut,
} from "./skill-evals.mjs";

const skills = loadSkills();
const cases = loadCases();

it("keeps the machine owner's own instructions out of a session, not the copy's", () => {
  const home = join(homedir(), ".claude");
  const copy = join(homedir(), "work/case-1");
  const out: string[] = JSON.parse(settings(copy, [])).claudeMdExcludes;
  const hit = (file: string) => out.some((glob) => matchesGlob(file, glob));
  expect(hit(join(home, "CLAUDE.md"))).toBe(true);
  expect(hit(join(copy, "CLAUDE.md"))).toBe(false);
  expect(hit(join(copy, ".claude/rules/components.md"))).toBe(false);
  // a config folder elsewhere does not take the home folder's file away
  expect(owners({ CLAUDE_CONFIG_DIR: "/config" })).toEqual([
    `${home}/**`,
    "/config/**",
  ]);
});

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

  it("a change that a case brings still fits this repository", () => {
    const patches = cases
      .map((c) => join(String(c.files), "change.patch"))
      .filter(existsSync);
    expect(patches.length).toBeGreaterThan(0);
    for (const patch of patches) {
      const r = spawnSync("git", ["apply", "--check", patch], {
        encoding: "utf8",
      });
      expect(r.stderr, patch).toBe("");
      expect(r.status, patch).toBe(0);
    }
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

it("a test that reads the cases stands where a copy for a run leaves it out with them", () => {
  // Elsewhere it would be red in every copy, and the agent would look for its cause.
  const reads = ["scripts", "tests", "packages", "apps"]
    .flatMap((root) =>
      readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter(
          (f) =>
            /\.(?:test|spec)\.[jt]s$/.test(f) && !/node_modules|dist\//.test(f),
        )
        .map((f) => join(root, f)),
    )
    .filter((f) =>
      /skills\/[a-z][\w-]*\/evals\b|lib\/skill-cases/.test(
        readFileSync(f, "utf8"),
      ),
    );
  expect(reads).toContain("tests/unit/skill-evals-gap.test.ts");
  expect(reads.filter((f) => !LEFT_OUT.includes(f))).toEqual([]);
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

it("a skill opened after the first edit counts as late", () => {
  const skill = (id: string, name: string) => [
    use(id, "Skill", { skill: name }),
    got(id, "loaded"),
  ];
  const edit = [use("2", "Edit", { file_path: "/w/a" }), got("2", "done")];
  const late = deeds([...skill("1", "a"), ...edit, ...skill("3", "b")]);
  expect(late.loaded).toEqual(["a", "b"]);
  expect(late.loadedFirst).toEqual(["a"]);
  // a run that writes nothing was never late
  expect(deeds(skill("1", "a")).loadedFirst).toEqual(["a"]);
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
    // its last word is out, and what it left running holds it open
    const word = `echo '{"type":"result"}'`;
    const quiet = { after: hasSpoken, seconds: 0.5 };
    const held = await guarded("sh", ["-c", `${word}; sleep 60 & wait`], {
      ...how,
      seconds: 20,
      quiet,
    });
    expect(held).toMatchObject({ late: false, cut: true, code: 0 });
    const more = `${word}; echo '{"type":"assistant"}'; sleep 1; ${word}`;
    const goesOn = await guarded("sh", ["-c", more], {
      ...how,
      seconds: 20,
      quiet,
    });
    expect(goesOn.cut).toBe(false);
    expect(goesOn.out.trim().split("\n")).toHaveLength(3);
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
