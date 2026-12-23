import { describe, expect, it } from "vitest";
import {
  exitCode,
  parseArgs,
  parseRows,
  pickRows,
  summary,
} from "./train-budgets.mjs";

// Built from parts, so the scope check does not read these fixtures as real names.
const entry = (name: string) => `@${"aurora"}/svelte/${name}`;

/** A row as kit-entry-size.mjs prints it. */
const line = (name: string, bytes: number, budget: string) =>
  `${entry(name).padEnd(48)} ${String(bytes).padStart(7)} B  budget ${budget}`;

const row = (name: string, bytes: number, budget: number | null) => ({
  specifier: entry(name),
  bytes,
  budget,
});

const result = (over: Partial<Parameters<typeof summary>[0]> = {}) => ({
  base: "origin/main (0000000)",
  merged: ["a"],
  conflicts: [],
  rows: [row("button", 900, 1000)],
  checkStatus: 0,
  checkErrors: "",
  atlas: null,
  ...over,
});

describe("parseArgs", () => {
  it("reads flags and keeps the order of the refs", () => {
    expect(
      parseArgs(["--atlas", "b", "--base", "origin/x", "--", "a"]),
    ).toEqual({
      base: "origin/x",
      atlas: true,
      keep: false,
      fetch: false,
      refs: ["b", "a"],
    });
    expect(parseArgs(["--keep", "--fetch", "a"])).toMatchObject({
      base: "origin/main",
      keep: true,
      fetch: true,
    });
  });

  it("refuses an unknown option, a --base without a ref and no ref", () => {
    expect(() => parseArgs(["--atlsa", "a"])).toThrow(/unknown option/);
    expect(() => parseArgs(["--base", "--atlas", "a"])).toThrow(/--base/);
    expect(() => parseArgs(["--atlas"])).toThrow(/no ref/);
  });
});

describe("parseRows", () => {
  it("reads plain, raised and missing budgets and skips other lines", () => {
    const output = [
      line("button", 1234, "1300"),
      line("table", 9000, "8800 + raises 300 (one, two)"),
      line("a-name-that-is-longer-than-the-column-it-is-padded-to", 5, "-"),
      "vite: a warning",
      "",
    ].join("\n");
    expect(parseRows(output)).toEqual([
      row("button", 1234, 1300),
      row("table", 9000, 9100),
      row("a-name-that-is-longer-than-the-column-it-is-padded-to", 5, null),
    ]);
  });
});

describe("pickRows", () => {
  it("lists over, unbudgeted and within 1 %, least headroom first", () => {
    const rows = [
      row("roomy", 989, 1000),
      row("near", 990, 1000),
      row("full", 1000, 1000),
      row("over", 1001, 1000),
      row("new", 10, null),
    ];
    expect(pickRows(rows).map((r) => r.specifier)).toEqual(
      ["new", "over", "full", "near"].map(entry),
    );
  });
});

describe("summary and exit code", () => {
  it("passes within budget", () => {
    expect(exitCode(result())).toBe(0);
    expect(summary(result())).toContain("result: within budget");
  });

  it("fails an entry over its budget", () => {
    const r = result({ rows: [row("button", 1001, 1000)], checkStatus: 1 });
    expect(exitCode(r)).toBe(1);
    expect(summary(r)).toContain(
      `OVER ${entry("button")}: 1001 B of 1000 B, headroom -1 B`,
    );
  });

  it("fails a check or an Atlas budget that no row shows", () => {
    const stale = result({ checkStatus: 1, checkErrors: "stale budget\n" });
    expect(exitCode(stale)).toBe(1);
    expect(summary(stale)).toContain("  stale budget");
    const atlas = result({ atlas: { ok: false, lines: ["✗ over budget"] } });
    expect(exitCode(atlas)).toBe(1);
    expect(summary(atlas)).toContain("atlas budgets: FAILED\n  ✗ over budget");
  });

  it("says that a conflicting ref was not measured", () => {
    const r = result({
      conflicts: [{ ref: "b", files: ["x.ts", "y.ts"], detail: "" }],
    });
    expect(exitCode(r)).toBe(3);
    expect(summary(r)).toContain(
      "NOT MERGED, not measured: b: conflicts in x.ts, y.ts",
    );
  });
});
