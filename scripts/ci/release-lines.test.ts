import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { releaseNotes } from "../release.mjs";
import { doubtsNone, isQuoted, releaseLineProblems } from "./release-lines.mjs";

const body = (visible: string, codemods = "Codemods: none") =>
  `## Why\n\nx\n\n## Changelog\n\nDialog: the rest of a press does nothing.\n\n${visible}\n\n${codemods}\n\n## Tests\n`;
const note = (look: object) =>
  `# A title\n\n- Text.\n\n\`\`\`json aurora-entry\n${JSON.stringify({ changes: [look] })}\n\`\`\`\n`;
const changed = note({
  components: ["app-shell"],
  look: "changed",
  was: "One ground.",
  now: "A sheet.",
  keep: { css: ":root { --au-a: 0px; }" },
});

/** What the release run writes about a pull request with this text. */
const printed = (text: string) =>
  releaseNotes({
    version: "0.4.0",
    prs: [{ number: 1, title: "T", body: text, labels: ["aurora:patch"] }],
    repository: "o/aurora",
    packages: ["@o/aurora-svelte"],
  });

describe("the lines a release quotes", () => {
  it.each([
    "Visible in apps: fix",
    "Visible in apps: `improvement`",
    "Visible in apps: **none**",
    "**Visible in apps**: fix",
    "**Visible in apps:** fix",
    'Visible in apps: improvement, `size="a|b"`',
  ])("reads %j, and the release prints it", (line) => {
    for (const text of [body(line), body(line).replaceAll("\n", "\r\n")]) {
      expect(releaseLineProblems(text)).toEqual([]);
      const notes = printed(text);
      expect(notes).toMatch(/^Visible in apps: (fix|improvement|none)$/m);
      expect(notes).toMatch(/^Codemods: none$/m);
    }
  });

  it.each([
    "Visible in apps: change",
    "Visible in apps: nothing changes in the look",
    "Visible in apps:",
    "Visible in apps: <!-- fix | improvement | none -->",
    "Visible in apps: fix | improvement | none",
    "Visible in apps: fix / improvement / none",
    "Visible in apps:\n\nNone of this is seen.",
    "",
  ])("refuses %j", (line) => {
    const problems = releaseLineProblems(body(line));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("Visible in apps");
    expect(problems[0]).toContain("`improvement`");
  });

  it("asks for a Changelog and for the codemods", () => {
    const filled = "Visible in apps: fix\n\nCodemods: none";
    expect(releaseLineProblems(`## Changelog\n\n${filled}`)).toHaveLength(1);
    for (const odd of [
      "",
      "Codemods:",
      "Codemods: not stated",
      "Codemods: none | <ids>",
    ])
      expect(
        releaseLineProblems(body("Visible in apps: fix", odd)),
      ).toHaveLength(1);
    const bold = body("Visible in apps: fix", "**Codemods**: none");
    expect(releaseLineProblems(bold)).toEqual([]);
    expect(printed(bold)).toMatch(/^Codemods: none$/m);
  });

  it("asks about `none` beside a note that says a look changed", () => {
    const none = body("Visible in apps: none");
    const same = { components: ["field"], look: "same", why: "A comment." };
    expect(doubtsNone(none, [note(same)])).toBe(false);
    expect(doubtsNone(none, [changed])).toBe(true);
    expect(doubtsNone(body("Visible in apps: improvement"), [changed])).toBe(
      false,
    );
  });

  it("are asked for where a release quotes the pull request", () => {
    expect(isQuoted(true, ["aurora:skip"])).toBe(true);
    expect(isQuoted(false, ["ci:full", "aurora:patch"])).toBe(true);
    expect(isQuoted(false, ["ci:full", "aurora:skip"])).toBe(false);
  });

  it("refuses the template as it comes", () => {
    const template = readFileSync(".github/pull_request_template.md", "utf8");
    expect(releaseLineProblems(template)).toHaveLength(3);
  });
});
