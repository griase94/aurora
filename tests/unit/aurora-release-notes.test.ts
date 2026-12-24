// @vitest-environment node
/**
 * `aurora-skills notes`: what an upgrade reads of a release, and the lines it
 * has to act on.
 */
import { describe, expect, it } from "vitest";
import { summarise } from "../../packages/svelte/skills/aurora-upgrading/scripts/release-notes.mjs";

const body = (changes: string) =>
  `## Changes\n\n${changes}\n\n## Install\n\nWith aurora-pin …\n`;

describe("the lines to act on", () => {
  it("names the pull request behind a line that is not stated", () => {
    const { act } = summarise(
      body(
        [
          "### Sheets join the overlay foundation (#217)",
          "",
          "- A refused close now refuses the drag as well.",
          "",
          "Visible in apps: not stated",
          "",
          "Codemods: not stated",
        ].join("\n"),
      ),
    );
    expect(act).toEqual([
      "Visible in apps: not stated -> read pull request #217's Changelog yourself",
      "Codemods: not stated -> read pull request #217's Changelog yourself",
    ]);
  });

  it("keeps the entries of one release apart", () => {
    const { act } = summarise(
      body(
        [
          "### One thing (#11)",
          "",
          "Codemods: not stated",
          "",
          "### Another thing (#12)",
          "",
          "Codemods: not stated",
          "",
          "### A third, written by hand",
          "",
          "Codemods: not stated",
        ].join("\n"),
      ),
    );
    expect(act).toEqual([
      "Codemods: not stated -> read pull request #11's Changelog yourself",
      "Codemods: not stated -> read pull request #12's Changelog yourself",
      "Codemods: not stated -> read that pull request's Changelog yourself",
    ]);
  });

  it("takes the pull request from the entry's heading, not from a heading inside its Changelog", () => {
    const { act } = summarise(
      body(
        [
          "### Dialogs close by one set of rules (#40)",
          "",
          "### Migration",
          "",
          "Rename the prop.",
          "",
          "### After the sheet work (#9)",
          "",
          "```md",
          "### A heading in an example (#7)",
          "```",
          "",
          "Visible in apps: not stated",
          "",
          "Codemods: not stated",
          "",
          "### The next entry (#41)",
          "",
          "Codemods: not stated",
        ].join("\n"),
      ),
    );
    expect(act).toEqual([
      "Visible in apps: not stated -> read pull request #40's Changelog yourself",
      "Codemods: not stated -> read pull request #40's Changelog yourself",
      "Codemods: not stated -> read pull request #41's Changelog yourself",
    ]);
  });

  it("takes only the release run's own lines, not a sentence with the same words", () => {
    const { act } = summarise(
      body(
        [
          "### Notes (#50)",
          "",
          "The list names the pull request behind a line that is not stated.",
          "",
          "Visible in apps: none",
          "",
          "Codemods: none",
          "",
          "## Upgrade notes",
          "",
          "### A note's title",
          "",
          "Codemods: not stated",
        ].join("\n"),
      ),
    );
    // Under the notes no pull request is in reach any more.
    expect(act).toEqual([
      "Codemods: not stated -> read that pull request's Changelog yourself",
    ]);
  });

  it("lists a named codemod, a visible change and a breaking note, and no line that says none", () => {
    const { act, changes } = summarise(
      body(
        [
          "### Buttons (#30)",
          "",
          "- `loading` is `pending` now; this is breaking for a wrapper of your own.",
          "",
          "Visible in apps: improvement",
          "",
          "Codemods: button-variant-tone",
          "",
          "### Docs (#31)",
          "",
          "Visible in apps: none",
          "",
          "Codemods: none",
        ].join("\n"),
      ),
    );
    expect(act).toEqual([
      "- `loading` is `pending` now; this is breaking for a wrapper of your own.",
      "Visible in apps: improvement",
      "Codemods: button-variant-tone",
    ]);
    expect(changes).not.toContain("## Install");
  });
});
