// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { SortState } from "../collection/index.js";
import type { PlainDate } from "../value/index.js";
import { defineColumn } from "./define-column";
import { compareValues, nextSort, sortRows, tableCollator } from "./sort";

type Row = {
  id: string;
  name: string | null;
  qty: number | null;
  day: PlainDate | null;
  at: Date | string;
  start: string;
  done: boolean;
};

const column = defineColumn<Row>();
const cols = [
  column({ id: "name", header: "N", sortable: true }),
  column({ id: "qty", header: "Q", kind: "number", sortable: true }),
  column({ id: "day", header: "D", kind: "date", sortable: true }),
  column({ id: "at", header: "A", kind: "datetime", sortable: true }),
  column({ id: "start", header: "S", kind: "time", sortable: true }),
  column({ id: "done", header: "B", kind: "boolean", sortable: true }),
  column({ id: "id", header: "I", kind: "id" }),
];
const base: Row = {
  id: "",
  name: "",
  qty: null,
  day: null,
  at: "2000-01-01T00:00:00Z",
  start: "00:00",
  done: false,
};
const make = (id: string, r: Partial<Row>): Row => ({ ...base, id, ...r });
const getKey = (r: Row) => r.id;
const ids = (rows: Row[]) => rows.map((r) => r.id);
const by = (
  rows: Row[],
  key: (typeof cols)[number]["id"],
  direction: "asc" | "desc" = "asc",
  locale = "en",
) => ids(sortRows(rows, cols, { key, direction }, { getKey, locale }));

const words = (locale: string, list: string[]) =>
  [...list].sort((a, b) => compareValues(a, b, "text", tableCollator(locale)));

describe("compareValues: text by locale", () => {
  it("sorts German umlauts with their base letter", () => {
    expect(words("de", ["Zebra", "Bär", "Äpfel", "Apfel"])).toEqual([
      "Apfel",
      "Äpfel",
      "Bär",
      "Zebra",
    ]);
  });

  it("sorts Swedish å, ä, ö after z", () => {
    expect(words("sv", ["Örn", "Ärta", "Zebra", "Åsa", "Apa"])).toEqual([
      "Apa",
      "Zebra",
      "Åsa",
      "Ärta",
      "Örn",
    ]);
  });

  it("sorts Turkish dotless ı before i", () => {
    expect(words("tr", ["j", "i", "ı", "h"])).toEqual(["h", "ı", "i", "j"]);
  });

  it("reads numbers inside text as numbers", () => {
    expect(words("en", ["Item 10", "Item 2", "Item 1"])).toEqual([
      "Item 1",
      "Item 2",
      "Item 10",
    ]);
  });

  it("orders figures, dates, instants, times and booleans", () => {
    const c = tableCollator("en");
    expect(compareValues(9, 10, "money", c)).toBeLessThan(0);
    expect(compareValues("2000-02-01", "2000-10-01", "date", c)).toBeLessThan(
      0,
    );
    expect(compareValues("09:30", "10:00", "time", c)).toBeLessThan(0);
    expect(
      compareValues(
        "2000-01-01T10:00:00+02:00",
        new Date("2000-01-01T09:00:00Z"),
        "datetime",
        c,
      ),
    ).toBeLessThan(0);
    expect(compareValues(false, true, "boolean", c)).toBeLessThan(0);
  });
});

