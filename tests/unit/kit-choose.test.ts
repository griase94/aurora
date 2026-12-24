// @vitest-environment node
/**
 * The decision tables (packages/svelte/choose) an agent picks a component
 * from: every real table leads somewhere for every answer, and only to
 * components and props that exist. Small made-up tables prove each check.
 */
import { describe, expect, it, vi } from "vitest";

// The monorepo's index, as kit-index.test.ts reads it: set before the
// generators load.
vi.hoisted(() => {
  process.env["KIT_APP_ROOT"] ??= new URL("../..", import.meta.url).pathname;
});
import {
  catalogIndex,
  inCatalogue,
  readTables,
  tableProblems,
  type DecisionTable,
  type TableRow,
} from "../../apps/docs/scripts/kit-catalog";
import { kitTargets } from "../../apps/docs/scripts/kit-gen";
import { choose } from "../../packages/svelte/skills/aurora-building-screens/scripts/catalog.mjs";
import {
  componentFacts,
  isPublicComponent,
  type ComponentFacts,
} from "../../apps/docs/scripts/kit-index";

/** Findings that stay until the table's owner decides them: finding → why. */
const KNOWN: Record<string, string> = {};

const real = componentFacts(kitTargets(), []);

const component = (
  name: string,
  more: Partial<ComponentFacts> = {},
): ComponentFacts => ({
  ...real.find((c) => c.name === "Tabs")!,
  name,
  props: [],
  ...more,
});
const COMPONENTS = [
  component("Apple", {
    props: [
      {
        name: "size",
        type: '"sm" | "md"',
        required: false,
        values: ["sm", "md"],
        deprecatedValues: { tiny: "sm" },
      },
      {
        name: "weight",
        type: "string",
        required: false,
        description: "Deprecated: use `size`.",
      },
    ],
  }),
  component("Pear"),
  component("Quince", { deprecated: true }),
];

const row = (
  when: TableRow["when"],
  use = "Apple",
  more: Partial<TableRow> = {},
): TableRow => ({ when, use, why: "Because.", ...more });
const table = (
  rows: TableRow[],
  more: Partial<DecisionTable> = {},
): DecisionTable => ({
  id: "fruit",
  title: "Picking fruit",
  job: "A person picks a fruit.",
  words: ["fruit"],
  questions: [
    {
      id: "colour",
      ask: "Which colour?",
      answers: { red: "red", green: "green" },
    },
    { id: "count", ask: "How many?", kind: "count" },
  ],
  rows,
  ...more,
});
/** A table without a problem; each case below breaks one thing. */
const SOUND = [
  row({ colour: "red", count: { max: 5 } }),
  row({ colour: ["red"] }, "Pear"),
  row({}, "Pear"),
];
const problems = (rows: TableRow[], more: Partial<DecisionTable> = {}) =>
  tableProblems([table(rows, more)], COMPONENTS);

