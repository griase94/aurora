// @vitest-environment node
/**
 * Every public entry of the Svelte package has a size budget (min+gzip of its
 * own code, scripts/kit-entry-size.mjs) in its own file under
 * apps/docs/kit-entry-budgets/, and stays under it. A new entry without a file
 * fails here; so does a file whose entry is gone. One file per entry, so pull
 * requests that add entries never touch the same file. A raise is a file of
 * its own under apps/docs/budget-raises/ (scripts/budget-raises.mjs), so
 * pull requests that grow the same entry do not touch the same line either.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  budgetName,
  budgetProblems,
  measureEntries,
  raiseFor,
  readBudgets,
  seedBytes,
} from "../../scripts/kit-entry-size.mjs";
import {
  atlasRaises,
  parseRaise,
  readRaises,
  sumRaises,
} from "../../scripts/budget-raises.mjs";

const TMP = fileTempRoot("entry-budgets");

describe("the budget files", () => {
  it("name an entry by its specifier", () => {
    expect(budgetName("@aurora/svelte/button")).toBe("button.json");
    expect(budgetName("@aurora/svelte/parse/iban")).toBe("parse--iban.json");
  });

  it("seed at today's size plus 5 %, rounded up", () => {
    expect(seedBytes(1000)).toBe(1050);
    expect(seedBytes(1001)).toBe(1052);
  });

  it("are read from one file per entry", () => {
    const dir = mkdtempSync(join(TMP, "budgets-"));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "button.json"), '{ "bytes": 1200 }');
    writeFileSync(join(dir, "tabs.json"), '{ "bytes": 800 }');
    expect(readBudgets(dir)).toEqual({ "button.json": 1200, "tabs.json": 800 });
  });
});

describe("budgetProblems", () => {
  const rows = [
    { name: "button.json", specifier: "@aurora/svelte/button", bytes: 1000 },
    { name: "tabs.json", specifier: "@aurora/svelte/tabs", bytes: 900 },
  ];

  it("accepts sizes within budget", () => {
    expect(
      budgetProblems(rows, { "button.json": 1000, "tabs.json": 1200 }),
    ).toEqual([]);
  });

  it("fails an entry over its budget", () => {
    expect(
      budgetProblems(rows, { "button.json": 999, "tabs.json": 1200 }),
    ).toEqual([expect.stringContaining("1000 B is over its budget of 999 B")]);
  });

  it("fails an entry without a budget file", () => {
    expect(budgetProblems(rows, { "button.json": 1000 })).toEqual([
      expect.stringContaining("tabs: no budget"),
    ]);
  });

  it("fails a budget file whose entry is gone", () => {
    expect(
      budgetProblems(rows, {
        "button.json": 1000,
        "tabs.json": 1000,
        "old.json": 5,
      }),
    ).toEqual([expect.stringContaining("old.json: a budget for an entry")]);
  });
});

describe("the raise files", () => {
  const raise = (o: unknown, name = "grow-dialog.json") =>
    parseRaise(JSON.stringify(o), name);

  it("read a reason with entries, Atlas or both", () => {
    expect(
      raise({ why: "Drag handle.", entries: { dialog: 40 }, atlas: { js: 9 } }),
    ).toEqual({
      raise: {
        slug: "grow-dialog",
        why: "Drag handle.",
        entries: { dialog: 40 },
        atlas: { js: 9 },
      },
      problems: [],
    });
  });

  it("fail an unknown key, a missing reason, no budget and a bad number", () => {
    const problems = (o: unknown) => raise(o).problems.join("\n");
    expect(problems({ why: "x", entries: { a: 1 }, extra: 1 })).toMatch(
      /unknown key "extra"/,
    );
    expect(problems({ why: " ", entries: { a: 1 } })).toMatch(/"why"/);
    expect(problems({ why: "x" })).toMatch(/names no budget/);
    expect(problems({ why: "x", entries: { a: 0 } })).toMatch(/positive/);
    expect(problems({ why: "x", entries: { a: 1.5 } })).toMatch(/positive/);
    expect(problems({ why: "x", atlas: { css: 1 } })).toMatch(/not one of/);
    expect(problems({ why: "x", entries: {} })).toMatch(/at least one/);
    expect(parseRaise("{", "a.json").problems).toEqual([
      expect.stringContaining("budget-raises/a.json: not JSON"),
    ]);
    expect(raise({ why: "x", entries: { a: 1 } }, "Bad.json").problems).toEqual(
      [expect.stringContaining("<slug>.json")],
    );
  });

  it("sum per budget with their slugs, and leave out the excluded slug", () => {
    const dir = mkdtempSync(join(TMP, "raises-"));
    writeFileSync(join(dir, "README.md"), "# not a raise\n");
    writeFileSync(
      join(dir, "a.json"),
      JSON.stringify({ why: "a", entries: { dialog: 10 }, atlas: { js: 5 } }),
    );
    writeFileSync(
      join(dir, "b.json"),
      JSON.stringify({ why: "b", entries: { dialog: 20, tabs: 3 } }),
    );
    const { raises, problems } = readRaises(dir);
    expect(problems).toEqual([]);
    expect(sumRaises(raises, "entries")).toEqual({
      dialog: { bytes: 30, slugs: ["a", "b"] },
      tabs: { bytes: 3, slugs: ["b"] },
    });
    expect(readRaises(dir, { exclude: "b" }).raises.map((r) => r.slug)).toEqual(
      ["a"],
    );
    expect(atlasRaises(dir)).toEqual({
      js: { bytes: 5, slugs: ["a"] },
      cssShare: { bytes: 0, slugs: [] },
      singleShare: { bytes: 0, slugs: [] },
    });
    writeFileSync(join(dir, "c.json"), "{}");
    expect(() => atlasRaises(dir)).toThrow(/c\.json/);
  });

  it("raise an entry's budget, and fail a raise of an entry with no base file", () => {
    const rows = [
      { name: "button.json", specifier: "@aurora/svelte/button", bytes: 1000 },
    ];
    const r = (slug: string, entries: Record<string, number>) => ({
      slug,
      why: "x",
      entries,
      atlas: {},
    });
    const raised = {
      raises: [r("a", { button: 60 }), r("b", { button: 40 })],
      problems: [],
    };
    expect(budgetProblems(rows, { "button.json": 900 }, raised)).toEqual([]);
    expect(budgetProblems(rows, { "button.json": 899 }, raised)).toEqual([
      expect.stringContaining(
        "over its budget of 999 B (899 + raises 100: a, b)",
      ),
    ]);
    expect(
      budgetProblems(
        rows,
        { "button.json": 1000 },
        {
          raises: [r("c", { gone: 5 })],
          problems: ["budget-raises/d.json: not JSON"],
        },
      ),
    ).toEqual([
      "budget-raises/d.json: not JSON",
      expect.stringContaining('raises "gone", which has no'),
    ]);
  });

  it("--raise asks for what brings each entry over its budget to measured plus 5 %", () => {
    const rows = [
      { name: "button.json", specifier: "@aurora/svelte/button", bytes: 1000 },
      { name: "tabs.json", specifier: "@aurora/svelte/tabs", bytes: 500 },
    ];
    const others = [
      { slug: "o", why: "x", entries: { button: 50 }, atlas: {} },
    ];
    expect(
      raiseFor(rows, { "button.json": 900, "tabs.json": 600 }, others),
    ).toEqual([
      {
        entry: "button",
        specifier: "@aurora/svelte/button",
        budget: 950,
        measured: 1000,
        raise: 100,
        next: 1050,
      },
    ]);
  });
});

describe("the entries of the package", () => {
  it("each stay within their committed budget", async () => {
    const rows = await measureEntries();
    expect(budgetProblems(rows, readBudgets(), readRaises())).toEqual([]);
  }, 120_000);
});

describe("the script", () => {
  it("runs when reached through a symlink, and --only checks only those entries", () => {
    const link = join(mkdtempSync(join(TMP, "link-")), "size.mjs");
    symlinkSync(resolve("scripts/kit-entry-size.mjs"), link);
    const r = spawnSync(process.execPath, [link, "--check", "--only", "tone"], {
      encoding: "utf8",
    });
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("@aurora/svelte/tone ");
  }, 60_000);

  // Vitest sets NODE_ENV=test, and Vite builds for production only when
  // NODE_ENV says so: the test once measured every entry 100 to 200 B larger
  // than the script run from a shell, so a raise written by the script fell
  // short in CI.
  it("measures the same bytes in a test process as from a shell without NODE_ENV, and restores NODE_ENV", async () => {
    const before = process.env["NODE_ENV"];
    process.env["NODE_ENV"] = "test";
    let row: { bytes: number } | undefined;
    try {
      [row] = await measureEntries(["form-footer"]);
      expect(process.env["NODE_ENV"]).toBe("test");
    } finally {
      if (before === undefined) delete process.env["NODE_ENV"];
      else process.env["NODE_ENV"] = before;
    }
    const env = { ...process.env };
    delete env["NODE_ENV"];
    const r = spawnSync(
      process.execPath,
      [resolve("scripts/kit-entry-size.mjs"), "--only", "form-footer"],
      { encoding: "utf8", env },
    );
    expect(r.status).toBe(0);
    const shell = /@aurora\/svelte\/form-footer\s+(\d+) B/.exec(r.stdout)?.[1];
    expect(Number(shell)).toBe(row?.bytes);
  }, 120_000);
});
