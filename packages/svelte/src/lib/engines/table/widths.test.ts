// @vitest-environment node
import { describe, expect, it } from "vitest";
import { resolveColumns } from "./columns";
import { defineColumn } from "./define-column";
import {
  columnBounds,
  growSizer,
  shareSpace,
  sizerValues,
  textLength,
  type SpaceColumn,
} from "./widths";

type Item = { name: string; code: string; qty: number | null; note: string };

const column = defineColumn<Item>();
const items: Item[] = [
  { name: "Alpha", code: "A-1", qty: 5, note: "short" },
  { name: "Beta", code: "B-22", qty: 1234.5, note: "a longer note" },
  { name: "Gamma", code: "", qty: null, note: "x" },
];
const en = { locale: "en" };

describe("textLength", () => {
  it("counts user-perceived characters", () => {
    expect(textLength("abc")).toBe(3);
    expect(textLength("é")).toBe(1);
    expect(textLength("👍🏽")).toBe(1);
    expect(textLength("")).toBe(0);
  });
});

describe("columnBounds", () => {
  it("fills 64 and 512 for text kinds and the row header, none for figures", () => {
    const { columns } = resolveColumns([
      column({ id: "qty", header: "Q", kind: "number", rowHeader: true }),
      column({ id: "name", header: "N" }),
      column({ id: "code", header: "C", kind: "id" }),
      column({ id: "note", header: "T", minWidth: 80, maxWidth: 300 }),
    ]);
    const [qty, name, code, note] = columns.map(columnBounds);
    expect(qty).toEqual({ minWidth: 64, maxWidth: 512 });
    expect(name).toEqual({ minWidth: 64, maxWidth: 512 });
    expect(code).toEqual({ minWidth: 64, maxWidth: 512 });
    expect(note).toEqual({ minWidth: 80, maxWidth: 300 });
    const fig = resolveColumns([
      column({ id: "name", header: "N" }),
      column({ id: "qty", header: "Q", kind: "number" }),
    ]).columns[1]!;
    expect(columnBounds(fig).maxWidth).toBeUndefined();
  });
});

describe("sizerValues", () => {
  const { columns } = resolveColumns([
    column({ id: "name", header: "N" }),
    column({ id: "code", header: "C", kind: "id" }),
    column({ id: "qty", header: "Q", kind: "number" }),
    column({ id: "note", header: "T" }),
  ]);

  it("takes the widest formatted text of every no-wrap column", () => {
    expect(sizerValues(columns, items, en)).toEqual({
      code: "B-22",
      qty: "1,234.5",
    });
  });

  it("ignores empty cells and NaN", () => {
    const rows: Item[] = [{ name: "n", code: "", qty: Number.NaN, note: "" }];
    expect(sizerValues(columns, rows, en)).toEqual({});
  });

  it("weighs the width hint: a value formatted, a string as it is", () => {
    const { columns: hinted } = resolveColumns([
      column({ id: "name", header: "N" }),
      column({ id: "qty", header: "Q", kind: "number", widthHint: 9999999 }),
      column({ id: "code", header: "C", kind: "id", widthHint: "XX-0000" }),
    ]);
    expect(sizerValues(hinted, items, en)).toEqual({
      qty: "9,999,999",
      code: "XX-0000",
    });
    const { columns: text } = resolveColumns([
      column({ id: "name", header: "N" }),
      column({ id: "qty", header: "Q", kind: "number", widthHint: "~ 99.9k" }),
    ]);
    expect(sizerValues(text, items, en)).toEqual({ qty: "~ 99.9k" });
  });

  it("formats a value hint without a row", () => {
    const { columns: hinted } = resolveColumns([
      column({ id: "name", header: "N" }),
      column({
        id: "qty",
        header: "Q",
        kind: "number",
        widthHint: 1,
        format: (v, row) => (row ? `${row.code}:${v}` : `hint:${v}`),
      }),
    ]);
    expect(sizerValues(hinted, items.slice(0, 1), en)).toEqual({
      qty: "hint:1",
    });
  });

  it("types the hint by the column's value", () => {
    column({
      id: "qty",
      header: "Q",
      kind: "number",
      // @ts-expect-error a number column's hint cannot be a boolean
      widthHint: true,
    });
    expect(true).toBe(true);
  });
});

