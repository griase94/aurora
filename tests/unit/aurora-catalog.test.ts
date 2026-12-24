// @vitest-environment node
/**
 * `aurora-skills choose` and `aurora-skills component`: an agent in an app
 * finds the decision table and the component by the words it has, and is told
 * plainly when there is none. Run against a small made-up catalogue, and for
 * the words people use against the real decision tables.
 */
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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
      purpose: "Holds an apple.",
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

const TABLES = join(__dirname, "../../packages/svelte/choose");
/** The real tables, beside made-up components no table leads to. */
const REAL = {
  ...SAMPLE,
  components: [
    part("DateField", { useWhen: ["A date a person types or picks"] }),
    part("LampShade", {
      purpose: "Dims the light a file is read by.",
      useWhen: ["A file on a desk"],
    }),
  ],
  clusters: readdirSync(TABLES)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(TABLES, f), "utf8"))),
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
const catalogFile = () =>
  join(root, "node_modules", "@aurora", "svelte", "catalog.json");
const install = (data: unknown) =>
  writeFileSync(catalogFile(), JSON.stringify(data));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "aurora-catalog-"));
  mkdirSync(join(root, "node_modules", "@aurora", "svelte"), {
    recursive: true,
  });
  install(SAMPLE);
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
        "Next: aurora-skills component <Name>. A rule of a screen (what stays pinned, the room in a form, how a dialog closes) is no component: 'The screen rules' in the skill aurora-building-screens. Nothing here does the job? Then build nothing yet: 'When the library falls short' in that skill comes first.",
      ].join("\n"),
    );
  });

  it.each(["NEXT", "NOTHING"] as const)(
    "%s names headings the skill has",
    (end) => {
      const skill = readFileSync(
        new URL(
          "../../packages/svelte/skills/aurora-building-screens/SKILL.md",
          import.meta.url,
        ),
        "utf8",
      );
      const quoted = [...catalog[end].matchAll(/'([^']+)'/g)].map((m) => m[1]);
      expect(quoted).toHaveLength(2);
      for (const heading of quoted)
        expect(skill).toContain(`\n## ${heading}\n`);
    },
  );

  it.each([
    ["nothing", "zzz"],
    ["the job", "someone reads at night"],
    ["a question", "bright"],
    ["one word of a title", "a room"],
  ])(
    "prints no table on a hit in %s, and lists the titles",
    (_where, asked) => {
      expect(run("choose", asked)).toBe(0);
      expect(printed().split("\n").slice(0, 3)).toEqual([
        `No component and no decision table matches "${asked}". Ask once more in other words, or in those of a table's title:`,
        "  - Picking fruit",
        "  - Lighting a room",
      ]);
      expect(printed()).not.toContain("## ");
      expect(printed().endsWith(catalog.NOTHING)).toBe(true);
    },
  );

  it.each([
    ["one of its words", "a lantern"],
    ["its title", "lighting a room"],
    ["a component a row uses", "lamp shade"],
  ])("prints a table when the query names %s", (_what, asked) => {
    expect(run("choose", asked)).toBe(0);
    expect(printed()).toContain("## Lighting a room");
    expect(printed()).not.toContain("## Picking fruit");
  });

  it("puts components that match better first, and the table after them as related", () => {
    // Two of the crate's other names against the table's title alone.
    expect(run("choose", "picking fruit into a punnet or a wooden box")).toBe(
      0,
    );
    const at = [
      "## Components",
      "AppleCrate (Stable)",
      "Related tables",
      "## Picking fruit",
    ].map((line) => printed().indexOf(line));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  describe("over the real tables", () => {
    beforeEach(() => install(REAL));
    const ask = (words: string) => {
      expect(run("choose", words, "--json")).toBe(0);
      const found = JSON.parse(printed());
      return {
        lead: found.lead,
        tables: found.clusters.map((t: { id: string }) => t.id).sort(),
        components: found.components.map((c: { name: string }) => c.name),
      };
    };

    it.each([
      ["confirm delete", ["overlays"]],
      ["ask before deleting an invoice", ["overlays"]],
      ["show a success message", ["messages"]],
      ["saving failed", ["messages"]],
      ["tabs", ["one-of-several"]],
      ["choose a country", ["one-of-several"]],
      ["filter a list", ["collections", "one-of-several"]],
      ["edit a record", ["collections", "overlays"]],
    ])("%s → %j", (words, tables) => {
      expect(ask(words)).toEqual({ lead: "clusters", tables, components: [] });
    });

    it("a tab bar → the navigation, not the table for picking one of several", () => {
      const bar = ask("a tab bar at the bottom on a phone");
      expect(bar).toMatchObject({ lead: "components", tables: [] });
      expect(bar.components).toContain("BottomNav");
      for (const words of ["tab", "tabs", "tabs under a tab bar"])
        expect(ask(words).tables).toEqual(["one-of-several"]);
    });

    it("the frame of an app and of a page → its table, AppShell first", () => {
      expect(ask("app frame with a sidebar").tables).toEqual(["frames"]);
      expect(run("choose", "app frame with a sidebar")).toBe(0);
      expect(printed()).toMatch(/\n1\. .*AppShell/);
    });

    it("pick a date → the component, before any table", () => {
      expect(ask("pick a date")).toMatchObject({
        lead: "components",
        components: ["DateField"],
      });
      expect(run("choose", "pick a date")).toBe(0);
      expect(printed()).toMatch(/^## Components\nDateField /);
    });

    it("upload a file → no table, and no component on one common word", () => {
      expect(ask("upload a file")).toEqual({
        lead: null,
        tables: [],
        components: [],
      });
    });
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
      /no component AppleCrat; the nearest are AppleCrate, AppleBag, \w+\. Search by the job: aurora-skills choose /,
    );
  });

  it.each(["AppleCrateLid", "AppleCrate.Lid", "apple-crate-lid"])(
    "says which component %s may be a part of, and exits 1",
    (asked) => {
      expect(run("component", asked)).toBe(1);
      expect(err.join("\n")).toContain(
        `no component ${asked}; the catalogue lists components, so if this is a part of AppleCrate, read aurora-skills component AppleCrate; the nearest are AppleCrate, `,
      );
    },
  );

  it("takes no longer word for a part: AppleCrates is not AppleCrate's", () => {
    expect(run("component", "AppleCrates")).toBe(1);
    expect(err.join("\n")).toContain(
      "no component AppleCrates; the nearest are AppleCrate, ",
    );
  });

  describe("with the package's kit.json", () => {
    const kitFile = () =>
      join(root, "node_modules", "@aurora", "svelte", "kit.json");
    const prop = (name: string, more: Record<string, unknown> = {}) => ({
      name,
      type: "string",
      required: false,
      ...more,
    });
    const KIT = {
      components: [
        {
          name: "AppleCrate",
          importLine:
            'import { AppleCrate } from "@aurora/svelte/apple-crate";',
          inherits: ["button", "a"],
          props: [
            prop("size", {
              type: "CrateSize",
              values: ["sm", "md"],
              default: '"md"',
              description: `How much it ${"really ".repeat(30)}holds. \`sm\` is an old name of \`md\`.`,
            }),
            prop("ripe", { type: "Ripeness" }),
            prop("leaf", { type: "Snippet" }),
            prop("ref", { type: "HTMLButtonElement" }),
            prop("url", { type: "URL" }),
            prop("open", { type: "boolean", bindable: true }),
            prop("fruit", { required: true, description: "What is in it." }),
            prop("filled", { description: "Deprecated: use `fruit`." }),
            prop("lid", {
              description: `First. ${"Long ".repeat(40)}second. Third.`,
            }),
          ],
          examples: [{ name: "Example", code: "<AppleCrate\n\n  open\n/>" }],
        },
        {
          name: "PearBowl",
          importLine: 'import * as PearBowl from "@aurora/svelte/pear-bowl";',
          props: [prop("merged")],
          parts: [
            {
              name: "PearBowl.Root",
              source: "src/pear-bowl.svelte",
              props: [prop("rim", { type: "number", default: "2" })],
            },
            {
              name: "PearBowl.Foot",
              props: [],
              inherits: ["div"],
              propsType: "PearBowlFootProps",
            },
            {
              name: "PearBowl.Lid",
              props: [prop("shut", { type: "boolean" })],
              propsType: "Bowl.LidProps",
              primitive: { name: "bits-ui Bowl.Lid", docs: "https://b.test" },
            },
            {
              name: "PearBowl.Rim",
              props: [],
              propsType: "WithoutChild<Bowl.RimProps>",
            },
            { name: "PearBowl.Gap", props: [] },
          ],
        },
      ],
    };
    const lines = () => printed().split("\n");
    beforeEach(() => writeFileSync(kitFile(), JSON.stringify(KIT)));

    it("prints the import, the props with their values, and the example", () => {
      expect(run("component", "AppleCrate")).toBe(0);
      expect(lines()).toContain(
        'Import: import { AppleCrate } from "@aurora/svelte/apple-crate";',
      );
      const from = lines().indexOf(
        "Props, besides the attributes of a native <button> or <a>:",
      );
      expect(lines().slice(from)).toEqual([
        "Props, besides the attributes of a native <button> or <a>:",
        // Required first. A long text ends after a whole sentence, but not
        // where values are named: one of them may be an old name.
        "  - fruit (required): string. What is in it.",
        `  - size: "sm" | "md" = "md". How much it ${"really ".repeat(30)}holds. \`sm\` is an old name of \`md\`.`,
        "  - ripe: Ripeness",
        "  - leaf: Snippet",
        "  - ref: HTMLButtonElement",
        "  - url: URL",
        "  - open (bindable): boolean",
        "  - lid: string. First.",
        "  Deprecated, not for new code: filled (use `fruit`)",
        "Types given by name alone: Ripeness. They are declared in node_modules/@aurora/svelte/dist/**/*.d.ts; look a value up there, do not guess it.",
        "",
        "Example:",
        "  <AppleCrate",
        "",
        "    open",
        "  />",
      ]);
    });

    it("prints a compound's parts, each with its own props", () => {
      expect(run("component", "PearBowl")).toBe(0);
      const from = lines().indexOf("The parts, each with its own props:");
      expect(lines().slice(from + 1)).toEqual([
        "PearBowl.Root:",
        "  - rim: number = 2",
        "PearBowl.Foot: the attributes of a native <div>",
        "PearBowl.Lid, besides the props of bits-ui Bowl.Lid (https://b.test):",
        "  - shut: boolean",
        "PearBowl.Rim: the props of the type WithoutChild<Bowl.RimProps>",
        "PearBowl.Gap: no props of its own",
      ]);
      expect(printed()).not.toContain("merged");
    });

    it("gives every description in full as JSON, and no source path", () => {
      expect(run("component", "AppleCrate", "--json")).toBe(0);
      const { api } = JSON.parse(printed());
      expect(api.props.at(-1).description).toMatch(/second\. Third\.$/);
      expect(api.example).toContain("<AppleCrate");
      expect(run("component", "PearBowl", "--json")).toBe(0);
      expect(printed()).not.toContain("src/pear-bowl.svelte");
    });

    it.each([
      ["missing", undefined],
      ["broken", "{"],
      ["without the component", '{"components":[]}'],
      ["of another shape", "[]"],
    ])("still prints the card when kit.json is %s", (_, text) => {
      if (text === undefined) rmSync(kitFile());
      else writeFileSync(kitFile(), text);
      expect(run("component", "AppleCrate")).toBe(0);
      expect(printed()).toContain("Also called: punnet, wooden box");
      expect(lines().at(-1)).toMatch(/^Props: not in the kit\.json .*d\.ts\.$/);
      expect(err).toEqual([]);
    });
  });
});

it.each([
  ["{", "cannot read"],
  ["{}", 'it has no "components" list'],
  ['{"components":[]}', 'it has no "clusters" list'],
  ['{"components":[{}],"clusters":[]}', 'components[0] has no "name"'],
])("says in one line what is wrong with the catalogue %s", (text, says) => {
  writeFileSync(catalogFile(), text);
  for (const argv of [
    ["choose", "apple"],
    ["component", "AppleBag"],
  ]) {
    expect(run(...argv)).toBe(2);
    expect(out).toEqual([]);
    expect(err).toHaveLength(1);
    expect(err[0]).toContain(catalogFile());
    expect(err[0]).toContain(says);
    expect(err[0]).not.toContain("\n");
  }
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
