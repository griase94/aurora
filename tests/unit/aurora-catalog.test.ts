// @vitest-environment node
/**
 * `aurora-skills choose` and `aurora-skills component`: an agent in an app
 * finds the decision table and the component by the words it has, and is told
 * plainly when there is none. Run against a small made-up catalogue.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as catalog from "../../packages/svelte/skills/aurora-building-screens/scripts/catalog.mjs";

const part = (name: string, more: Record<string, unknown> = {}) => ({
  name,
  entry: `@aurora/svelte/${name.replace(/(?<!^)([A-Z])/g, "-$1").toLowerCase()}`,
  group: "Sample",
  status: "Stable",
  purpose: "",
  useWhen: [],
  notFor: [],
  instead: [],
  ask: [],
  alsoCalled: [],
  clusters: [],
  ...more,
});
const SAMPLE = {
  schemaVersion: 1,
  package: { name: "@aurora/svelte", version: "0.0.0" },
  components: [
    part("AppleCrate", {
      purpose: "Holds apples.",
      useWhen: ["For ripe ones.", "For a market.", "For a third thing."],
      notFor: ["For pears."],
      instead: [
        { when: "A single one", use: "`PearBowl`", targets: ["PearBowl"] },
      ],
      ask: [{ question: "Is it ripe?", decides: "Then the crate." }],
      alsoCalled: ["punnet", "wooden box"],
      clusters: ["fruit"],
    }),
    part("AppleBag", {
      status: "Deprecated",
      deprecated: "AppleCrate absorbs it.",
    }),
    part("PearBowl", { purpose: "Shows pears.", clusters: ["fruit"] }),
    part("LampShade", { purpose: "Dims a light." }),
  ],
  clusters: [
    {
      id: "fruit",
      title: "Picking fruit",
      job: "A person takes something from the orchard.",
      words: ["harvest", "basket"],
      questions: [
        {
          id: "kind",
          ask: "Which kind?",
          answers: { apple: "an apple", pear: "a pear" },
        },
        { id: "count", ask: "How many?", kind: "count" },
      ],
      rows: [
        {
          when: { kind: "apple", count: { max: 5 } },
          use: "PearBowl",
          props: { size: "sm" },
          note: "Set the size.",
          why: "Few fit a bowl.",
        },
        { when: { kind: "apple" }, use: "AppleCrate", why: "Many need room." },
        { when: {}, use: "PearBowl", why: "Pears bruise." },
      ],
    },
    {
      id: "light",
      title: "Lighting a room",
      job: "Someone reads at night.",
      words: ["lantern"],
      questions: [
        { id: "bright", ask: "Is it bright?", answers: { no: "no" } },
      ],
      rows: [{ when: {}, use: "LampShade", why: "It dims." }],
    },
  ],
};

let root = "";
let out: string[] = [];
let err: string[] = [];
const run = (...argv: string[]) => {
  out = [];
  err = [];
  return catalog.main(argv, root, join(root, "a", "b", "c"));
};
const printed = () => out.join("\n");

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "aurora-catalog-"));
  const dir = join(root, "node_modules", "@aurora", "svelte");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "catalog.json"), JSON.stringify(SAMPLE));
  vi.spyOn(console, "log").mockImplementation((s) => void out.push(String(s)));
  vi.spyOn(console, "error").mockImplementation(
    (s) => void err.push(String(s)),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(root, { recursive: true, force: true });
});

describe("choose", () => {
  it("finds a component by its name, and puts a deprecated one last", () => {
    expect(run("choose", "apples")).toBe(0);
    expect(printed()).toContain(
      [
        "AppleCrate (Stable) from @aurora/svelte/apple-crate",
        "Holds apples.",
        "Use when:",
        "  - For ripe ones.",
        "  - For a market.",
        "Not for:",
        "  - For pears.",
      ].join("\n"),
    );
    expect(printed()).toContain(
      "Deprecated, use instead: AppleCrate absorbs it.",
    );
    expect(printed().indexOf("AppleCrate (Stable)")).toBeLessThan(
      printed().indexOf("AppleBag (Deprecated)"),
    );
    expect(printed().split("\n").at(-1)).toMatch(
      /^Next: aurora-skills component <Name>\./,
    );
  });

  it("finds a component by what else people call it", () => {
    expect(run("choose", "a punnet", "--json")).toBe(0);
    expect(JSON.parse(printed())).toMatchObject({
      matched: true,
      clusters: [],
      components: [{ name: "AppleCrate" }],
    });
  });

  it("prints a table its words match: questions, then numbered rows", () => {
    expect(run("choose", "baskets")).toBe(0);
    expect(printed()).toBe(
      [
        "## Picking fruit",
        "A person takes something from the orchard.",
        "Answer the questions, then take the first row that fits. Ask the person what the task does not tell you.",
        "",
        "Questions",
        "  kind: Which kind?",
        "    apple: an apple",
        "    pear: a pear",
        "  count: How many? (a number)",
        "",
        "Rows",
        '  1. kind = apple, count at most 5 → PearBowl size="sm"',
        "     Note: Set the size.",
        "     Why: Few fit a bowl.",
        "  2. kind = apple → AppleCrate",
        "     Why: Many need room.",
        "  3. anything else → PearBowl",
        "     Why: Pears bruise.",
        "",
        "Next: aurora-skills component <Name>. Nothing fits? Read the table first; then 'When the library falls short' in the skill aurora-building-screens.",
      ].join("\n"),
    );
  });

  it("without a match prints the tables with the nearest words, else all of them by title", () => {
    expect(run("choose", "harvester")).toBe(0);
    expect(printed()).toMatch(/^No component matched "harvester"\./);
    expect(printed()).toContain("## Picking fruit");
    expect(printed()).not.toContain("Lighting a room");

    expect(run("choose", "zzz")).toBe(0);
    expect(printed()).toMatch(/^No component matched "zzz"\./);
    expect(printed()).toContain("  - Lighting a room: Someone reads at night.");
    expect(printed()).not.toContain("## ");
  });
});

describe("component", () => {
  it("prints the card, and of each table only the rows that lead to it", () => {
    expect(run("component", "applecrate")).toBe(0);
    for (const line of [
      "  - For a third thing.",
      "  - A single one → `PearBowl`",
      "  - Is it ripe? Then the crate.",
      "Also called: punnet, wooden box",
      "  2. kind = apple → AppleCrate",
    ])
      expect(printed().split("\n")).toContain(line);
    expect(printed()).toContain("an earlier row that fits wins");
    expect(printed()).not.toContain("  1. ");
    expect(printed()).not.toContain("  3. ");
  });

  it("takes a folder name", () => {
    expect(run("component", "lamp-shade", "--json")).toBe(0);
    expect(JSON.parse(printed()).component.name).toBe("LampShade");
  });

  it("names the three nearest for one that does not exist, and exits 1", () => {
    expect(run("component", "AppleCrat")).toBe(1);
    expect(out).toEqual([]);
    expect(err.join("\n")).toMatch(
      /no component AppleCrat; the nearest are AppleCrate, AppleBag, \w+$/,
    );
  });
});

it("exits 1 without a catalogue, and 2 on a usage error", () => {
  expect(run("choose")).toBe(2);
  expect(run("choose", "apple", "--loud")).toBe(2);
  expect(run("component", "AppleBag", "PearBowl")).toBe(2);
  rmSync(join(root, "node_modules"), { recursive: true });
  expect(run("choose", "apple")).toBe(1);
  expect(err.join("\n")).toContain(
    "this Aurora version has no catalog.json; read kit.json instead",
  );
});