describe("growSizer", () => {
  it("grows only the columns whose widest text got longer", () => {
    const held = { qty: "1,234.5", code: "B-22" };
    expect(growSizer(held, { qty: "12,345.5", code: "C-1" })).toEqual({
      texts: { qty: "12,345.5", code: "B-22" },
      grown: ["qty"],
    });
  });

  it("adds new columns and keeps held ones missing from next", () => {
    expect(growSizer<"a" | "b">({ a: "xx" }, { b: "y" })).toEqual({
      texts: { a: "xx", b: "y" },
      grown: ["b"],
    });
  });

  it("never shrinks on an equal or shorter text", () => {
    expect(growSizer({ a: "99" }, { a: "11" }).grown).toEqual([]);
  });
});

const col = (id: string, over: Partial<SpaceColumn> = {}): SpaceColumn => ({
  id,
  width: 100,
  sizing: "auto",
  minWidth: 64,
  maxWidth: undefined,
  noWrap: false,
  content: 100,
  ...over,
});
const total = (r: Record<string, number>) =>
  Object.values(r).reduce((a, b) => a + b, 0);

describe("shareSpace", () => {
  it("gives fr columns the spare room by share; px columns keep theirs", () => {
    expect(
      shareSpace({
        columns: [
          col("a", { sizing: "px", width: 120 }),
          col("b", { sizing: "fr", fr: 1 }),
          col("c", { sizing: "fr", fr: 3 }),
          col("d", { width: 80 }),
        ],
        container: 600,
      }),
    ).toEqual({ a: 120, b: 64 + 68, c: 64 + 204, d: 80 });
  });

  it("grows auto columns in proportion to their width, within bounds", () => {
    const out = shareSpace({
      columns: [
        col("text", { width: 200, maxWidth: 512 }),
        col("fig", { width: 100, noWrap: true, content: 100 }),
      ],
      container: 600,
    });
    // fig stops at 1.5x its content; text takes the rest.
    expect(out).toEqual({ text: 450, fig: 150 });
  });

  it("shares what is left evenly once every column reached its bound", () => {
    const out = shareSpace({
      columns: [
        col("a", { width: 100, maxWidth: 120 }),
        col("b", { width: 100, noWrap: true, content: 80 }),
      ],
      container: 400,
    });
    // a capped at 120, b at 120 (1.5 x 80): 160 left, 80 each.
    expect(out).toEqual({ a: 200, b: 200 });
  });

  it("returns the starts when the minimums exceed the container", () => {
    expect(
      shareSpace({
        columns: [col("a", { width: 10 }), col("b", { width: 300 })],
        container: 200,
      }),
    ).toEqual({ a: 64, b: 300 });
  });

  it("never overshoots a fractional container", () => {
    const out = shareSpace({ columns: [col("a"), col("b")], container: 800.5 });
    expect(total(out)).toBe(800);
    const fr = shareSpace({
      columns: [
        col("a", { sizing: "fr", fr: 1 }),
        col("b", { sizing: "fr", fr: 1 }),
      ],
      container: 800.5,
    });
    expect(total(fr)).toBe(800);
  });

  it("keeps px widths and leaves the spare room empty when every column is px", () => {
    expect(
      shareSpace({
        columns: [
          col("a", { sizing: "px", width: 100 }),
          col("b", { sizing: "px", width: 150 }),
        ],
        container: 600,
      }),
    ).toEqual({ a: 100, b: 150 });
  });

  it("takes a width that is not finite as the minWidth", () => {
    expect(
      shareSpace({
        columns: [
          col("a", { width: Number.NaN, minWidth: 70 }),
          col("b", { sizing: "px", width: Infinity, minWidth: 80 }),
          col("c", { width: 100, noWrap: true, content: Number.NaN }),
        ],
        container: 100,
      }),
    ).toEqual({ a: 70, b: 80, c: 100 });
  });

  it("rounds to whole pixels that sum exactly to the container", () => {
    const out = shareSpace({
      columns: [col("a"), col("b"), col("c")],
      container: 1000,
    });
    expect(total(out)).toBe(1000);
    expect(out).toEqual({ a: 334, b: 333, c: 333 });
    const fr = shareSpace({
      columns: [
        col("a", { sizing: "fr", fr: 1, minWidth: 0 }),
        col("b", { sizing: "fr", fr: 1, minWidth: 0 }),
        col("c", { sizing: "fr", fr: 1, minWidth: 0 }),
      ],
      container: 101.4,
    });
    expect(total(fr)).toBe(101);
  });
});
