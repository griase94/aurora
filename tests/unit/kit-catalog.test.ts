// @vitest-environment node
/**
 * The catalogue an agent chooses a component from is the "When to use" chapter
 * of every page, read by apps/docs/scripts/kit-index.ts. A chapter it misreads
 * is a wrong recommendation nobody sees, so these tests hold the parser on small
 * chapters, and every real page to a chapter without problems whose Instead
 * rows name components the library ships.
 */
import { describe, expect, it, vi } from "vitest";

// The monorepo's index, as kit-index.test.ts reads it: set before the
// generators load.
vi.hoisted(() => {
  process.env["KIT_APP_ROOT"] ??= new URL("../..", import.meta.url).pathname;
});
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { kitTargets } from "../../apps/docs/scripts/kit-gen";
import {
  chapterProblems,
  componentFacts,
  componentMd,
  componentRows,
  publicFacts,
  unresolvedTargets,
  whenToUse,
} from "../../apps/docs/scripts/kit-index";

const REPO = resolve(__dirname, "..", "..");

/** Findings that stay until someone decides them: "<component>: <finding>" → why. */
const KNOWN: Record<string, string> = {
  "Checkbox: CheckboxRow":
    "ships from the checkbox entry, but has no index entry of its own",
};

const components = componentFacts(kitTargets(), []);

const chapter = (body: string, head = "## 03 When to use") =>
  `# Thing\n\n${head}\n\n${body}\n\n## 04 Variants\n\n- Not in the chapter.\n`;

describe("the When to use parser", () => {
  it("reads each of the five blocks", () => {
    const mdx = chapter(
      [
        "**Yes**",
        "- When a click does something.",
        "**No**:",
        "- For plain navigation.",
        "**Instead** —",
        "- Several equal options → SegmentedControl.",
        "**Ask first**",
        "- Can it be undone? Then no dialog: act, and offer\n  the way back. Clear?",
        "**Also called**",
        "modal, lightbox,",
        "pop-up.",
        "",
        "- lightbox, Overlay window",
      ].join("\n\n"),
    );
    expect(whenToUse(mdx)).toEqual({
      yes: ["When a click does something."],
      no: ["For plain navigation."],
      instead: [{ when: "Several equal options", use: "SegmentedControl." }],
      ask: [
        {
          question: "Can it be undone?",
          decides: "Then no dialog: act, and offer the way back. Clear?",
        },
      ],
      alsoCalled: ["modal", "lightbox", "pop-up", "Overlay window"],
    });
  });

  it.each(["## When to use", "## 2 When to use", "## 02 When to use"])(
    "finds the chapter under %s",
    (head) => {
      expect(whenToUse(chapter("**Yes**\n\n- For a task.", head)).yes).toEqual([
        "For a task.",
      ]);
    },
  );

  it("reads past a JSX block, a comment and a code fence", () => {
    const mdx = chapter(
      [
        "**Yes**\n\n- For a task.",
        '<Canvas\n  of={Stories.A}\n  onReady={() => "**No**"}\n/>',
        "<KitExample>\n\n- Not a bullet.\n\n</KitExample>",
        "{/* **Kinds**\n\n- Not a bullet. */}",
        "```md\n## Not a chapter\n**Kinds**\n- Not a bullet.\n```",
        "**No**\n\n- For another.",
      ].join("\n\n"),
    );
    expect(whenToUse(mdx)).toMatchObject({
      yes: ["For a task."],
      no: ["For another."],
    });
    expect(chapterProblems(mdx)).toEqual([]);
  });

  it("ends the blocks at a sub-heading: its table is the page's prose", () => {
    const mdx = chapter(
      "**No**\n\n- For long labels.\n\n### Choosing\n\nPick by the job.\n\n| Job | Component |\n| --- | --- |\n| One value | `Tabs` |",
    );
    expect(whenToUse(mdx).no).toEqual(["For long labels."]);
    expect(chapterProblems(mdx)).toEqual([]);
  });

  it("never gives an unknown block's bullets to the block before it", () => {
    const mdx = chapter(
      "**Instead**\n\n- A list → Table.\n\n**Kinds**\n\n- One kind → Popover.",
    );
    expect(whenToUse(mdx).instead).toEqual([{ when: "A list", use: "Table." }]);
    expect(chapterProblems(mdx)).toEqual(['unknown block "**Kinds**"']);
  });

  it.each([
    ["**Ask first**\n\n- Decide the size.", /without a question mark/],
    ["**Ask first**\n\n- Is it long? Yes → Select.", /"→" belongs in/],
    ["**Ask first**\n\n- Is it long?", /does not say what/],
    ["**Yes**\n\n- One.\n\n**Yes**\n\n- Two.", /"\*\*Yes\*\*" appears twice/],
    ["**No**\n\n- One.\n\n| a | b |", /table row inside "\*\*No\*\*"/],
  ])("reports a problem: %j", (body, message) => {
    const problems = chapterProblems(chapter(body));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
  });

  it("a table row never lands in its block", () => {
    const mdx = chapter("**No**\n\n- One.\n| a | b |\n| - | - |");
    expect(whenToUse(mdx).no).toEqual(["One."]);
  });

  it("a page without the chapter has no blocks and no problem", () => {
    const mdx = "# Thing\n\n## 01 Look\n\n**Kinds**\n";
    expect(whenToUse(mdx).yes).toEqual([]);
    expect(chapterProblems(mdx)).toEqual([]);
  });
});