describe("the real tables", () => {
  const tables = readTables();

  it("have no problem", () => {
    expect(tables.length).toBeGreaterThan(0);
    expect(tableProblems(tables, real.filter(inCatalogue)).sort()).toEqual(
      Object.keys(KNOWN).sort(),
    );
  });

  it("refuse a row that leads to a pattern page, which nobody can import", () => {
    const rows = [row({}, "ListPage")];
    expect(
      tableProblems([table(rows, { questions: [] })], real.filter(inCatalogue)),
    ).toEqual(["fruit row 1 (ListPage): ListPage is not in the index"]);
  });

  it("go into the catalogue with the components a consumer can import", () => {
    const catalog = catalogIndex(real, tables);
    expect(catalog.clusters).toEqual(tables);
    expect(catalog.components.filter((c) => !c.entry)).toEqual([]);
    // A pattern is a public page, not a part to import.
    expect(real.filter(isPublicComponent).map((c) => c.name)).toContain(
      "ListPage",
    );
    expect(catalog.components.map((c) => c.name)).not.toContain("ListPage");
    const tabs = catalog.components.find((c) => c.name === "Tabs");
    expect(tabs).toMatchObject({
      entry: "@aurora/svelte/tabs",
      clusters: ["one-of-several"],
    });
    expect(tabs).not.toHaveProperty("props");
    expect(
      catalog.components.find((c) => c.name === "TogglePill")?.deprecated,
    ).toMatch(/FilterChips/);
    // A terminal has no link to follow.
    expect(JSON.stringify(catalog.components)).not.toMatch(/\]\([^)]*\/c\//);
  });

  it("lead a phone's tab bar to the navigation, and an app's frame to its table", () => {
    const ask = (words: string) => {
      const found = choose(catalogIndex(real, tables), words);
      return {
        tables: found.clusters.map((t) => t.id),
        first: found.components[0]?.name,
      };
    };
    expect(ask("a tab bar at the bottom on a phone")).toEqual({
      tables: [],
      first: "BottomNav",
    });
    expect(ask("app frame with a sidebar")).toEqual({
      tables: ["frames"],
      first: "AppShell",
    });
  });
});

