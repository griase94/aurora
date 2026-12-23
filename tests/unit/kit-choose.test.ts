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
  readTables,
  tableProblems,
  type DecisionTable,
  type TableRow,
} from "../../apps/docs/scripts/kit-catalog";
import { kitTargets } from "../../apps/docs/scripts/kit-gen";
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
    expect(
      tableProblems(tables, real.filter(isPublicComponent)).sort(),
    ).toEqual(Object.keys(KNOWN).sort());
  });

  it("go into the catalogue with the components a consumer can import", () => {
    const catalog = catalogIndex(real, tables);
    expect(catalog.clusters).toEqual(tables);
    expect(catalog.components.filter((c) => !c.entry)).toEqual([]);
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
    [{ weight: "heavy" }, 'Apple has no prop "weight"'],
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
