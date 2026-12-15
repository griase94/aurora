// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import type { PlainDate } from "../value/index.js";
import { resolveColumns, RowHeaderConflictError } from "./columns";
import { defineColumn } from "./define-column";

type Item = {
  code: string;
  title: string;
  note: string;
  place: string;
  extra: string;
  state: string;
  amount: number;
  count: number;
  minutes: number;
  due: PlainDate;
  at: string;
  open: boolean;
};

const column = defineColumn<Item>();

function rolesOf(cols: Parameters<typeof resolveColumns>[0]) {
  const { columns } = resolveColumns(cols);
  return Object.fromEntries(columns.map((c) => [c.id, c.listRole]));
}

describe("resolveColumns: row header", () => {
  it("takes the marked column, else the first", () => {
    const a = column({ id: "code", header: "Code", kind: "id" });
    const b = column({ id: "title", header: "Title", rowHeader: true });
    expect(resolveColumns([a, b]).rowHeader).toBe("title");
    const r = resolveColumns([a, column({ id: "title", header: "Title" })]);
    expect(r.rowHeader).toBe("code");
    expect(r.columns.map((c) => c.rowHeader)).toEqual([true, false]);
    expect(resolveColumns([]).rowHeader).toBeNull();
    expect(resolveColumns([]).warnings).toEqual([]);
  });

  it("throws when two columns claim it", () => {
    const a = column({ id: "code", header: "Code", rowHeader: true });
    const b = column({ id: "title", header: "Title", rowHeader: true });
    expect(() => resolveColumns([a, b])).toThrow(RowHeaderConflictError);
  });

  it("keeps the id union and extra fields", () => {
    const extra = {
      ...column({ id: "code", header: "Code" }),
      cell: "x" as const,
    };
    const other = {
      ...column({ id: "title", header: "T" }),
      cell: "y" as const,
    };
    const r = resolveColumns([extra, other]);
    expectTypeOf(r.rowHeader).toEqualTypeOf<"code" | "title" | null>();
    expect(r.columns[0]!.cell).toBe("x");
    expect(r.columns[0]!.definedWith).toBe("defineColumn");
  });
});

describe("resolveColumns: defaults by kind", () => {
  it("aligns figures and dates to the end with tabular figures", () => {
    const { columns } = resolveColumns([
      column({ id: "title", header: "T" }),
      column({ id: "code", header: "C", kind: "id" }),
      column({ id: "state", header: "S", kind: "status" }),
      column({ id: "amount", header: "A", kind: "money" }),
      column({ id: "count", header: "N", kind: "number" }),
      column({ id: "minutes", header: "M", kind: "duration" }),
      column({ id: "due", header: "D", kind: "date" }),
      column({ id: "at", header: "At", kind: "datetime" }),
      column({ id: "note", header: "Time", kind: "time" }),
      column({ id: "open", header: "O", kind: "boolean" }),
    ]);
    const pick = (k: "align" | "wrap" | "tabular" | "hideable") =>
      columns.map((c) => c[k]);
    expect(pick("align")).toEqual([
      "start",
      "start",
      "start",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
      "center",
    ]);
    expect(pick("tabular")).toEqual([
      false,
      false,
      false,
      true,
      true,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(pick("wrap")).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(pick("hideable")).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it("lets the column's own values win", () => {
    const [c] = resolveColumns([
      column({
        id: "amount",
        header: "A",
        kind: "money",
        align: "start",
        wrap: true,
        hideable: true,
      }),
    ]).columns;
    expect([c!.align, c!.wrap, c!.hideable]).toEqual(["start", true, true]);
  });
});

describe("resolveColumns: list roles", () => {
  it("derives title, trailing, meta and hidden", () => {
    expect(
      rolesOf([
        column({ id: "title", header: "T", rowHeader: true }),
        column({ id: "note", header: "N" }),
        column({ id: "count", header: "Q", kind: "number" }),
        column({ id: "state", header: "S", kind: "status" }),
        column({ id: "amount", header: "A", kind: "money" }),
        column({ id: "place", header: "P" }),
        column({ id: "code", header: "C", kind: "id" }),
        column({ id: "due", header: "D", kind: "date" }),
        column({ id: "extra", header: "O" }),
        column({ id: "open", header: "B", kind: "boolean" }),
      ]),
    ).toEqual({
      title: "title",
      state: "trailing",
      amount: "trailing",
      count: "hidden",
      code: "meta",
      due: "meta",
      note: "meta",
      place: "hidden",
      extra: "hidden",
      open: "hidden",
    });
  });

  it("takes number or duration when no money column exists", () => {
    expect(
      rolesOf([
        column({ id: "title", header: "T" }),
        column({ id: "minutes", header: "M", kind: "duration" }),
        column({ id: "count", header: "Q", kind: "number" }),
      ]),
    ).toEqual({ title: "title", minutes: "trailing", count: "hidden" });
  });

  it("fills the derivation around explicit roles", () => {
    expect(
      rolesOf([
        column({ id: "title", header: "T", listRole: "meta" }),
        column({ id: "note", header: "N", listRole: "title" }),
        column({
          id: "amount",
          header: "A",
          kind: "money",
          listRole: "trailing",
        }),
        column({
          id: "count",
          header: "Q",
          kind: "number",
          listRole: "trailing",
        }),
        column({ id: "state", header: "S", kind: "status" }),
        column({ id: "code", header: "C", kind: "id", listRole: "labeled" }),
        column({ id: "place", header: "P" }),
        column({ id: "extra", header: "O" }),
        column({ id: "due", header: "D", kind: "date" }),
      ]),
    ).toEqual({
      title: "meta",
      note: "title",
      amount: "trailing",
      count: "trailing",
      // Two trailing already: the status column is left out.
      state: "hidden",
      code: "labeled",
      due: "meta",
      place: "meta",
      extra: "hidden",
    });
  });
});

describe("resolveColumns: warnings", () => {
  it("reports no title, too many trailing and too many labeled", () => {
    const { warnings } = resolveColumns([
      column({ id: "title", header: "T", listRole: "labeled" }),
      column({ id: "note", header: "N", listRole: "labeled" }),
      column({ id: "place", header: "P", listRole: "labeled" }),
      column({ id: "extra", header: "O", listRole: "labeled" }),
      column({ id: "a1", header: "1", listRole: "trailing" }),
      column({ id: "a2", header: "2", listRole: "trailing" }),
      column({ id: "a3", header: "3", listRole: "trailing" }),
    ]);
    expect(warnings).toEqual([
      { code: "no-title" },
      { code: "too-many-trailing", ids: ["a1", "a2", "a3"] },
      {
        code: "too-many-labeled",
        ids: ["title", "note", "place", "extra"],
      },
    ]);
  });

  it("reports ids used by more than one column, once each", () => {
    const { warnings } = resolveColumns([
      column({ id: "title", header: "T" }),
      column({ id: "note", header: "N" }),
      column({ id: "note", header: "N2" }),
      column({ id: "title", header: "T2" }),
      column({ id: "note", header: "N3" }),
    ]);
    expect(warnings).toEqual([
      { code: "duplicate-id", ids: ["note", "title"] },
    ]);
  });

  it("is quiet for a plain table", () => {
    expect(
      resolveColumns([
        column({ id: "title", header: "T" }),
        column({ id: "note", header: "N" }),
      ]).warnings,
    ).toEqual([]);
  });
});
