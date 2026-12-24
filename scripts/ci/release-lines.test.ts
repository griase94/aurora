import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { releaseNotes } from "../release.mjs";
import { releaseLineProblems } from "./release-lines.mjs";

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

describe("the lines a release quotes", () => {
  it.each(["fix", "improvement", "**none**", "improvement. Every field"])(
    "reads %s",
    (answer) => {
      expect(releaseLineProblems(body(`Visible in apps: ${answer}`))).toEqual(
        [],
      );
    },
  );

  it.each([
    "Visible in apps: change",
    "Visible in apps: nothing changes in the look",
    "Visible in apps:",
    "Visible in apps: <!-- fix | improvement | none -->",
    "Visible in apps: fix | improvement | none",
    "",
  ])("refuses %j", (line) => {
    const problems = releaseLineProblems(body(line));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("Visible in apps");
    expect(problems[0]).toContain("`improvement`");
  });

  it("asks for a Changelog and for the codemods", () => {
    const filled = "Visible in apps: fix\n\nCodemods: none";
    for (const empty of ["", "None.\n\n"])
      expect(
        releaseLineProblems(`## Changelog\n\n${empty}${filled}`),
      ).toHaveLength(1);
    expect(releaseLineProblems(body("Visible in apps: fix", ""))).toHaveLength(
      1,
    );
  });

  it("does not take `none` beside a note that says a look changed", () => {
    const none = body("Visible in apps: none");
    const same = { components: ["field"], look: "same", why: "A comment." };
    expect(releaseLineProblems(none, [note(same)])).toEqual([]);
    expect(releaseLineProblems(none, [changed])).toHaveLength(1);
    expect(
      releaseLineProblems(body("Visible in apps: improvement"), [changed]),
    ).toEqual([]);
  });

  it("refuses the template as it comes, and what it takes is never unstated", () => {
    const template = readFileSync(".github/pull_request_template.md", "utf8");
    expect(releaseLineProblems(template)).toHaveLength(3);
    const text = body("Visible in apps: fix");
    expect(releaseLineProblems(text)).toEqual([]);
    const notes = releaseNotes({
      version: "0.4.0",
      prs: [{ number: 1, title: "T", body: text, labels: ["aurora:patch"] }],
      repository: "o/aurora",
      packages: ["@o/aurora-svelte"],
    });
    expect(notes).not.toContain("not stated");
  });
});
