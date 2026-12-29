/**
 * A tripwire for names that are not English (CHARTER.md, R-NAMES-2).
 *
 * It knows a short list of German words that slipped into a name, or into a
 * draft of one, before. It is not a language check: a word that is not on the
 * list passes, so a green run proves nothing about a new name, and a reviewer
 * still reads it. A word that got through goes on the list with its fix.
 *
 * It reads what ships (components, engines, styles, the token and brand
 * sources), the paths of those files and each story's title, name and export
 * name, and looks into a name: `amountGross`, `--edge-zart`. Whole German strings
 * in the components are the work of
 * packages/svelte/src/lib/locales/no-german-in-core.test.ts. Comments, message
 * packs, tests, and a story's sample data and copy are not read. Blind spot: a
 * comment sign inside a string hides the rest of it.
 *
 * Public values that were German before the rule are not on the list: the kinds
 * of money and the first two day picks (issue 257), the other poses of the empty
 * state's picture (90), two list parameters (161). The change that removes one
 * adds its word here.
 */
import { globSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

const WORDS = new Set([
  "abbrechen", // cancel
  "alle", // all
  "anzeigen", // show
  "auslage", // expense
  "beides", // both
  "beleg", // receipt
  "betrag", // amount
  "dunkel", // dark
  "gefuellt", // filled
  "gross", // large
  "handlung", // action
  "mittel", // medium
  "nacht", // night
  "rosa", // pink
  "ruhig", // quiet
  "satt", // rich
  "schlicht", // plain
  "seiten", // pages
  "umriss", // outline
  "zart", // soft
]);

/** Everything that ships, and the sources the token stylesheets are written from. */
const SOURCES = [
  "packages/svelte/src/lib/**/*.{svelte,ts,css}",
  "packages/tokens/src/lib/{tokens,brand}/*.ts",
  "packages/tokens/src/lib/brands/*.css",
];
/** Tests, stories and demos hold copy; a message pack is the place for another language. */
const NOT_A_SOURCE =
  /\.(test|spec|stories|showcase|demo)\.|-demo\.|(^|\/)demo-|\/locales\//;
const STORIES = [
  "packages/svelte/src/lib/**/*.stories.svelte",
  "apps/docs/src/lib/kit/**/*.stories.svelte",
];

const CONVENTION =
  "Names are English: a value, a variant, a token, an attribute, a slot, an id, a story " +
  "(packages/svelte/CHARTER.md, R-NAMES-2). Take the English word; what a person reads in " +
  "another language belongs in a message pack. An English word that only looks German " +
  "(gross, before tax) goes into ALLOWED with its reason.";

/** `path: word`, and why the word is right there. */
const ALLOWED: Record<string, string> = {
  "packages/svelte/src/lib/components/ui/money-field/money-paste.ts: betrag":
    "the word itself is looked for in a pasted line",
  "packages/svelte/src/lib/components/ui/money-field/money-paste.ts: beleg":
    "the word itself is looked for in a pasted line",
};

/**
 * Names from before the rule, and how often each stands in its file. The change
 * that renames one lowers the number or takes the line out; nothing is added. A
 * story's `exportName` is its address in links and specs: change them together.
 */
const PENDING: Record<string, number> = Object.fromEntries(
  Object.entries({
    "FilterChips.svelte: alle": 2, // the end of a test id
    "_shared/illustration.ts: beleg": 1, // a pose, issue 90
    "date-field/SmartDateField.stories.svelte: beleg": 2,
    "drill-link/DrillLink.stories.svelte: nacht": 1,
    "email-field/EmailField.stories.svelte: auslage": 1,
    "hero-field/AmountField.svelte: betrag": 1,
    "hero-field/HeroPair.svelte: betrag": 5,
    "list-query/ListContinuation.stories.svelte: anzeigen": 2,
    "list-query/ListContinuation.stories.svelte: seiten": 2,
    "quiet-action/QuietAction.stories.svelte: nacht": 1,
    "selection-bar/SelectionBar.stories.svelte: nacht": 1,
  }).map(([entry, times]) => [
    `packages/svelte/src/lib/components/ui/${entry}`,
    times,
  ]),
);

/** `AmountGross`, `amount-gross`, `AMOUNT_GROSS`: the words a name is made of. */
function wordsOf(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-zäöüß]+/)
    .filter(Boolean);
}

/** Comments are prose, and prose may quote a word. Lines keep their numbers. */
function withoutComments(text: string): string {
  const blank = (comment: string) => comment.replace(/[^\n]/g, "");
  return text
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(^|[\s;{},()])\/\/.*$/gm, "$1");
}

interface Found {
  at: string;
  /** `path: word` */
  key: string;
}

const listed = (text: string) => [
  ...new Set(wordsOf(text).filter((word) => WORDS.has(word))),
];

