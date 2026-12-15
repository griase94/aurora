// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  formatValue,
  MissingCurrencyError,
  ValueFormatNotWiredError,
  type PlainDate,
} from "../value/index.js";
import { defineColumn } from "./define-column";
import { CellFormatNotWiredError, formatCell, isEmptyCell } from "./format";

type Line = {
  name: string | null;
  qty: number | null;
  price: number;
  day: PlainDate;
  minutes: number;
  at: string;
  start: string;
  done: boolean;
};

const column = defineColumn<Line>();
const line: Line = {
  name: "Sample",
  qty: 1234.5,
  price: 129900,
  day: "2000-01-31",
  minutes: 90,
  at: "2000-01-31T10:00:00Z",
  start: "09:30",
  done: false,
};
const en = { locale: "en" };

describe("formatCell", () => {
  it("prints text kinds as they are", () => {
    expect(formatCell(column({ id: "name", header: "N" }), line, en)).toEqual({
      empty: false,
      value: "Sample",
      text: "Sample",
    });
  });

  it("formats number, money and date through the value engine", () => {
    const qty = column({ id: "qty", header: "Q", kind: "number" });
    expect(formatCell(qty, line, { locale: "de" }).text).toBe("1.234,5");
    const price = column({ id: "price", header: "P", kind: "money" });
    expect(
      formatCell(price, line, { locale: "en", currency: "EUR" }).text,
    ).toBe(
      formatValue(129900, { kind: "money" }, { locale: "en", currency: "EUR" }),
    );
    const day = column({ id: "day", header: "D", kind: "date" });
    expect(formatCell(day, line, en).text).toBe(
      formatValue("2000-01-31", { kind: "date" }, en),
    );
  });

  it("takes an undefined locale as the runtime's default", () => {
    const qty = column({ id: "qty", header: "Q", kind: "number" });
    expect(formatCell(qty, line, { locale: undefined }).text).toBe(
      new Intl.NumberFormat().format(1234.5).replace("-", "−"),
    );
  });

  it("lets money without a currency throw", () => {
    const price = column({ id: "price", header: "P", kind: "money" });
    expect(() => formatCell(price, line, en)).toThrow(MissingCurrencyError);
  });

  it("marks null, undefined and the empty string as empty, never 0 or false", () => {
    const name = column({ id: "name", header: "N" });
    for (const value of [null, ""])
      expect(formatCell(name, { ...line, name: value }, en)).toEqual({
        empty: true,
        value,
        text: undefined,
      });
    const missing = column({ id: "gone", header: "G" });
    expect(formatCell(missing, line, en).empty).toBe(true);
    const qty = column({ id: "qty", header: "Q", kind: "number" });
    expect(formatCell(qty, { ...line, qty: 0 }, en)).toEqual({
      empty: false,
      value: 0,
      text: "0",
    });
  });

  it("marks NaN figures and an Invalid Date or unparsable datetime as empty, as sortRows ranks them", () => {
    const calls: unknown[] = [];
    const record = (v: unknown) => (calls.push(v), "x");
    const cols = [
      column({ id: "qty", header: "Q", kind: "number" }),
      column({ id: "price", header: "P", kind: "money" }),
      column({ id: "minutes", header: "M", kind: "duration", format: record }),
    ];
    const nan = {
      ...line,
      qty: Number.NaN,
      price: Number.NaN,
      minutes: Number.NaN,
    };
    for (const c of cols) expect(formatCell(c, nan, en).empty).toBe(true);
    const at = column({
      id: "at",
      header: "A",
      kind: "datetime",
      value: (l): Date | string => l.at,
      format: record,
    });
    expect(formatCell(at, { ...line, at: "not a time" }, en).empty).toBe(true);
    const invalid = column({
      id: "at",
      header: "A",
      kind: "datetime",
      value: () => new Date(Number.NaN),
      format: record,
    });
    expect(formatCell(invalid, line, en).empty).toBe(true);
    expect(calls).toEqual([]);
  });

  it("never calls format with an empty value", () => {
    const calls: unknown[] = [];
    const name = column({
      id: "name",
      header: "N",
      value: (l) => l.name,
      format: (v) => {
        calls.push(v);
        return v.toUpperCase();
      },
    });
    expect(formatCell(name, line, en).text).toBe("SAMPLE");
    expect(formatCell(name, { ...line, name: null }, en).empty).toBe(true);
    expect(calls).toEqual(["Sample"]);
  });

  it("leaves boolean text to the component", () => {
    const done = column({ id: "done", header: "D", kind: "boolean" });
    expect(formatCell(done, line, en)).toEqual({
      empty: false,
      value: false,
      text: undefined,
    });
  });

  it("throws for datetime and time without format", () => {
    const cols = [
      column({ id: "at", header: "A", kind: "datetime" }),
      column({ id: "start", header: "S", kind: "time" }),
    ];
    for (const c of cols) {
      const run = () => formatCell(c, line, en);
      expect(run).toThrow(CellFormatNotWiredError);
      expect(run).toThrow(ValueFormatNotWiredError);
      expect(run).toThrow(`"${c.id}"`);
    }
    const withFormat = column({
      id: "minutes",
      header: "M",
      kind: "duration",
      format: (m) => `${m}`,
    });
    expect(formatCell(withFormat, line, en).text).toBe("90");
  });
});

describe("formatCell: duration display", () => {
  const dur = (extra: object = {}) =>
    column({ id: "minutes", header: "M", kind: "duration", ...extra });
  const text = (c: ReturnType<typeof dur>, o: object = en) =>
    formatCell(c, line, { ...en, ...o }).text;

  it("writes whole minutes as clock by default", () => {
    expect(text(dur())).toBe("1:30");
  });

  it("takes the table's style, then the column's own over it", () => {
    expect(text(dur(), { durationStyle: "decimal" })).toBe("1.5 hr");
    expect(text(dur(), { durationStyle: "units" })).toBe("1 hr, 30 min");
    expect(
      text(dur({ durationStyle: "units" }), { durationStyle: "decimal" }),
    ).toBe("1 hr, 30 min");
    expect(
      text(dur({ durationStyle: "clock" }), { durationStyle: "units" }),
    ).toBe("1:30");
  });

  it("treats an infinite duration as an empty cell", () => {
    expect(isEmptyCell(Infinity, "duration")).toBe(true);
    expect(isEmptyCell(-Infinity, "duration")).toBe(true);
    expect(isEmptyCell(90, "duration")).toBe(false);
  });

  it("reads seconds with durationUnit second", () => {
    expect(text(dur({ durationUnit: "second" }))).toBe("0:01:30");
    expect(text(dur({ durationUnit: "second", durationStyle: "units" }))).toBe(
      "1 min, 30 sec",
    );
  });

  it("leaves a column's own format first", () => {
    expect(
      text(dur({ format: (m: number) => `${m}!`, durationStyle: "units" })),
    ).toBe("90!");
  });
});
