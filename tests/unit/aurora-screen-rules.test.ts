// @vitest-environment node
/**
 * The rules of `check-screen`, one file each: every shipped rule holds on its
 * own examples, an app's rules run beside them, and a rule that does not work
 * is never mistaken for one that found nothing.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as screen from "../../packages/svelte/skills/aurora-building-screens/scripts/check-screen.mjs";
import { readScreen } from "../../packages/svelte/skills/aurora-building-screens/scripts/screen-file.mjs";
import * as rules from "../../packages/svelte/skills/aurora-building-screens/scripts/screen-rules.mjs";

const SKILL = resolve("packages/svelte/skills/aurora-building-screens");
const files = readdirSync(join(SKILL, "scripts/rules"));

const dirs: string[] = [];
let said: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.restoreAllMocks();
});
/** An app with one page, and rules of its own by file name. */
function app(page: string, own: Record<string, string>): string {
  said = [];
  for (const way of ["log", "error"] as const)
    vi.spyOn(console, way).mockImplementation((l) => void said.push(String(l)));
  const root = mkdtempSync(join(tmpdir(), "aurora-screen-rules-"));
  dirs.push(root);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write("src/Page.svelte", page);
  for (const [name, text] of Object.entries(own))
    write(`.aurora/screen-rules/${name}`, text);
  return root;
}
/** A rule file as an app writes it: plain JavaScript, nothing imported. */
const rule = (id: string, change = {}, check = "") =>
  `export default {
  ...${JSON.stringify({
    id,
    level: "error",
    files: "svelte",
    finds: "a plain table on a page",
    todo: "use the app's own list",
    from: "a review finding",
    examples: { bad: ["<table></table>"], good: ["<List />"] },
    ...change,
  })},
  check: (file) => ${check || 'file.tags("table").map(({ index }) => ({ index }))'},
};
`;

describe("the shipped screen rules", () => {
  it("are one per file, each with its shape whole", () => {
    expect(rules.SHIPPED.map((r) => `${r.id}.mjs`)).toEqual([...files].sort());
  });

  it.each(rules.SHIPPED.map((r) => [r.id, r] as const))(
    "%s finds its bad examples, no good one, and none in a comment",
    (_, r) => {
      expect(rules.prove(r)).toEqual([]);
    },
  );

  it("point to a reference that exists", () => {
    for (const { id, from } of rules.SHIPPED)
      if (from.startsWith("references/"))
        expect(existsSync(join(SKILL, from)), `${id}: ${from}`).toBe(true);
  });

  it("need no import, so an app can copy one as a start", () => {
    for (const f of files) {
      const text = readFileSync(join(SKILL, "scripts/rules", f), "utf8");
      expect(text, f).not.toMatch(/^import /m);
    }
  });
});