describe("tableProblems", () => {
  it("a sound table has none", () => {
    expect(problems(SOUND)).toEqual([]);
  });

  it("a component that is not in the index", () => {
    expect(problems([...SOUND.slice(0, 2), row({}, "Plum")])).toEqual([
      "fruit row 3 (Plum): Plum is not in the index",
    ]);
  });

  it("a deprecated component", () => {
    expect(problems([...SOUND.slice(0, 2), row({}, "Quince")])).toEqual([
      "fruit row 3 (Quince): Quince is deprecated",
    ]);
  });

  it.each([
    [{ taste: "sweet" }, 'Apple has no prop "taste"'],
    [{ weight: "heavy" }, 'the prop "weight" is deprecated'],
    [{ size: "xl" }, 'size="xl" is not one of sm, md'],
    [{ size: "tiny" }, 'size="tiny" is deprecated, use "sm"'],
  ])("a prop the component does not take: %j", (props, message) => {
    expect(
      problems([
        row({ colour: "red", count: { max: 5 } }, "Apple", { props }),
        ...SOUND.slice(1),
      ]),
    ).toEqual([`fruit row 1 (Apple): ${message}`]);
  });

  it("a deprecated prop or value in a note, but no other code in it", () => {
    const noted = (note: string) =>
      problems([
        row({ colour: "red", count: { max: 5 } }, "Apple", { note }),
        ...SOUND.slice(1),
      ]);
    expect(noted('`size="tiny"`, and `weight` or `weight="heavy"`.')).toEqual([
      'fruit row 1 (Apple): in the note, size="tiny" is deprecated, use "sm"',
      'fruit row 1 (Apple): in the note, the prop "weight" is deprecated',
      'fruit row 1 (Apple): in the note, the prop "weight" is deprecated',
    ]);
    expect(
      noted('`size`, `size="sm"`, `peelApple`, `tiny`, `Pear` or weight.'),
    ).toEqual([]);
  });

  it("a prop a component's own source marks deprecated", () => {
    const rows = [row({}, "ConfirmDialog", { note: "Not `typedConfirm`." })];
    expect(
      tableProblems(
        [table(rows, { questions: [] })],
        real.filter(isPublicComponent),
      ),
    ).toEqual([
      'fruit row 1 (ConfirmDialog): in the note, the prop "typedConfirm" is deprecated',
    ]);
  });

  it.each([
    { maximum: 5 },
    { max: 5, maximum: 5 },
    {},
    { max: 2.5 },
    { max: "5" },
    { min: 6, max: 5 },
  ])("a count's range that is none: %j", (range) => {
    expect(
      problems([
        row({
          colour: "red",
          count: range as unknown as TableRow["when"][string],
        }),
        ...SOUND,
      ]),
    ).toEqual([
      `fruit row 1 (Apple): "count" takes min, max or both, whole numbers with min <= max, not ${JSON.stringify(range)}`,
    ]);
  });

  it("a question id or a table id that comes twice", () => {
    const { questions } = table(SOUND);
    expect(
      problems(SOUND, { questions: [...questions, questions[0]!] }),
    ).toEqual(['fruit: the question "colour" is defined more than once']);
    expect(tableProblems([table(SOUND), table(SOUND)], COMPONENTS)).toEqual([
      "fruit: more than one table has this id",
    ]);
  });

  it.each<[TableRow["when"], string]>([
    [{ taste: "sweet" }, 'question "taste" is not defined'],
    [{ colour: "blue" }, '"colour" has no answer "blue"'],
    [{ colour: ["red", "blue"] }, '"colour" has no answer "blue"'],
    [{ colour: { max: 2 } }, '"colour" has no answer "{"max":2}"'],
    [{ count: "many" }, '"count" is a count and takes { min, max }'],
  ])("a question or an answer the table does not define: %j", (when, says) => {
    expect(problems([row(when), ...SOUND])).toEqual([
      `fruit row 1 (Apple): ${says}`,
    ]);
  });

  it("a question no row uses", () => {
    expect(problems([row({ colour: "red" }), row({}, "Pear")])).toEqual([
      'fruit: no row uses "count"',
    ]);
  });

  it("a row the rows above leave nothing for", () => {
    expect(
      problems([
        row({ colour: "red" }),
        row({ colour: "green", count: { max: 5 } }),
        row({ count: { max: 3 } }, "Pear"),
        row({}, "Pear"),
      ]),
    ).toEqual(["fruit row 3 (Pear): never reached, no case is left for it"]);
  });

  it("the answers that reach no row, as one line per gap", () => {
    expect(
      problems([
        row({ colour: "red" }),
        row({ colour: "green", count: { max: 5 } }),
        row({ colour: "green", count: { min: 7, max: 12 } }),
      ]),
    ).toEqual([
      "fruit: no row fits colour=green, count=6",
      "fruit: no row fits colour=green, count=13 or more",
    ]);
    expect(
      problems([
        row({ colour: "red", count: { max: 5 } }),
        row({ colour: "red" }),
      ]),
    ).toEqual(["fruit: no row fits colour=green"]);
  });

  it("a word two tables claim, in any case", () => {
    expect(
      tableProblems(
        [table(SOUND), table(SOUND, { id: "trees", words: ["tree", "Fruit"] })],
        COMPONENTS,
      ),
    ).toEqual(['trees: the word "Fruit" belongs to fruit already']);
  });

  it("an exception that is no phrase around one of the table's words", () => {
    expect(problems(SOUND, { except: ["fruit fly", "Fruits-basket"] })).toEqual(
      [],
    );
    // A part of a longer word calls nothing, and the whole word is the table's own.
    expect(
      problems(SOUND, {
        words: ["ripe fruit"],
        except: ["ripe fruit", "fruit fly"],
      }),
    ).toHaveLength(2);
    expect(problems(SOUND, { except: ["fruit", "tab bar"] })).toEqual([
      'fruit: "fruit" under except is no phrase around one of the table\'s words',
      'fruit: "tab bar" under except is no phrase around one of the table\'s words',
    ]);
  });

  it("a note or a why over the limit, and a missing why", () => {
    const long = "x".repeat(201);
    expect(
      problems([
        row({ colour: "red", count: { max: 5 } }, "Apple", { note: long }),
        row({ colour: "red" }, "Pear", { why: long }),
        row({}, "Pear", { why: "" }),
      ]),
    ).toEqual([
      "fruit row 1 (Apple): note is longer than 200 characters",
      "fruit row 2 (Pear): why is longer than 200 characters",
      "fruit row 3 (Pear): has no why",
    ]);
  });
});