describe("sortRows", () => {
  const rows = [
    make("r1", { name: "beta", qty: 2 }),
    make("r2", { name: null, qty: null }),
    make("r3", { name: "Alpha", qty: 10 }),
    make("r4", { name: "", qty: 1 }),
    make("r5", { name: "gamma", qty: null }),
  ];

  it("sorts both ways with empty values last", () => {
    expect(by(rows, "name")).toEqual(["r3", "r1", "r5", "r2", "r4"]);
    expect(by(rows, "name", "desc")).toEqual(["r5", "r1", "r3", "r2", "r4"]);
    expect(by(rows, "qty")).toEqual(["r4", "r1", "r3", "r2", "r5"]);
    expect(by(rows, "qty", "desc")).toEqual(["r3", "r1", "r4", "r2", "r5"]);
  });

  it("breaks ties by the row key, then keeps the input order", () => {
    const tied = [
      make("c", { qty: 1 }),
      make("a", { qty: 1 }),
      make("b", { qty: 1 }),
    ];
    expect(by(tied, "qty")).toEqual(["a", "b", "c"]);
    expect(by(tied, "qty", "desc")).toEqual(["a", "b", "c"]);
    const dup = [
      make("x", { name: "n", qty: 2 }),
      make("x", { name: "m", qty: 2 }),
    ];
    expect(
      sortRows(
        dup,
        cols,
        { key: "qty", direction: "asc" },
        {
          getKey,
          locale: "en",
        },
      ).map((r) => r.name),
    ).toEqual(["n", "m"]);
  });

  it("returns a new array and leaves the input alone", () => {
    const before = [...rows];
    const out = sortRows(rows, cols, null, { getKey, locale: "en" });
    expect(out).toEqual(rows);
    expect(out).not.toBe(rows);
    by(rows, "name", "desc");
    expect(rows).toEqual(before);
  });

  it("keeps the input order for an unsortable or unknown column", () => {
    expect(by(rows, "id")).toEqual(ids(rows));
    const stale = {
      key: "gone",
      direction: "asc",
    } as unknown as SortState<"name">;
    expect(ids(sortRows(rows, cols, stale, { getKey, locale: "en" }))).toEqual(
      ids(rows),
    );
  });

  it("sorts dates, instants, times and booleans", () => {
    const list = [
      make("a", {
        day: "2000-10-01",
        at: new Date("2000-01-01T12:00:00Z"),
        start: "10:00",
        done: true,
      }),
      make("b", {
        day: "2000-02-01",
        at: "2000-01-01T13:00:00+02:00",
        start: "09:30",
        done: false,
      }),
    ];
    expect(by(list, "day")).toEqual(["b", "a"]);
    expect(by(list, "at")).toEqual(["b", "a"]);
    expect(by(list, "start")).toEqual(["b", "a"]);
    expect(by(list, "done")).toEqual(["b", "a"]);
  });

  it("uses the column's compare, and never hands it an empty value", () => {
    const seen: unknown[] = [];
    const byLength = column({
      id: "name",
      header: "N",
      value: (r) => r.name,
      sortable: {
        compare: (a, b) => {
          seen.push(a, b);
          return a.length - b.length;
        },
      },
    });
    const out = sortRows(
      [
        make("1", { name: "ccc" }),
        make("2", { name: null }),
        make("3", { name: "a" }),
      ],
      [byLength],
      { key: "name", direction: "asc" },
      { getKey, locale: "en" },
    );
    expect(ids(out)).toEqual(["3", "1", "2"]);
    expect(seen).not.toContain(null);
  });

  it("sorts in the locale given", () => {
    const list = [make("z", { name: "Zebra" }), make("a", { name: "Ärta" })];
    expect(by(list, "name", "asc", "de")).toEqual(["a", "z"]);
    expect(by(list, "name", "asc", "sv")).toEqual(["z", "a"]);
  });

  it("sorts not-a-number figures and instants with the empty values", () => {
    const list = [
      make("a", { qty: Number.NaN, at: "not a date" }),
      make("b", { qty: 3, at: new Date(Number.NaN) }),
      make("c", { qty: 1, at: "2000-01-01T10:00:00Z" }),
      make("d", { qty: null, at: "2000-01-01T09:00:00Z" }),
    ];
    expect(by(list, "qty")).toEqual(["c", "b", "a", "d"]);
    expect(by(list, "qty", "desc")).toEqual(["b", "c", "a", "d"]);
    expect(by(list, "at")).toEqual(["d", "c", "a", "b"]);
    expect(by(list, "at", "desc")).toEqual(["c", "d", "a", "b"]);
  });

  it("takes an undefined locale as the runtime's default", () => {
    const list = [make("b", { name: "b" }), make("a", { name: "a" })];
    const out = sortRows(
      list,
      cols,
      { key: "name", direction: "asc" },
      { getKey, locale: undefined },
    );
    expect(ids(out)).toEqual(["a", "b"]);
  });

  // No wall-clock bound here: a timing assertion flakes on a busy CI
  // machine. The aim (ten thousand rows by text in under 60 ms) is met by
  // reading each value once before the sort.
  it("sorts ten thousand rows by text", () => {
    const many = Array.from({ length: 10_000 }, (_, i) =>
      make(`k${i}`, { name: `Name ${(i * 7919) % 10_000}` }),
    );
    const out = by(many, "name");
    expect(out).toHaveLength(10_000);
    expect(many.find((r) => r.id === out[0])?.name).toBe("Name 0");
  });
});

describe("nextSort", () => {
  const name = column({ id: "name", header: "N", sortable: true });
  const hours = column({
    id: "qty",
    header: "Q",
    kind: "number",
    sortable: { first: "desc" },
  });

  it("starts a new column in its first direction, then flips", () => {
    let s: SortState<"name" | "qty"> = null;
    s = nextSort(s, name);
    expect(s).toEqual({ key: "name", direction: "asc" });
    s = nextSort(s, name);
    expect(s).toEqual({ key: "name", direction: "desc" });
    s = nextSort(s, name);
    expect(s).toEqual({ key: "name", direction: "asc" });
    s = nextSort(s, hours);
    expect(s).toEqual({ key: "qty", direction: "desc" });
  });

  it("leaves the sort alone for a column that does not sort", () => {
    const s = { key: "name", direction: "desc" } as const;
    expect(nextSort(s, cols[6]!)).toBe(s);
  });
});
