// @vitest-environment node
import { describe, expect, it } from "vitest";
import { defineColumn } from "./define-column";
import { tableMatrix, toCsv } from "./matrix";

type Row = {
  name: string;
  qty: number;
  at: Date;
  secret: string;
  note: string | null;
};

const column = defineColumn<Row>();
const columns = [
  column({ id: "name", header: "Name" }),
  column({ id: "qty", header: "Qty", kind: "number" }),
  column({ id: "at", header: "At", kind: "datetime" }),
  column({ id: "secret", header: "S", printable: false }),
  column({
    id: "note",
    header: "Note",
    exportValue: (r) => (r.note ?? "").toUpperCase(),
  }),
];
const rows: Row[] = [
  {
    name: "One",
    qty: 1.5,
    at: new Date("2000-01-01T00:00:00Z"),
    secret: "x",
    note: "ok",
  },
  {
    name: "Two",
    qty: Number.NaN,
    at: new Date(Number.NaN),
    secret: "y",
    note: null,
  },
];

describe("tableMatrix", () => {
  it("writes headers, then raw or export values, without unprintable columns", () => {
    expect(tableMatrix(columns, rows)).toEqual([
      ["Name", "Qty", "At", "Note"],
      ["One", 1.5, "2000-01-01T00:00:00.000Z", "OK"],
      ["Two", null, null, ""],
    ]);
  });
});

describe("toCsv", () => {
  it("quotes per RFC 4180 and ends records with CRLF", () => {
    expect(
      toCsv([
        ["a", 'say "hi"', "x,y", "line\nbreak"],
        [1, true, null, -2],
      ]),
    ).toBe('a,"say ""hi""","x,y","line\nbreak"\r\n1,true,,-2\r\n');
  });

  it("takes another separator", () => {
    expect(toCsv([["a;b", "c,d"]], { separator: ";" })).toBe('"a;b";c,d\r\n');
    expect(toCsv([["a", "b\tc"]], { separator: "\t" })).toBe('a\t"b\tc"\r\n');
  });

  it("guards text that a spreadsheet would run as a formula", () => {
    expect(toCsv([["=SUM(A1)", "+1", "-1", "@x", "a=b"]])).toBe(
      "'=SUM(A1),'+1,'-1,'@x,a=b\r\n",
    );
    expect(toCsv([["\tx", "\r=1"]])).toBe(`'\tx,"'\r=1"\r\n`);
  });

  it("writes no byte order mark", () => {
    expect(toCsv([["a"]]).charCodeAt(0)).toBe(97);
  });
});
