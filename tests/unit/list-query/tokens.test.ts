// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  Q_MAX,
  parseMoneyRange,
  parseMoneyToken,
  readToken,
  tokenize,
  type Interpretation,
} from "@aurora/svelte/query";

const kinds = (raw: string, ctx = {}) =>
  readToken(raw, ctx).interpretations.map((r) => r.kind);
const reading = <K extends Interpretation["kind"]>(
  raw: string,
  kind: K,
  ctx = {},
) =>
  readToken(raw, ctx).interpretations.filter(
    (r): r is Extract<Interpretation, { kind: K }> => r.kind === kind,
  );

describe("parseMoneyToken (de-DE to integer cents)", () => {
  it.each([
    ["12,50", 1250],
    ["12.50", 1250],
    ["12,5", 1250],
    ["12", 1200],
    ["12,-", 1200],
    ["12,--", 1200],
    ["12€", 1200],
    ["€12,50", 1250],
    ["1.250", 125_000],
    ["1.250,00", 125_000],
    ["1.234.567,89", 123_456_789],
    ["0,99", 99],
    ["007", 700],
  ])("%s is %i cents", (input, cents) => {
    expect(parseMoneyToken(input)).toBe(cents);
  });

  it.each([
    "12,505",
    "1,250.00",
    "abc",
    "",
    "1.25.0",
    "12..5",
    "99999999999999",
  ])("%s is not an amount", (input) => {
    expect(parseMoneyToken(input)).toBeNull();
  });

  it("never goes through a float", () => {
    expect(parseMoneyToken("0,29")).toBe(29);
    expect(parseMoneyToken("1,15")).toBe(115);
  });
});

describe("parseMoneyRange", () => {
  it.each([
    [">50", { min: 5000 }],
    [">=50", { min: 5000 }],
    ["≥12,50", { min: 1250 }],
    ["<50", { max: 5000 }],
    ["≤50", { max: 5000 }],
    ["50-100", { min: 5000, max: 10000 }],
    ["50–100", { min: 5000, max: 10000 }],
    ["12,50-20", { min: 1250, max: 2000 }],
  ])("%s", (input, range) => {
    expect(parseMoneyRange(input)).toEqual(range);
  });

  it("rejects an inverted pair, so 2026-14 stays an ID", () => {
    expect(parseMoneyRange("2026-14")).toBeNull();
  });
});

describe("readToken", () => {
  it("reads 14 as text, amount and sequence number", () => {
    expect(kinds("14")).toEqual(["text", "money", "id"]);
  });

  it("reads a money range as no reading at all, never as text", () => {
    const t = readToken(">50");
    expect(t.interpretations).toEqual([]);
    expect(t.range).toEqual({ min: 5000 });
  });

  it.each([
    ["AUS-14", { prefix: "AUS", seq: 14 }],
    ["aus14", { prefix: "AUS", seq: 14 }],
    ["AUS-2026-014", { prefix: "AUS", year: 2026, seq: 14 }],
    ["RE-7", { prefix: "RE", seq: 7 }],
    ["2026-14", { year: 2026, seq: 14 }],
    ["014", { seq: 14 }],
  ])("reads %s as an ID", (raw, id) => {
    expect(reading(raw, "id")).toContainEqual({ kind: "id", ...id });
  });

  it("reads a four-digit year as a year and a prefixed year as an ID year", () => {
    expect(reading("2026", "year")).toEqual([{ kind: "year", year: 2026 }]);
    expect(reading("AUS-2026", "id")).toContainEqual({
      kind: "id",
      prefix: "AUS",
      year: 2026,
    });
    expect(reading("1014", "year")).toEqual([]);
  });

  describe("dates", () => {
    it("reads day and month without a scope as any year", () => {
      expect(reading("31.10.", "day-month")).toEqual([
        { kind: "day-month", month: 10, day: 31 },
      ]);
    });

    it("puts day and month into the scope year, never the clock's", () => {
      expect(reading("31.10.", "date", { scopeYear: 2025 })).toEqual([
        { kind: "date", von: "2025-10-31", bis: "2025-10-31" },
      ]);
    });

    it("drops a day the scope year does not have", () => {
      expect(reading("29.02.", "date", { scopeYear: 2026 })).toEqual([]);
      expect(reading("29.02.", "day-month")).toHaveLength(1);
    });

    it.each([
      ["31.10.2026", "2026-10-31", "2026-10-31"],
      ["31.10.26", "2026-10-31", "2026-10-31"],
      ["2026-10-31", "2026-10-31", "2026-10-31"],
      ["10/2026", "2026-10-01", "2026-10-31"],
      ["2.2024", "2024-02-01", "2024-02-29"],
    ])("reads %s as %s to %s", (raw, von, bis) => {
      expect(reading(raw, "date")).toEqual([{ kind: "date", von, bis }]);
    });

    it("reads month names and abbreviations, folded", () => {
      expect(reading("Oktober", "month")).toEqual([
        { kind: "month", month: 10 },
      ]);
      expect(reading("okt.", "month")).toEqual([{ kind: "month", month: 10 }]);
      expect(reading("März", "month")).toEqual([{ kind: "month", month: 3 }]);
      expect(reading("Maerz", "month")).toEqual([{ kind: "month", month: 3 }]);
      expect(reading("Mai", "date", { scopeYear: 2026 })).toEqual([
        { kind: "date", von: "2026-05-01", bis: "2026-05-31" },
      ]);
    });

    it("reads 12.10 as both an amount and a date", () => {
      expect(kinds("12.10")).toEqual(["text", "money", "day-month"]);
    });

    it("rejects impossible dates", () => {
      expect(reading("32.10.", "day-month")).toEqual([]);
      expect(reading("31.11.2026", "date")).toEqual([]);
      expect(reading("13/2026", "date")).toEqual([]);
    });
  });

  it("trims quotes and sentence punctuation around a word", () => {
    expect(reading("„Kaffee“,", "text")).toEqual([
      { kind: "text", folded: "kaffee" },
    ]);
  });
});

describe("tokenize", () => {
  it("splits on whitespace and collapses repeats", () => {
    expect(tokenize("anna  müller anna").map((t) => t.raw)).toEqual([
      "anna",
      "müller",
    ]);
  });

  it("joins the spaces people put inside one value", () => {
    expect(tokenize("> 50").map((t) => t.raw)).toEqual([">50"]);
    expect(tokenize("50 - 100").map((t) => t.raw)).toEqual(["50–100"]);
    expect(tokenize("12 €").map((t) => t.raw)).toEqual(["12"]);
  });

  it("drops a token without a letter or digit, so a stray dash never narrows the list", () => {
    expect(tokenize("anna - ").map((t) => t.raw)).toEqual(["anna"]);
    expect(tokenize("„“ % _")).toEqual([]);
    expect(tokenize("100% m_ller").map((t) => t.raw)).toEqual([
      "100%",
      "m_ller",
    ]);
  });

  it(`reads at most ${Q_MAX} characters`, () => {
    const tokens = tokenize(`${"a".repeat(Q_MAX)} beyond`);
    expect(tokens.map((t) => t.raw)).toEqual(["a".repeat(Q_MAX)]);
  });
});
