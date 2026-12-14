// @vitest-environment node
/**
 * Every public entry of the Svelte package has a size budget (min+gzip of its
 * own code, scripts/kit-entry-size.mjs) in its own file under
 * apps/docs/kit-entry-budgets/, and stays under it. A new entry without a file
 * fails here; so does a file whose entry is gone. One file per entry, so pull
 * requests that add entries never touch the same file.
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
  readBudgets,
  seedBytes,
} from "../../scripts/kit-entry-size.mjs";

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

describe("the entries of the package", () => {
  it("each stay within their committed budget", async () => {
    const rows = await measureEntries();
    expect(budgetProblems(rows, readBudgets())).toEqual([]);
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
});
