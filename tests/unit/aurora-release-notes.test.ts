// @vitest-environment node
/**
 * `aurora-skills notes`: what an upgrade reads of a release, and the lines it
 * has to act on.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  main,
  repoFromPackage,
  summarise,
} from "../../packages/svelte/skills/aurora-upgrading/scripts/release-notes.mjs";

const body = (changes: string) =>
  `## Changes\n\n${changes}\n\n## Install\n\nWith aurora-pin …\n`;

/** A made-up owner, apart from the names: the scope check reads a written-out one as a wrong scope. */
const OWNER = "acme";

describe("the repository", () => {
  let root = "";
  /** An app with this pin, and an installed package that names this repository. */
  const app = (pin: string, repository?: unknown) => {
    root = mkdtempSync(join(tmpdir(), "aurora-notes-"));
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ dependencies: { "@aurora/svelte": pin } }),
    );
    const installed = join(root, "node_modules", "@aurora", "svelte");
    mkdirSync(installed, { recursive: true });
    writeFileSync(
      join(installed, "package.json"),
      JSON.stringify({ name: `@${OWNER}/aurora-svelte`, repository }, null, 2),
    );
    return root;
  };
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  });

  it("is the one the pin names", () => {
    const pin = `https://github.com/${OWNER}/aurora/releases/download/v0.1.0/${OWNER}-aurora-svelte-0.1.0.tgz`;
    expect(repoFromPackage(app(pin, "https://github.com/other/aurora"))).toBe(
      "acme/aurora",
    );
  });

  it.each([
    { type: "git", url: "git+https://github.com/acme/aurora.git" },
    { type: "git", url: "https://github.com/acme/aurora", directory: "x" },
  ])("is the installed package's for a pin without one: %o", (repository) => {
    expect(repoFromPackage(app("file:vendor/a.tgz", repository))).toBe(
      "acme/aurora",
    );
  });

  it("is asked for when nobody names it, with the list that needs no network", () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(main(["0.1.0", "0.2.0"], app("^0.1.0"))).toBe(2);
    expect(said.mock.calls.join("\n")).toMatch(
      /pass --repo <owner>\/aurora.*known-changes\.md/,
    );
  });
});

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
      "#217 Sheets join the overlay foundation (visible not stated, read pull request #217's Changelog yourself; codemods not stated, read pull request #217's Changelog yourself)",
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
      "#11 One thing (codemods not stated, read pull request #11's Changelog yourself)",
      "#12 Another thing (codemods not stated, read pull request #12's Changelog yourself)",
      "A third, written by hand (codemods not stated, read that pull request's Changelog yourself)",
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
      "#40 Dialogs close by one set of rules (visible not stated, read pull request #40's Changelog yourself; codemods not stated, read pull request #40's Changelog yourself)",
      "#41 The next entry (codemods not stated, read pull request #41's Changelog yourself)",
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
          "This is breaking for a wrapper of your own.",
          "",
          "Codemods: not stated",
        ].join("\n"),
      ),
    );
    // A note is one thing to read: its own sentences are not listed again.
    expect(act).toEqual(["upgrade note: A note's title"]);
  });

  it("takes a sentence that says a change is breaking, not one about words that break", () => {
    const list = (sentence: string) =>
      summarise(
        body(
          `### Rows (#60)\n\n${sentence}\n\nVisible in apps: none\n\nCodemods: none`,
        ),
      ).act;
    for (const sentence of [
      "Names break between words only.",
      "The label wraps instead of breaking at 200 % text.",
      "A line breaks after the unit. Nothing breaks.",
      "```md\nBreaking: an example\n```",
      "No breaking changes.",
      "This is not a breaking change.",
      "Nothing here is breaking.",
      "Use `break-words` on the cell; a non-breaking space stays.",
    ])
      expect(list(sentence), sentence).toEqual([]);
    for (const [sentence, says] of [
      ["This is a breaking change for wrappers."],
      ["A breaking change: `size` is gone."],
      ["### Breaking changes", "Breaking changes"],
      ["- `size` renamed (breaking).", "`size` renamed (breaking)"],
      ["This breaks an app that sets `size`."],
      ["Old links break."],
      ["It is no longer supported and breaks a build."],
      ["This is not only breaking for a wrapper, it removes `x`."],
      ["This does not just break a wrapper."],
      ["Nothing changes for Button but wrappers break."],
      ["Labels break into the old prop."],
      ["_Breaking:_ `size` is gone."],
    ] as [string, string?][])
      expect(list(sentence), sentence).toEqual([
        `#60 Rows (${says ?? sentence.replace(/\.$/, "")})`,
      ]);
    expect(list("- **Breaking:** `size` is gone.")).toEqual([
      "#60 Rows (**Breaking:** `size` is gone)",
    ]);
    expect(
      list("The pack grows. Breaking for a typed pack: add the letters."),
    ).toEqual(["#60 Rows (Breaking for a typed pack: add the letters)"]);
  });

  it.each([
    ["in a list", "- ```svelte\n  <A />\n  ```"],
    ["on one line", "```<A/>```"],
    ["that is never closed", "```svelte\n<A />"],
    ["that shows a heading", "~~~md\n### B (#9)\n~~~"],
    ["that shows the run's lines", "```md\nVisible in apps: none\n```"],
  ])("a code block %s hides nothing after it", (_, block) => {
    const { act } = summarise(
      body(
        `### Rows (#60)\n\n${block}\n\nVisible in apps: improvement\n\nCodemods: none\n\n### Next (#61)\n\nx\n\nVisible in apps: none\n\nCodemods: next-rule\n\n## Upgrade notes\n\n### A note\n\ntext`,
      ),
    );
    expect(act).toEqual([
      "#60 Rows (visible: improvement)",
      "#61 Next (codemods: next-rule)",
      "upgrade note: A note",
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
      "#30 Buttons (`loading` is `pending` now; this is breaking for a wrapper of your own; visible: improvement; codemods: button-variant-tone)",
    ]);
    expect(changes).not.toContain("## Install");
  });
});
