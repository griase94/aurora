/**
 * The rules in `.claude/rules/`: each is put before an agent as soon as it
 * opens a file its `paths` match. A rule that matches nothing, or names a skill
 * that is gone, fails without a sound: nobody misses a text that never came.
 */
import { spawnSync } from "node:child_process";
import { existsSync, globSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO } from "./lib/packages.mjs";
import { parseSkill } from "./lib/skills.mjs";

const RULES = join(REPO, ".claude/rules");
const SKILLS = join(REPO, ".claude/skills");
/** A rule is read beside the work, not instead of it: the skill holds the rest. */
const MOST_LINES = 30;

const tracked = new Set(
  spawnSync("git", ["ls-files", "-z"], { cwd: REPO, encoding: "utf8" })
    .stdout.split("\0")
    .filter(Boolean),
);

describe.each(readdirSync(RULES))("rule %s", (file) => {
  const text = readFileSync(join(RULES, file), "utf8");
  const rule = parseSkill(text);
  const paths = "fields" in rule ? rule.fields.get("paths") : undefined;
  const body = "body" in rule ? rule.body : "";

  it("has a head Claude Code can read", () => {
    expect(rule).not.toHaveProperty("error");
    expect("fields" in rule && [...rule.fields.keys()]).toEqual(["paths"]);
    expect(paths).toEqual(expect.arrayContaining([expect.any(String)]));
  });

  it("loads for files that exist", () => {
    for (const path of paths as string[]) {
      const hits = globSync(path, {
        cwd: REPO,
        exclude: (name) => name === "node_modules",
      });
      expect(
        hits.some((hit) => tracked.has(hit)),
        path,
      ).toBe(true);
    }
  });

  it("sends the agent to a skill that exists", () => {
    const named = [...body.matchAll(/skill\s+`([a-z-]+)`/g)].map(
      (m) => m[1] ?? "",
    );
    expect(named, "write: the skill `<name>`").not.toEqual([]);
    for (const name of named)
      expect(existsSync(join(SKILLS, name, "SKILL.md")), name).toBe(true);
  });

  it("stays short", () => {
    expect(text.trimEnd().split("\n").length).toBeLessThanOrEqual(MOST_LINES);
  });
});