describe("the file a rule reads", () => {
  it("knows the gaps recorded from its folder up to the repository's root", () => {
    const root = app("", {});
    const page = join(root, "apps/web/src/Page.svelte");
    mkdirSync(join(root, "apps/web/.aurora/gaps/signature-pad"), {
      recursive: true,
    });
    mkdirSync(join(root, ".aurora/gaps/row-count"), { recursive: true });
    for (const gap of [
      "apps/web/.aurora/gaps/signature-pad",
      ".aurora/gaps/row-count",
    ])
      writeFileSync(join(root, gap, "gap.json"), "{}");
    mkdirSync(join(root, ".aurora/gaps/empty"));
    // no package.json above: no app, so nobody can say
    expect(readScreen("", join(root, "Page.svelte")).gapRecords).toBe(null);
    writeFileSync(join(root, "apps/web/package.json"), "{}");
    expect([...(readScreen("", page).gapRecords ?? [])].sort()).toEqual([
      "row-count",
      "signature-pad",
    ]);
  });

  it("a style block has its own declarations, before and after a nested rule", () => {
    const css =
      "@layer a {\n  .bar { color: red; &:hover { top: 0 } left: 0 }\n}";
    const { styles } = readScreen(css, "a.css");
    expect(styles.map(({ body }) => body.split(/\s+/).filter(Boolean))).toEqual(
      [[], ["color:", "red;", "left:", "0"], ["top:", "0"]],
    );
    for (const { index, body } of styles) {
      expect(css[index]).toBe("{");
      expect(css[index + 1 + body.length]).toBe("}");
    }
  });

  const read = (text: string) =>
    readScreen(text, "Page.svelte")
      .tags()
      .map(({ name, tag, index }) => ({ name, tag, index }));

  it.each([
    ["a line comment", "// The sheet's guard: dragToDismiss={false}\n"],
    ["a block comment", '/* it\'s dragToDismiss="false" */'],
  ])("%s in an expression opens no string and is no prop", (_, comment) => {
    const page = `<Sheet open={() => { ${comment} go(); }}>\n<Input class="w-40" />`;
    const [sheet, input] = read(page);
    expect(sheet!.tag).toMatch(/go\(\); \}\}>$/);
    expect(sheet!.tag).not.toContain("dragToDismiss");
    expect(input).toEqual({
      name: "Input",
      tag: '<Input class="w-40" />',
      index: page.indexOf("<Input"),
    });
  });

  it.each([
    'url={"https://example.org/a"}',
    "text={`it's // here`}",
    "test={/\\/\\//.test(path)}",
    'title={a.replace(/[/*]/g, "")}',
    "half={total / 2}",
    "word={'it\\'s'}",
  ])("%s is no comment", (prop) => {
    expect(read(`<A ${prop} last><B />`)[0]!.tag).toBe(`<A ${prop} last>`);
  });
});

describe("what a rule sees of comments and bodies", () => {
  const toast = 'toast.error("Not saved");';

  it.each([
    ["a string", 'const accept = "image/*";'],
    ["a template literal", "const glob = `src/**/*.ts`;"],
    ["a regular expression", "const quote = /[\"'`]/; const all = 'a/*';"],
    ["a regular expression after =>", "const has = (s) => /[/*]/.test(s);"],
    ["the end of a line", "run();// don't read src/* here"],
    ["a template in a template", "const p = `a ${b ? `src/*` : ''} c`;"],
  ])("%s with a comment's mark in it opens none", (_, line) => {
    const code = `${line}\n${toast}\n/** Saves. */\nsave();\n`;
    for (const [path, text] of [
      ["save.ts", code],
      ["Page.svelte", `<script>\n${code}</script>`],
    ] as const)
      expect(readScreen(text, path).code, path).toContain(toast);
  });

  it("leaves out every kind of comment, and keeps positions", () => {
    const text =
      "// toast.error(1)\ngo(); // it's toast.error(2)\n/* toast.error(3) */ stay();";
    const { code } = readScreen(text, "a.ts");
    expect(code).toHaveLength(text.length);
    expect(code).not.toContain("toast");
    expect(code.indexOf("stay()")).toBe(text.indexOf("stay()"));
  });

  it("reads no tag in a stylesheet's comment", () => {
    const css =
      '/* before: <div class="sticky bg-card/80"> */\n.a { color: red }';
    expect(screen.checkText(css, "a.css")).toEqual([]);
    expect(screen.checkText(`<style>${css}</style>`, "A.svelte")).toEqual([]);
  });

  it("a body ends at its own closing tag, not at one inside it", () => {
    const [outer] = readScreen(
      "<div><div>a</div><div />b</div><p>c</p>",
      "A.svelte",
    ).tags("div");
    expect(outer!.body).toBe("<div>a</div><div />b");
  });

  it("dialog-unsaved names the dialog that holds the form, so its waiver covers no other", () => {
    const filter = "<Sheet.Content><Input bind:value={q} /></Sheet.Content>";
    const form =
      '<Dialog.Content dragToDismiss={false}><form method="post"><Input name="note" /></form></Dialog.Content>';
    const lines = (text: string) =>
      screen
        .checkText(text, "A.svelte")
        .filter((f) => f.id === "dialog-unsaved")
        .map((f) => f.line);
    expect(lines(`${filter}\n${form}\n\n${form}`)).toEqual([2, 4]);
    expect(
      lines(
        `<!-- aurora-check-ignore dialog-unsaved: a filter -->\n${filter}\n${form}`,
      ),
    ).toEqual([3]);
  });
});

