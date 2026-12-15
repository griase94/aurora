// @vitest-environment node
import { describe, expect, it } from "vitest";
import { formatValue } from "../value/index.js";
import { defineColumn } from "./define-column";
import { formatCell } from "./format";
import {
  groupRuns,
  groupTotals,
  tableTotals,
  totalCell,
  totalsScope,
} from "./totals";

type Entry = { team: string; name: string; hours: number; cost: number };

const column = defineColumn<Entry>();
const sum =
  (field: "hours" | "cost") =>
  ({ rows }: { rows: readonly Entry[] }) =>
    rows.reduce((a, r) => a + r[field], 0);
const columns = [
  column({ id: "name", header: "Name" }),
  column({ id: "hours", header: "Hours", kind: "number", total: sum("hours") }),
  column({ id: "cost", header: "Cost", kind: "money", total: sum("cost") }),
];
const rows: Entry[] = [
  { team: "red", name: "One", hours: 2, cost: 1000 },
  { team: "red", name: "Two", hours: 3, cost: 2500 },
  { team: "blue", name: "Three", hours: 4, cost: 500 },
];

describe("totalsScope", () => {
  it("client rows: every total covers all rows", () => {
    expect(totalsScope(columns, { mode: "client", allLoaded: false })).toEqual({
      columns: {
        hours: { scope: "all", source: "rows" },
        cost: { scope: "all", source: "rows" },
      },
      scope: "all",
    });
  });

  it("server rows, all loaded: all", () => {
    expect(
      totalsScope(columns, { mode: "server", allLoaded: true }).scope,
    ).toBe("all");
  });

  it("server rows, more match: the server's value is all, the rest page", () => {
    const plan = totalsScope(columns, {
      mode: "server",
      allLoaded: false,
      serverTotals: { cost: 99999 },
    });
    expect(plan.columns).toEqual({
      hours: { scope: "page", source: "rows" },
      cost: { scope: "all", source: "server" },
    });
    expect(plan.scope).toBe("page");
    expect(
      totalsScope(columns, {
        mode: "server",
        allLoaded: false,
        serverTotals: { cost: 1, hours: 2 },
      }).scope,
    ).toBe("all");
  });

  it("a table without totals has scope all", () => {
    expect(
      totalsScope([column({ id: "name", header: "N" })], {
        mode: "server",
        allLoaded: false,
      }),
    ).toEqual({ columns: {}, scope: "all" });
  });
});

describe("tableTotals", () => {
  it("computes each total over the rows with its scope", () => {
    const seen: string[] = [];
    const cols = [
      ...columns,
      column({
        id: "team",
        header: "Team",
        total: ({ scope }) => {
          seen.push(scope);
          return null;
        },
      }),
    ];
    const t = tableTotals(cols, rows, {
      mode: "server",
      allLoaded: false,
      serverTotals: { cost: 123 },
    });
    expect(t.values).toEqual({ hours: 9, cost: 123, team: null });
    expect(seen).toEqual(["page"]);
    expect(t.scope).toBe("page");
  });
});

describe("groupRuns and groupTotals", () => {
  it("finds contiguous runs", () => {
    const sorted = [...rows, { ...rows[0]!, name: "Four" }];
    expect(groupRuns(sorted, (r) => r.team)).toEqual([
      { group: "red", start: 0, end: 2 },
      { group: "blue", start: 2, end: 3 },
      { group: "red", start: 3, end: 4 },
    ]);
    expect(groupRuns([], (r: Entry) => r.team)).toEqual([]);
  });

  it("totals each run, a server value by group winning", () => {
    const runs = groupRuns(rows, (r) => r.team);
    expect(
      groupTotals(columns, rows, runs, {
        serverTotals: { blue: { hours: 40 } },
      }),
    ).toEqual([
      {
        group: "red",
        start: 0,
        end: 2,
        partial: false,
        values: { hours: 5, cost: 3500 },
      },
      {
        group: "blue",
        start: 2,
        end: 3,
        partial: false,
        values: { hours: 40, cost: 500 },
      },
    ]);
  });

  it("marks a group split into runs partial and never repeats its server value", () => {
    const sorted = [...rows, { ...rows[0]!, name: "Four", hours: 1 }];
    const out = groupTotals(
      columns,
      sorted,
      groupRuns(sorted, (r) => r.team),
      {
        serverTotals: { red: { hours: 99 } },
      },
    );
    expect(out.map((r) => [r.group, r.partial, r.values.hours])).toEqual([
      ["red", true, 5],
      ["blue", false, 4],
      ["red", true, 1],
    ]);
  });

  it("marks the runs at the page's edges partial when not all rows are loaded", () => {
    const three = [...rows, { team: "green", name: "Five", hours: 7, cost: 1 }];
    const out = groupTotals(
      columns,
      three,
      groupRuns(three, (r) => r.team),
      {
        serverTotals: {
          red: { hours: 99 },
          blue: { hours: 40 },
          green: { hours: 77 },
        },
        allLoaded: false,
      },
    );
    expect(out.map((r) => [r.group, r.partial, r.values.hours])).toEqual([
      ["red", true, 5],
      ["blue", false, 40],
      ["green", true, 7],
    ]);
  });

  it("passes scope group", () => {
    const scopes: string[] = [];
    const c = column({
      id: "hours",
      header: "H",
      kind: "number",
      total: ({ scope }) => (scopes.push(scope), 0),
    });
    groupTotals(
      [c],
      rows,
      groupRuns(rows, (r) => r.team),
    );
    expect(scopes).toEqual(["group", "group"]);
  });
});

describe("totalCell", () => {
  const [, hours, cost] = columns;

  it("formats a value like a cell, a string as it is", () => {
    expect(totalCell(hours!, 1234.5, { locale: "en" }).text).toBe("1,234.5");
    expect(totalCell(cost!, 4000, { locale: "en", currency: "EUR" }).text).toBe(
      formatValue(4000, { kind: "money" }, { locale: "en", currency: "EUR" }),
    );
    expect(totalCell(hours!, "n/a", { locale: "en" })).toEqual({
      empty: false,
      value: "n/a",
      text: "n/a",
    });
  });

  it("calls format without a row; reading the row must be guarded", () => {
    const c = column({
      id: "hours",
      header: "H",
      kind: "number",
      format: (v, row) => (row ? `${v} h (${row.team})` : `${v} h`),
    });
    expect(totalCell(c, 9, { locale: "en" }).text).toBe("9 h");
    expect(formatCell(c, rows[0]!, { locale: "en" }).text).toBe("2 h (red)");
    column({
      id: "hours",
      header: "H",
      kind: "number",
      // @ts-expect-error row is undefined for totals and width hints
      format: (v, row) => `${v} ${row.team}`,
    });
  });

  it("treats null and NaN as empty", () => {
    expect(totalCell(hours!, null, { locale: "en" }).empty).toBe(true);
    expect(totalCell(hours!, Number.NaN, { locale: "en" }).empty).toBe(true);
  });
});

describe("total typing", () => {
  it("is checked against the column's value", () => {
    column({
      id: "hours",
      header: "H",
      kind: "number",
      total: () => "about 10",
    });
    column({
      id: "hours",
      header: "H",
      kind: "number",
      // @ts-expect-error a number column's total cannot be a Date
      total: () => new Date(0),
    });
    expect(true).toBe(true);
  });
});
