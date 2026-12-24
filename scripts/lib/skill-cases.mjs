/**
 * The test cases that lie beside the skills (`<skill>/evals/<case>/`), read
 * from Claude Code's plugin eval format: `prompt.md` with its limits,
 * `case.yaml` with the expected outcome, `graders/*.md` with one criterion each.
 * `scripts/skill-evals.mjs` runs them; `scripts/skill-evals.test.ts` keeps them readable.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parse as parseYaml } from "yaml";
import { REPO } from "./packages.mjs";

/** The two sets of skills: for work on this repository, and for apps that use Aurora. */
export const SKILL_SETS = /** @type {const} */ ([
  { side: "toolkit", dir: ".claude/skills" },
  { side: "app", dir: "packages/svelte/skills" },
]);

/**
 * @typedef {{ id: string, text: string }} Criterion
 * @typedef {{
 *   id: string, skill: string, side: "toolkit" | "app", dir: string,
 *   prompt: string, expected: string, criteria: Criterion[],
 *   maxTurns: number, timeoutSeconds: number, tools: string[], files?: string,
 * }} Case
 */

/** @param {string} text @returns {{ head: Record<string, any>, body: string }} */
export function split(text) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  return m
    ? { head: parseYaml(m[1] ?? "") ?? {}, body: (m[2] ?? "").trim() }
    : { head: {}, body: text.trim() };
}

const folders = (/** @type {string} */ dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
        .sort()
    : [];

/** Every skill of both sets. @param {string} [root] */
export const loadSkills = (root = REPO) =>
  SKILL_SETS.flatMap(({ side, dir }) =>
    folders(join(root, dir))
      .filter((name) => existsSync(join(root, dir, name, "SKILL.md")))
      .map((name) => ({ name, side, dir: join(dir, name) })),
  );

/** @param {string} [root] @returns {Case[]} */
export function loadCases(root = REPO) {
  return loadSkills(root).flatMap((skill) => {
    const evals = join(root, skill.dir, "evals");
    return folders(evals).map((name) => {
      const at = join(evals, name);
      const { head, body } = split(readFileSync(join(at, "prompt.md"), "utf8"));
      const about = parseYaml(readFileSync(join(at, "case.yaml"), "utf8"));
      return {
        id: name,
        skill: skill.name,
        side: skill.side,
        dir: relative(root, at),
        prompt: body,
        expected: String(about.expected_outcome ?? "").trim(),
        criteria: readdirSync(join(at, "graders"))
          .filter((f) => f.endsWith(".md"))
          .sort()
          .map((f) => ({
            id: f.replace(/^\d+-|\.md$/g, ""),
            text: split(readFileSync(join(at, "graders", f), "utf8")).body,
          })),
        maxTurns: Number(head.max_turns ?? 40),
        timeoutSeconds: Number(head.timeout_seconds ?? 1200),
        tools: head.allowed_tools ?? ["Read", "Skill", "Bash"],
        ...(existsSync(join(at, "files")) && { files: join(at, "files") }),
      };
    });
  });
}

/**
 * A short name for a skill's text, its references and scripts included and its
 * cases left out: two rounds with the same print measured the same skill.
 * @param {string} dir @param {string[]} [without] files to leave out
 */
export function fingerprint(dir, without = []) {
  const hash = createHash("sha256");
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)))
    .filter((p) => !p.startsWith("evals/") && !without.includes(p))
    .sort();
  for (const f of files)
    hash.update(`${f}\0`).update(readFileSync(join(dir, f)));
  return hash.digest("hex").slice(0, 10);
}

/** The skills whose folder one of these files lies in. @param {string[]} changed */
export const skillsOf = (changed) =>
  [
    ...new Set(
      changed
        .flatMap((f) =>
          SKILL_SETS.flatMap(({ dir }) =>
            f.startsWith(`${dir}/`) ? [f.slice(dir.length + 1).split("/")] : [],
          ),
        )
        .filter((parts) => parts.length > 1)
        .map((parts) => String(parts[0])),
    ),
  ].sort();
