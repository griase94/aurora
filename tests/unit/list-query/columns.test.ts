// @vitest-environment node
/** packRows / unpackRows: a client index's rows as one column string. */
import { describe, expect, it } from "vitest";
import { packRows, unpackRows, type RowColumns } from "@aurora/svelte/query";

interface Row {
  id: string;
  name: string | null;
  tags: string[];
  flag?: boolean;
}

const COLUMNS: RowColumns<Row> = {
  keys: ["id", "name", "tags", "flag"],
  optional: ["flag"],
};

describe("packRows", () => {
  it("round-trips rows, keeping null as null and absent as absent", () => {
    const rows: Row[] = [
      { id: "a", name: "Anna", tags: ["x"], flag: true },
      { id: "b", name: null, tags: [] },
      { id: "c", name: "Cem", tags: ["y", "z"], flag: false },
    ];
    const back = unpackRows(COLUMNS, packRows(COLUMNS, rows));
    expect(back).toEqual(rows);
    expect("flag" in back[1]!).toBe(false);
    expect(back[1]!.name).toBeNull();
  });

  it("packs an empty list", () => {
    expect(unpackRows(COLUMNS, packRows(COLUMNS, []))).toEqual([]);
  });

  it("refuses a string packed with other columns", () => {
    const other: RowColumns<Row> = { keys: ["id", "name"] };
    expect(() =>
      unpackRows(COLUMNS, packRows(other, [{ id: "a", name: "x", tags: [] }])),
    ).toThrow(/expected id,name,tags,flag/);
  });
});