describe("an app's own screen rules", () => {
  it("run beside the shipped ones, from the app's root or a folder below", async () => {
    const root = app('<table></table>\n<EmptyState title="None" />', {
      "plain-table.mjs": rule("plain-table"),
    });
    for (const [paths, cwd] of [
      [["src"], root],
      [["Page.svelte"], join(root, "src")],
    ] as const) {
      said = [];
      expect(await screen.main([...paths], cwd)).toBe(1);
      expect(said.join("\n")).toContain(
        "Page.svelte:1: error plain-table: a plain table on a page. Do: use the app's own list",
      );
      expect(said.join("\n")).toContain("error empty-heading");
      expect(said.join("\n")).toContain("2 error(s)");
    }
  });

  it("are waived like any other", async () => {
    const root = app(
      "<!-- aurora-check-ignore plain-table: a print view -->\n<table></table>",
      { "plain-table.mjs": rule("plain-table") },
    );
    expect(await screen.main(["src"], root)).toBe(0);
  });

  it("are listed and proven with the shipped ones", async () => {
    const root = app("", { "plain-table.mjs": rule("plain-table") });
    expect(await screen.main(["--rules"], root)).toBe(0);
    expect(said.join("\n")).toContain("plain-table (error)");
    expect(said.join("\n")).toContain("pin-translucent (error)");
    expect(await screen.main(["--prove"], root)).toBe(0);
    // A rule that does not load is no proven rule.
    writeFileSync(join(root, ".aurora/screen-rules/torn.mjs"), "export {");
    for (const command of ["--prove", "--rules"])
      expect(await screen.main([command], root), command).toBe(2);
    rmSync(join(root, ".aurora/screen-rules/torn.mjs"));

    writeFileSync(
      join(root, ".aurora/screen-rules/half-true.mjs"),
      rule("half-true", {
        examples: { bad: ["<ul></ul>"], good: ["<table></table>"] },
      }),
    );
    said = [];
    expect(await screen.main(["--prove"], root)).toBe(1);
    expect(said).toEqual([
      "half-true: does not find its bad example: <ul></ul>",
      "half-true: finds its good example: <table></table>",
      "check-screen: 2 example(s) do not hold",
    ]);
  });

  it.each([
    [
      "one that does not parse",
      "broken.mjs",
      "export default {",
      "does not load",
    ],
    ["one without a shape", "empty.mjs", "", "has no default export"],
    [
      "one named otherwise than its file",
      "plain.mjs",
      rule("plain-table"),
      "its id is not the file's name, plain",
    ],
    [
      "one that takes a shipped rule's name",
      "empty-heading.mjs",
      rule("empty-heading"),
      "Aurora has a rule empty-heading: take another name",
    ],
    [
      "one without an example",
      "bare.mjs",
      rule("bare", { examples: { bad: [], good: [] } }),
      "examples needs a bad and a good one",
    ],
    [
      "one that throws on a page",
      "throws.mjs",
      rule("throws", {}, "file.nothing.here"),
      "throws at src/Page.svelte",
    ],
    [
      "one that throws a text",
      "throws-text.mjs",
      rule("throws-text", {}, '{ throw "no table"; }'),
      "throws-text at src/Page.svelte: no table",
    ],
    [
      "one that returns nothing",
      "silent.mjs",
      rule("silent", {}, "{}"),
      "check returns no list of { index }",
    ],
    [
      "one that answers later",
      "later.mjs",
      rule("later", {}, "Promise.resolve([])"),
      "check returns no list of { index }",
    ],
    [
      "one that finds a line instead of a position",
      "line.mjs",
      rule("line", {}, "[{ line: 1 }]"),
      "check returns no list of { index }",
    ],
    [
      "one that fails later",
      "fails-later.mjs",
      rule("fails-later", {}, 'Promise.reject(new Error("no"))'),
      "check returns no list of { index }",
    ],
    [
      "one that finds a place past the end",
      "past.mjs",
      rule("past", {}, "[{ index: file.text.length + 1 }]"),
      "check returns no list of { index }",
    ],
    [
      "one with a sign in its name",
      "c++.mjs",
      rule("c++"),
      "lower-case words joined by hyphens",
    ],
    [
      "one whose example has no text",
      "no-text.mjs",
      rule("no-text", { examples: { bad: [{ path: "a.css" }], good: ["x"] } }),
      "an example is a text",
    ],
    ["one that is no .mjs file", "plain-table.js", rule("plain-table"), ".mjs"],
  ])(
    "%s is named and ends the run with 2, while the others go on",
    async (_, name, text, why) => {
      const root = app('<EmptyState title="None" />', { [name]: text });
      expect(await screen.main(["src"], root)).toBe(2);
      expect(said.join("\n")).toContain("error empty-heading");
      expect(said.at(-1)).toMatch(/^check-screen: left out /);
      expect(said.at(-1)).toContain(why);
    },
  );

  it("a rule that fails on every file is named once", async () => {
    const root = app("<p>a</p>", {
      "throws.mjs": rule("throws", {}, "file.no.way"),
    });
    writeFileSync(join(root, "src/Other.svelte"), "<p>b</p>");
    expect(await screen.main(["src"], root)).toBe(2);
    expect(said.filter((l) => l.includes("left out"))).toEqual([
      expect.stringMatching(
        /throws at src\/Other\.svelte and 1 more file\(s\): /,
      ),
    ]);
  });

  it("come from the folder above each file, no further than the repository", async () => {
    const root = app("<table></table>", {
      "plain-table.mjs": rule("plain-table"),
    });
    // From a folder above the app, as in a monorepo.
    expect(await screen.main([root], dirname(root))).toBe(1);
    // A repository inside the folder does not run what lies around it.
    mkdirSync(join(root, "src/.git"));
    expect(await screen.main(["src"], root)).toBe(0);
    // The rules' own bad examples are no screens.
    said = [];
    expect(await screen.main(["."], root)).toBe(0);
    expect(said.at(-2)).toContain("1 file(s) scanned");
  });

  it("a file in the place of the rules' folder is named", async () => {
    const root = app("<p>a</p>", {});
    mkdirSync(join(root, ".aurora"));
    writeFileSync(join(root, ".aurora/screen-rules"), "");
    expect(await screen.main(["src"], root)).toBe(2);
    expect(said.at(-1)).toContain("is not a folder");
  });

  it("--json says the same to a script, and nothing else on the way", async () => {
    const root = app('<NoResults {query} />\n<table role="none"></table>\n', {
      "plain-table.mjs": rule("plain-table"),
      "torn.mjs": "export default {",
    });
    expect(await screen.main(["--json", "src"], root)).toBe(2);
    const out = said.filter((l) => !l.startsWith("check-screen: left out"));
    expect(out).toHaveLength(1);
    const { findings, scanned, leftOut } = JSON.parse(out[0]!);
    expect(findings).toMatchObject([
      { path: "src/Page.svelte", line: 1, level: "error", id: "empty-heading" },
      { path: "src/Page.svelte", line: 2, level: "error", id: "plain-table" },
    ]);
    expect(findings[1].message).toBe(
      "a plain table on a page. Do: use the app's own list",
    );
    expect(scanned).toBe(1);
    expect(leftOut).toHaveLength(1);
    expect(leftOut[0]).toContain("torn.mjs");
  });

  it("--json without a path is a usage error", async () => {
    expect(await screen.main(["--json"], app("", {}))).toBe(2);
  });

  it("an unknown option is a usage error, not a path", async () => {
    const root = app("", {});
    expect(await screen.main(["--prov"], root)).toBe(2);
    expect(await screen.main(["--rules", "src"], root)).toBe(2);
    expect(await screen.main(["src", "--rules"], root)).toBe(2);
  });
});
