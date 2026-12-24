import { describe, expect, it } from "vitest";
import { lookProblems, template } from "./ci/look-check.mjs";
import {
  cssProblem,
  entryProblems,
  isSilent,
  parseEntry,
  withoutEntry,
} from "./upgrade-entries.mjs";

const changed = {
  components: ["button"],
  look: "changed",
  was: "A dark edge.",
  now: "A light edge.",
  keep: { css: ":root { --au-button-edge: red; }" },
};
const same = {
  components: ["table"],
  look: "same",
  why: "The class moved to a constant.",
};
const note = (entry: unknown) =>
  `# A title\n\n- What changed.\n\n\`\`\`json aurora-entry\n${JSON.stringify(entry, null, 2)}\n\`\`\`\n`;
const first = (change: object) => entryProblems({ changes: [change] })[0];

describe("parseEntry", () => {
  it("reads the block, and leaves a note without one alone", () => {
    expect(parseEntry(note({ changes: [changed] })).entry?.changes).toEqual([
      changed,
    ]);
    expect(parseEntry("# A title\n\n- Prose.\n")).toEqual({
      entry: null,
      problems: [],
    });
  });

  it("keeps blank lines inside another fence", () => {
    const text = `# t\n\n\`\`\`js\na\n\n\n\nb\n\`\`\``;
    expect(withoutEntry(text)).toBe(text);
  });

  it("reports broken JSON and a second block", () => {
    expect(
      parseEntry("# t\n\n```json aurora-entry\n{\n```\n").problems[0],
    ).toMatch(/not JSON/);
    expect(
      parseEntry(note({ changes: [same] }) + note({ changes: [same] }))
        .problems[0],
    ).toMatch(/more than one/);
  });

  it("takes the block out of what people read", () => {
    expect(withoutEntry(note({ changes: [changed] }))).toBe(
      "# A title\n\n- What changed.",
    );
  });
});

describe("entryProblems", () => {
  it("accepts a changed look with a recipe and a same look with a reason", () => {
    expect(entryProblems({ changes: [changed, same] })).toEqual([]);
  });

  it("refuses a changed look without a way to keep the old one", () => {
    expect(first({ ...changed, keep: undefined })).toMatch(/how an app keeps/);
    expect(first({ ...changed, keep: {} })).toMatch(/keep needs/);
  });

  it("lets a look go for a defect only with the reason", () => {
    expect(
      first({ ...changed, keep: { none: "defect", why: "It hid the text." } }),
    ).toBeUndefined();
    expect(first({ ...changed, keep: { none: "defect" } })).toMatch(/why/);
    expect(first({ ...changed, keep: { none: "nicer", why: "x" } })).toMatch(
      /one of/,
    );
  });

  it("refuses a recipe a command cannot apply", () => {
    expect(first({ ...changed, keep: { css: "--a: b;" } })).toMatch(/outside/);
    expect(first({ ...changed, keep: { css: ":root { --a: b;" } })).toMatch(
      /not closed/,
    );
    expect(first({ ...changed, keep: { root: { class: "x" } } })).toMatch(
      /keep.root/,
    );
    expect(first({ ...changed, keep: { prop: { name: "x" } } })).toMatch(
      /keep.prop/,
    );
  });

  it("refuses a same look without a reason or with a recipe", () => {
    expect(first({ ...same, why: "" })).toMatch(/needs a why/);
    expect(first({ ...same, keep: changed.keep })).toMatch(/has no keep/);
  });

  it("checks folders and codemods against what exists", () => {
    const known = { components: new Set(["button"]), codemods: new Set(["a"]) };
    expect(
      entryProblems({ changes: [changed], codemods: ["a"] }, known),
    ).toEqual([]);
    expect(
      entryProblems({ changes: [same], codemods: ["b"] }, known),
    ).toHaveLength(2);
  });

  it("refuses a version, the tag decides it", () => {
    expect(first({ ...changed, was: "As in 1.2.3." })).toMatch(/version/);
  });
});