/** Every line of a source that holds a listed word, and its path when that does. */
function inSource(file: string, text: string): Found[] {
  const lines = withoutComments(text)
    .split("\n")
    .map((line, i) => ({ at: `${file}:${i + 1}`, line }));
  return [{ at: `${file} (the path)`, line: file }, ...lines].flatMap(
    ({ at, line }) =>
      listed(line).map((word) => ({ at, key: `${file}: ${word}` })),
  );
}

/** The text of an attribute: `name="A"`, `name='A'` or `name={"A"}`. */
function attributeText(value: unknown): string {
  const parts = Array.isArray(value) ? value : [value];
  return parts
    .map((part: { data?: string; expression?: { value?: unknown } }) =>
      String(part?.data ?? part?.expression?.value ?? ""),
    )
    .join("");
}

/** Every listed word in a story's title, name or export name; copy is not read. */
function inStoryNames(file: string, text: string): Found[] {
  // Parsing is the slow part, and most files hold none of the words.
  if (!listed(text).length) return [];
  const title = /defineMeta\(\s*\{[\s\S]*?\btitle:\s*(["'`])((?:(?!\1).)+)\1/;
  const names = [title.exec(withoutComments(text))?.[2] ?? ""];
  for (const node of parse(text, { modern: true }).fragment.nodes)
    if (node.type === "Component" && node.name === "Story")
      for (const attribute of node.attributes)
        if (
          attribute.type === "Attribute" &&
          /^(name|exportName)$/.test(attribute.name)
        )
          names.push(attributeText(attribute.value));
  return names.flatMap((name) =>
    listed(name).map((word) => ({
      at: `${file}, "${name}"`,
      key: `${file}: ${word}`,
    })),
  );
}

const read = (file: string) => readFileSync(resolve(REPO, file), "utf8");
const list = (patterns: string[]) =>
  patterns.flatMap((p) => globSync(p, { cwd: REPO })).sort();

const sources = list(SOURCES).filter((f) => !NOT_A_SOURCE.test(f));
const stories = list(STORIES);
const found = [
  ...sources.flatMap((f) => inSource(f, read(f))),
  ...stories.flatMap((f) => inStoryNames(f, read(f))),
];

describe("names in English", () => {
  it("reads values, tokens, attributes and identifiers, not comments", () => {
    const text = [
      "/* not „Betrag“ */",
      'type Size = "gross" | "medium"; // was mittel',
      "--au-edge-zart: 1px;",
      "<i data-tone='ruhig'></i>",
      "const fieldBetrag = 1;",
      'const url = "https://example.org/large";',
    ].join("\n");
    expect(inSource("a.svelte", text)).toEqual([
      { at: "a.svelte:2", key: "a.svelte: gross" },
      { at: "a.svelte:3", key: "a.svelte: zart" },
      { at: "a.svelte:4", key: "a.svelte: ruhig" },
      { at: "a.svelte:5", key: "a.svelte: betrag" },
    ]);
    expect(inSource("ui/edge-zart/index.ts", "").map((f) => f.at)).toEqual([
      "ui/edge-zart/index.ts (the path)",
    ]);
  });

  it("reads a story's title, name and export name, not its copy", () => {
    const text = [
      '<script>const { Story } = defineMeta({ title: "Components/Dunkel" });</script>',
      '<Story play={() => 2 > 1} name="Pages" exportName="Seiten">',
      "<Button>Abbrechen</Button>",
      '<Input name="betrag" />',
      "</Story>",
      "<Story name='Nacht' exportName={\"Ruhig\"} />",
    ];
    expect(
      inStoryNames("a.stories.svelte", text.join("\n")).map((f) => f.at),
    ).toEqual([
      'a.stories.svelte, "Components/Dunkel"',
      'a.stories.svelte, "Seiten"',
      'a.stories.svelte, "Nacht"',
      'a.stories.svelte, "Ruhig"',
    ]);
  });

  it("finds the files", () => {
    expect(sources.length).toBeGreaterThan(100);
    expect(stories.length).toBeGreaterThan(50);
    expect(sources.map((f) => basename(f))).toContain("product.ts");
  });

  it("no name holds a word of the list", () => {
    const seen = new Map<string, number>();
    const bad = found.filter(({ key }) => {
      const times = (seen.get(key) ?? 0) + 1;
      seen.set(key, times);
      return !(key in ALLOWED) && times > (PENDING[key] ?? 0);
    });
    expect(
      bad.map((f) => `${f.at}: ${f.key.split(": ").pop()}`),
      CONVENTION,
    ).toEqual([]);
  });

  it("every exception is still needed", () => {
    const times = (key: string) => found.filter((f) => f.key === key).length;
    expect(
      Object.keys(ALLOWED).filter((key) => !times(key)),
      "gone: take the line out of ALLOWED",
    ).toEqual([]);
    expect(
      Object.fromEntries(Object.keys(PENDING).map((key) => [key, times(key)])),
      "renamed: lower the number in PENDING, or take the line out at 0",
    ).toEqual(PENDING);
  });
});
