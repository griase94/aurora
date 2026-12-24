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
  insteadWith,
  publicFacts,
  unresolvedTargets,
  whenToUse,
} from "../../apps/docs/scripts/kit-index";

const REPO = resolve(__dirname, "..", "..");

const UI = "packages/svelte/src/lib/components/ui";
const OLD_PROSE =
  "prose in the chapter from before the format; move it under a heading";
const outside = (start: string) =>
  `text outside a block (it is not read): "${start}"`;
const paragraph = (block: string, start: string) =>
  `paragraph inside "**${block}**" (bullets only; prose goes under a "### " heading): "${start}"`;

/**
 * Findings that stay until someone decides them, → why: "<page>: <problem>" for
 * a chapter, "<component>: <target>" for an Instead row.
 */
const KNOWN: Record<string, string> = {
  "Checkbox: CheckboxRow":
    "ships from the checkbox entry, but has no index entry of its own",
  [`${UI}/entity-row/EntityList.mdx: ${paragraph("Yes", "**Ledger first.** A list of things of one kind (members, invoices, projects, boo")}`]:
    OLD_PROSE,
  [`${UI}/entity-row/EntityList.mdx: ${paragraph("Yes", "**Cards are the exception**, for fewer than five heterogeneous items: a dashboar")}`]:
    OLD_PROSE,
  [`${UI}/label/label.mdx: ${paragraph("Instead", "Inside a `Field.Root` (`@aurora/svelte/field`), use `Field.Label` instead of thi")}`]:
    OLD_PROSE,
  [`${UI}/label/label.mdx: ${paragraph("Instead", "The FieldGroup grammar holds for a hand-built label too: no asterisk on a requir")}`]:
    OLD_PROSE,
  [`${UI}/list-query/FacetBodies.mdx: ${paragraph("Yes", "**Kinds** — `enum` (≤ 7 options as chips; more as a searchable checkbox list wit")}`]:
    OLD_PROSE,
  [`${UI}/list-query/FilterSheet.mdx: ${paragraph("Yes", "**Why it batches** — on a phone each tap would reshuffle the list under the thum")}`]:
    OLD_PROSE,
  [`${UI}/list-query/QueryRow.mdx: ${paragraph("Yes", "**One rule for every list**: OR within a facet, AND between facets; the URL is t")}`]:
    OLD_PROSE,
  [`${UI}/list-query/SearchField.mdx: ${paragraph("Yes", "**The scope hint is the contract.** The placeholder names exactly the fields the")}`]:
    OLD_PROSE,
  [`${UI}/list-query/SearchField.mdx: ${paragraph("Yes", "**Plain text only filters.** Suggestions appear only for something the field rec")}`]:
    OLD_PROSE,
  [`${UI}/list-toolbar/ListHead.mdx: ${paragraph("Instead", "**A page with its own header** — leave `title` out. The head then renders no `<h")}`]:
    OLD_PROSE,
};
/** The KNOWN lines of the chapters, or those of the Instead rows. */
const known = (kind: "chapter" | "instead") =>
  Object.keys(KNOWN)
    .filter((k) => k.includes(".mdx: ") === (kind === "chapter"))
    .sort();

/** Component pages without a single block to choose the component by, → why. */
const NO_BLOCKS: Record<string, string> = {
  [`${UI}/list-query/ListQuery.mdx`]: "describes a layer, has no such chapter",
  [`${UI}/overlay-motion/OverlayMotion.mdx`]:
    "describes shared motion, has no such chapter",
  [`${UI}/overlay/Overlay.mdx`]: "describes an engine, has no such chapter",
};

const components = componentFacts(kitTargets(), []);

/** What a card must not say, and why. */
const APP_WORDS: [string, RegExp][] = [
  [
    "a German business word",
    /\b(?:Abfluss|Auslage|Ausgabe|Beitrag|Beleg|Betrag|Buchung|DSGVO|Einnahme|Einstellung|Eintritt|Festschreibung|Geburtsdatum|Jahres|Kennung|Kunde|Mitglied|Rechnung|Spende|Sphäre|Verein|Verwendungszweck|Zuwendung)[a-zäöüß]*|\b(?:Ort|PLZ)\b/g,
  ],
  ["points at one app", /\breference app\b|\bboard users?\b/g],
  ["a German quotation mark", /„/g],
];

/** The sentences of a component's card in the catalogue. */
const cardTexts = (c: (typeof components)[number]) => [
  c.purpose ?? "",
  ...c.whenToUse,
  ...c.whenNot,
  ...c.instead.flatMap((i) => [i.when, i.use]),
  ...c.ask.flatMap((a) => [a.question, a.decides]),
  ...c.alsoCalled,
];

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
    [
      "Pick by the job.\n\n**Yes**\n\n- One.",
      /outside .*: "Pick by the job\."$/,
    ],
    ["- Stray.\n\n**Yes**\n\n- One.", /outside a block .*: "Stray\."$/],
    [
      "**Yes**\n\n- One.\n\n**Why.** Because.",
      /paragraph inside "\*\*Yes\*\*" .*: "\*\*Why\.\*\* Because\."$/,
    ],
    [
      "**Instead**\n\n- A list → Table.\n\nThat is all.",
      /paragraph inside "\*\*Instead\*\*"/,
    ],
    [
      "**Ask first**\n\n- Is it [long](?path=/docs/x)",
      /without a question mark/,
    ],
  ])("reports a problem: %j", (body, message) => {
    const problems = chapterProblems(chapter(body));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
  });

  it("reports each dropped piece once, cut to 80 characters", () => {
    const long = "word ".repeat(30).trim();
    expect(
      chapterProblems(
        chapter(`${long}\n\n- Two\n  lines.\n\n**No**\n\n- One.`),
      ),
    ).toEqual([outside(long.slice(0, 80)), outside("Two lines.")]);
  });

  it("text on the lead's own line and its continuation are no paragraph", () => {
    const mdx = chapter(
      "**Yes** — as the wrapper,\nalways.\n\n**No**: around\nanything else.\n\n**Also called**\n\nmodal, pop-up",
    );
    expect(whenToUse(mdx)).toMatchObject({
      yes: ["as the wrapper, always."],
      no: ["around anything else."],
      alsoCalled: ["modal", "pop-up"],
    });
    expect(chapterProblems(mdx)).toEqual([]);
  });

  it("a paragraph inside a block stays a row", () => {
    const mdx = chapter("**Yes**\n\n- One.\n\nA closing\nline.");
    expect(whenToUse(mdx).yes).toEqual(["One.", "A closing line."]);
  });

  it("reads no mark inside a code span or a link target", () => {
    const mdx = chapter(
      [
        "**Ask first**",
        "- Does [the list](?path=/docs/x) keep `?status=` in the URL? Then `a → b`.",
        "**Instead**",
        "- A step `a → b; c → d` → Table.",
      ].join("\n\n"),
    );
    expect(whenToUse(mdx)).toMatchObject({
      ask: [
        {
          question:
            "Does [the list](?path=/docs/x) keep `?status=` in the URL?",
          decides: "Then `a → b`.",
        },
      ],
      instead: [{ when: "A step `a → b; c → d`", use: "Table." }],
    });
    expect(chapterProblems(mdx)).toEqual([]);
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
    // A KNOWN line that no longer occurs has to go, too.
    expect(found.sort()).toEqual(known("chapter"));
  });

  it("every component page has the chapter, with at least one block", () => {
    const none = pages
      .map((page) => page.slice(REPO.length + 1))
      .filter((page) => page.startsWith("packages/svelte/"))
      .filter((page) =>
        Object.values(whenToUse(readFileSync(join(REPO, page), "utf8"))).every(
          (rows) => rows.length === 0,
        ),
      );
    // A misspelled heading and leads written as headings land here.
    expect(none.sort()).toEqual(Object.keys(NO_BLOCKS).sort());
  });

  it("no card speaks one app's words", () => {
    // An agent in any app reads the cards to choose a component. A word of one
    // app's business, or in one app's language, tells it nothing: name the kind
    // of thing ("an expense", "a member"), and quote what a component draws in
    // English, as its default locale does.
    const found = components.flatMap((c) =>
      cardTexts(c).flatMap((t) =>
        APP_WORDS.flatMap(([why, re]) =>
          [...t.matchAll(re)].map((m) => `${c.name}: "${m[0]}" (${why})`),
        ),
      ),
    );
    expect(found).toEqual([]);
  });

  it("every card says what else people call the component", () => {
    // `aurora-skills choose "weekly hours"` finds NumberField by these words
    // alone: people ask with the word of another library, or with the thing on
    // their screen.
    // An engine or a shared layer has no card to choose it by, so no names.
    const cards = components.filter(
      (c) => c.whenToUse.length || c.whenNot.length || c.instead.length,
    );
    expect(
      cards.filter((c) => !c.alsoCalled.length).map((c) => c.name),
    ).toEqual([]);
  });

  it("every Instead row names components the library ships", () => {
    const found = components.flatMap((c) =>
      c.instead.flatMap((i) =>
        unresolvedTargets(i.use, components).map((t) => `${c.name}: ${t}`),
      ),
    );
    // A KNOWN line that no longer occurs has to go, too.
    expect([...new Set(found)].sort()).toEqual(known("instead"));
  });

  it("no Instead row sends a reader to something deprecated", () => {
    const byName = new Map(components.map((c) => [c.name, c]));
    const found = components.flatMap((c) =>
      c.instead.flatMap((i) => {
        const [first] = i.targets;
        const old = i.targets.filter((t) => byName.get(t)?.deprecated);
        // The props a row names belong to its first target (`insteadWith`).
        const props = insteadWith(i.use).filter((p) => {
          const m = /^([\w-]+)="([^"]+)"$/.exec(p);
          return byName
            .get(first ?? "")
            ?.props.some(
              (x) => x.name === m?.[1] && x.deprecatedValues?.[m[2] ?? ""],
            );
        });
        return [...old, ...props].map((x) => `${c.name}: ${i.when} → ${x}`);
      }),
    );
    expect(found).toEqual([]);
  });
});
