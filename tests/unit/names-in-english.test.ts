/**
 * A tripwire for names that are not English (CHARTER.md, R-NAMES-2).
 *
 * It knows a short list of German words that slipped into a name, or into a
 * draft of one, before. It is not a language check: a word that is not on the
 * list passes, so a green run proves nothing about a new name, and a reviewer
 * still reads it. A word that got through goes on the list with its fix.
 *
 * It reads what ships (components, engines, styles, the token sources) and the
 * stories' names and ids, and looks into a name: `amountGross`, `--edge-zart`.
 * Whole German strings in the components are the work of
 * packages/svelte/src/lib/locales/no-german-in-core.test.ts. Comments, message
 * packs, tests and the copy inside a specimen are left out: another language may
 * stand there.
 *
 * Public values that were German before the rule are not on the list: the kinds
 * of money and the first two day picks (issue 257), the pictures' poses (90),
 * two list parameters (161). The change that removes one adds its word here.
 */
import { globSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

const WORDS = new Set([
  "abbrechen", // cancel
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

/** Everything that ships, and the token sources the stylesheets are written from. */
const SOURCES = [
  "packages/svelte/src/lib/**/*.{svelte,ts,css}",
  "packages/tokens/src/lib/tokens/*.ts",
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
};

/**
 * Names from before the rule. Each entry leaves with the change that renames
 * it; the list only shrinks. A story's `exportName` is its address in links and
 * specs: change it together with them.
 */
const PENDING = new Set(
  [
    "_shared/illustration.ts: beleg", // a pose, issue 90
    "date-field/SmartDateField.stories.svelte: beleg",
    "drill-link/DrillLink.stories.svelte: nacht",
    "email-field/EmailField.stories.svelte: auslage",
    "hero-field/AmountField.svelte: betrag",
    "hero-field/HeroPair.svelte: betrag",
    "list-query/ListContinuation.stories.svelte: anzeigen",
    "list-query/ListContinuation.stories.svelte: seiten",
    "quiet-action/QuietAction.stories.svelte: nacht",
    "selection-bar/SelectionBar.stories.svelte: nacht",
  ].map((entry) => `packages/svelte/src/lib/components/ui/${entry}`),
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

/** Every listed word in a source: `path:line` and `path: word`. */
function inSource(file: string, text: string) {
  return withoutComments(text)
    .split("\n")
    .flatMap((line, i) =>
      [...new Set(wordsOf(line))]
        .filter((word) => WORDS.has(word))
        .map((word) => ({ at: `${file}:${i + 1}`, key: `${file}: ${word}` })),
    );
}

/** Every listed word in a story's title, name or export name; copy is not read. */
function inStoryNames(file: string, text: string) {
  const code = withoutComments(text);
  const title = /defineMeta\(\s*\{[\s\S]*?\btitle:\s*(["'`])((?:(?!\1).)+)\1/;
  const names = [
    title.exec(code)?.[2] ?? "",
    ...[...code.matchAll(/<Story\b((?:[^>"]|"[^"]*")*)>/g)].flatMap((story) =>
      [...story[1]!.matchAll(/\b(?:name|exportName)="([^"]*)"/g)].map(
        (m) => m[1]!,
      ),
    ),
  ];
  return names.flatMap((name) =>
    wordsOf(name)
      .filter((word) => WORDS.has(word))
      .map((word) => ({ at: `${file}, "${name}"`, key: `${file}: ${word}` })),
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
  });

  it("reads a story's title, name and export name, not its copy", () => {
    const text = [
      'const { Story } = defineMeta({ title: "Components/Dunkel" });',
      '<Story name="Pages" exportName="Seiten" play={() => check()}>',
      "<Button>Abbrechen</Button>",
      '<Input name="betrag" />',
      "</Story>",
    ].join("\n");
    expect(inStoryNames("a.stories.svelte", text).map((f) => f.key)).toEqual([
      "a.stories.svelte: dunkel",
      "a.stories.svelte: seiten",
    ]);
  });

  it("finds the files", () => {
    expect(sources.length).toBeGreaterThan(100);
    expect(stories.length).toBeGreaterThan(50);
    expect(sources.map((f) => basename(f))).toContain("product.ts");
  });

  it("no name holds a word of the list", () => {
    const bad = found.filter((f) => !(f.key in ALLOWED) && !PENDING.has(f.key));
    expect(
      bad.map((f) => `${f.at}: ${f.key.split(": ").pop()}`),
      CONVENTION,
    ).toEqual([]);
  });

  it("every exception is still needed", () => {
    const keys = new Set(found.map((f) => f.key));
    expect(
      [...PENDING, ...Object.keys(ALLOWED)].filter((key) => !keys.has(key)),
    ).toEqual([]);
  });
});