describe("cssProblem", () => {
  it.each([
    ['.a { content: "x; }', /string/],
    [".a { width: calc(1px; }", /bracket/],
    [".a { color: red; } }", /brace/],
    [".a { color red }", /no declaration/],
    [".a { @apply p-2; }", /no declaration/],
    ["{ color: red }", /no selector/],
    [".a { }", /empty/],
    ["@media print { color: red; }", /without a selector/],
    ["@import 'x.css';", /outside/],
    ["@theme { .a { --x: 1; } }", /only @media/],
    ["@media { .a { --x: 1; } }", /with a condition/],
    [".a { color: red margin: 0; }", /semicolon/],
    [".a { color: red\n margin-top: 0; }", /semicolon/],
    [".a { background: var(--x) color: var(--y); }", /semicolon/],
    [".a { color: x\\} .b { gap: 1px; }", /escaped/],
    [".a { color: red; /* x }", /comment/],
    [".a { gap: 1px; }; .b { gap: 2px; }", /semicolon/],
    [".a, { gap: 1px; }", /no selector/],
    [".a::: { gap: 1px; }", /no selector/],
    ["0a { gap: 1px; }", /no selector/],
    [".a { width: calc(1px]; }", /bracket/],
  ])("refuses %s", (css, why) => {
    expect(cssProblem(css)).toMatch(why);
  });

  it("takes rules, with a condition around them", () => {
    expect(
      cssProblem(
        '@media (width < 40rem) { .a:is(.b, [data-x="}"]) { --x: "{"; gap: 1px } }',
      ),
    ).toBeNull();
    for (const css of [
      ".a { background: url(data:image/png;base64,AA==); }",
      '.a { content: "\\""; }',
      ":root:not([data-x], .b) > * + .c::before, html { --a: linear(0, 1); }",
      ".a { transition: opacity var(--dur, 1ms) ease; }",
    ])
      expect(cssProblem(css), css).toBeNull();
  });
});

describe("keep.prop", () => {
  const prop = (value: unknown) =>
    first({
      ...changed,
      keep: { prop: { component: "Tabs", name: "look", value } },
    });
  it("takes a text or one whole expression", () => {
    for (const v of ["plain", "{false}", "{{ a: 1 }}"])
      expect(prop(v), v).toBeUndefined();
  });
  it("refuses what would break the tag", () => {
    for (const v of ['a" onclick="x', "{a", "{a} b={c}", "a > b", true, ""])
      expect(prop(v), String(v)).toMatch(/keep.prop/);
  });
});

describe("a silent note", () => {
  const silent = { changes: [same], silent: true };

  it("is one only when its author says so", () => {
    expect(isSilent(parseEntry(note({ changes: [same] })).entry)).toBe(false);
    expect(isSilent(parseEntry(note(silent)).entry)).toBe(true);
    expect(isSilent(null)).toBe(false);
  });

  it("is refused when an app has something to see, run or do", () => {
    expect(entryProblems({ changes: [changed], silent: true })[0]).toMatch(
      /silent/,
    );
    expect(entryProblems({ ...silent, codemods: ["a"] })[0]).toMatch(/silent/);
    const work = note(silent).replace(
      "- What changed.",
      "- A toast stays now.\n- Find: `grep toast src`.",
    );
    expect(parseEntry(work).problems[0]).toMatch(/something to do/);
  });
});

describe("a block that is not one", () => {
  it.each(["jsonc aurora-entry", "json aurora_entry", "aurora entry", "json"])(
    "is reported: %s",
    (info) => {
      const text = note({ changes: [same] }).replace("json aurora-entry", info);
      expect(parseEntry(text).problems[0]).toMatch(/looks like/);
    },
  );

  it("leaves other fences alone", () => {
    const text = "# t\n\n```json\n{}\n```\n\n- After it.\n\n```sh\nls\n```\n";
    expect(parseEntry(text).problems).toEqual([]);
  });
});