describe("Instead targets", () => {
  it.each([
    ["`ui/select` or `ui/no-such-thing`", ["ui/no-such-thing"]],
    ["`Select`, or `NoSuchThing` on a phone", ["NoSuchThing"]],
    ["layout/NoSuchThing for a page", ["layout/NoSuchThing"]],
    ['`<NoSuchThing mode="x" />`', ["NoSuchThing"]],
    ["`Dialog.Content`", []],
    ["Components/Status & identity/StatusPill", []],
    ['`ui/tabs` with `variant="lens"` and `label`, at a `URL`', []],
    ["the app's own error page", []],
  ])("%s", (text, missing) => {
    expect(unresolvedTargets(text, components)).toEqual(missing);
  });

  it("each row names the components it resolves to, in order", () => {
    const targets = (name: string, when: RegExp) =>
      components
        .find((c) => c.name === name)
        ?.instead.find((i) => when.test(i.when))?.targets;
    expect(targets("OptionGrid", /^Many options/)).toEqual([
      "Select",
      "Combobox",
    ]);
    expect(targets("Popover", /^A decision/)).toEqual(["Dialog"]);
    expect(targets("QuietAction", /^Inline navigation/)).toEqual([]);
  });
});

describe("the emitted facts", () => {
  const row = {
    ...components.find((c) => c.name === "Popover")!,
    ask: [{ question: "Is it a list of actions?", decides: "Then a menu." }],
    alsoCalled: ["flyout"],
    instead: [{ when: "A choice", use: "x", targets: ["Dialog", "Hidden"] }],
  };

  it("the component's Markdown prints both lists after Instead", () => {
    const [full] = componentRows([row], {
      status: [],
      usage: [],
      changelog: [],
    });
    const md = componentMd(full!);
    expect(md).toContain(
      "## Ask first\n\n- Is it a list of actions? Then a menu.\n\n## Also called\n\n- flyout\n",
    );
    expect(md.indexOf("## Instead")).toBeLessThan(md.indexOf("## Ask first"));
  });

  it("the public facts carry them, and name only the listed components", () => {
    const pub = publicFacts(row, { known: new Map([["Dialog", "dialog"]]) });
    expect(pub.ask).toEqual(row.ask);
    expect(pub.alsoCalled).toEqual(row.alsoCalled);
    expect(pub.instead[0]?.targets).toEqual(["Dialog"]);
  });
});

describe("the real pages", () => {
  const pages = ["packages/svelte/src/lib/components", "apps/docs/src/lib/kit"]
    .map((dir) => join(REPO, dir))
    .filter((dir) => existsSync(dir))
    .flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((f) => f.endsWith(".mdx"))
        .map((f) => join(dir, f)),
    );

  it("every chapter reads without a problem", () => {
    expect(pages.length).toBeGreaterThan(30);
    const found = pages.flatMap((page) =>
      chapterProblems(readFileSync(page, "utf8")).map(
        (p) => `${page.slice(REPO.length + 1)}: ${p}`,
      ),
    );
    expect(found).toEqual([]);
  });

  it("every Instead row names components the library ships", () => {
    const found = components.flatMap((c) =>
      c.instead.flatMap((i) =>
        unresolvedTargets(i.use, components).map((t) => `${c.name}: ${t}`),
      ),
    );
    // A KNOWN line that no longer occurs has to go, too.
    expect([...new Set(found)].sort()).toEqual(Object.keys(KNOWN).sort());
  });
});