describe("keep.hooks", () => {
  const problems = (hooks: unknown) =>
    parseEntry(
      note({
        changes: [
          { ...changed, keep: { css: ".x { --au-a: 1; color: red; }", hooks } },
        ],
      }),
    ).problems;

  it("names properties the recipe sets", () => {
    expect(problems(["--au-a"])).toEqual([]);
    for (const bad of [["--au-b"], "--au-a", []])
      expect(problems(bad)).toHaveLength(1);
  });
});

describe("keep.find", () => {
  const problems = (keep: object) =>
    parseEntry(note({ changes: [{ ...changed, keep }] })).problems;

  it("goes with a sentence for a person, and is a regular expression", () => {
    const manual = "Write it.";
    expect(problems({ manual, find: "\\bTabs\\b" })).toEqual([]);
    for (const bad of [
      { manual, find: "(" },
      { manual, find: "" },
      { css: ".x { --au-a: 1; }", find: "x" },
    ])
      expect(problems(bad)).toHaveLength(1);
  });
});

describe("a note about the installed skills", () => {
  it("says so and nothing else", () => {
    expect(parseEntry(note({ skills: true })).problems).toEqual([]);
    expect(parseEntry(note({ skills: false })).problems).toHaveLength(1);
    expect(
      parseEntry(note({ skills: true, codemods: ["x"] })).problems,
    ).toHaveLength(1);
  });
});

describe("keep.settledBy", () => {
  it("names one look, beside a sentence for a person", () => {
    const problems = (keep: object) =>
      parseEntry(note({ changes: [{ ...changed, keep }] })).problems;
    expect(problems({ manual: "Write it.", settledBy: "rows.1" })).toEqual([]);
    const but = { manual: "Write it.", settledUnless: "phone" };
    expect(problems({ ...but, settledBy: "rows.1" })).toEqual([]);
    for (const bad of [
      but,
      { ...but, settledBy: "rows.1", settledUnless: "(" },
      { manual: "Write it.", settledBy: "rows" },
      { css: ".x { --au-a: 1; }", settledBy: "rows.1" },
    ])
      expect(problems(bad)).toHaveLength(1);
  });
});

describe("the look rule", () => {
  const change = {
    component: "button",
    files: [{ path: "button.css", removed: ["a"], added: ["b"] }],
  };

  it("asks for every changed part", () => {
    expect(lookProblems([change], [])[0]).toMatch(/^button may look different/);
    expect(
      lookProblems(
        [change],
        [{ file: "x.md", text: note({ changes: [same] }) }],
      ),
    ).toHaveLength(1);
  });

  it("holds once a note names the part", () => {
    expect(
      lookProblems(
        [change],
        [{ file: "x.md", text: note({ changes: [changed] }) }],
      ),
    ).toEqual([]);
  });

  it("does not count what an edited or renamed note said before", () => {
    const text = note({ changes: [changed] });
    const notes = [{ file: "x.md", text }];
    const reworded = note({ changes: [{ ...changed, was: "A darker edge." }] });
    expect(lookProblems([change], notes, { before: [text] })).toHaveLength(1);
    expect(lookProblems([change], notes, { before: [reworded] })).toHaveLength(
      1,
    );
    expect(
      lookProblems([change], notes, { before: [note({ changes: [same] })] }),
    ).toEqual([]);
  });

  it("goes on where an edited or removed note was about the skills", () => {
    const skills = note({ skills: true });
    expect(lookProblems([], [], { before: [skills] })).toEqual([]);
    expect(
      lookProblems([], [{ file: "x.md", text: skills, older: true }], {
        before: [skills],
      }),
    ).toEqual([]);
  });

  it("does not count what an older note gains: its release is out", () => {
    const text = note({ changes: [changed] });
    const [says, ...more] = lookProblems(
      [change],
      [{ file: "old.md", text, older: true }],
    );
    expect(more).toEqual([]);
    expect(says).toContain("old.md does, but it belongs to an earlier change");
  });

  it("offers a block that only misses the two sentences", () => {
    const text = `# t\n\n${template(["button"])}\n`;
    expect(parseEntry(text).problems).toHaveLength(2);
    expect(parseEntry(text.replace(/"<[^"]+"/g, '"x"')).problems).toEqual([]);
  });
});
