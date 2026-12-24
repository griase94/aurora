// @vitest-environment node
import { describe, expect, it } from "vitest";
import { evaluateMoney, moneyConfig } from "./money-expr.js";
import {
  MONEY_MAX_TERMS,
  normalizeMoneyPaste,
  parseMoneyText,
  pasteInto,
  readPastedAmount,
} from "./money-paste.js";

const de = moneyConfig();
const deNeg = moneyConfig({ allowNegative: true });
const en = moneyConfig({ locale: "en-US" });

const paste = (text: string, cfg = de) => pasteInto("", 0, 0, text, cfg);

describe("one pasted amount", () => {
  it.each([
    ["EUR 1.234,56", "1.234,56"],
    ["1.234,56 €", "1.234,56"],
    ["1.234,56€", "1.234,56"],
    ["€ 1,234.56", "1.234,56"],
    ["1 234,56", "1.234,56"],
    ["1\u00A0234,56", "1.234,56"], // NBSP
    ["1\u202F234,56", "1.234,56"], // NARROW NBSP
    ["1\u2009234,56", "1.234,56"], // THIN SPACE
    ["1'234.56", "1.234,56"],
    ["1’234.56", "1.234,56"],
    ["12,50 Euro", "12,50"],
    ["12.5", "12,50"],
    ["+12,50", "12,50"],
    ["1.234", "1.234,00"],
    ["1,234,567", "1.234.567,00"],
    ["1,234,567.8", "1.234.567,80"],
    ["\uFF11\uFF12,\uFF15\uFF10", "12,50"], // full-width, from a PDF
    ["1\u200B2,5\u20600", "12,50"], // zero-width chars and a word joiner
  ])("%j → %s", (text, raw) => {
    const r = paste(text);
    expect(r.raw).toBe(raw);
    expect(r.notes).toEqual([]);
    expect(r.refused).toBeNull();
  });

  it("a minus from a bank statement is dropped and said, or kept where negatives go", () => {
    for (const t of [
      "-12,50",
      "−12,50",
      "–12,50",
      "12,50-",
      "(12,50)",
      "-12,50 EUR",
    ]) {
      expect(paste(t), t).toMatchObject({
        raw: "12,50",
        notes: [{ key: "moneySignDropped" }],
      });
      expect(paste(t, deNeg), t).toMatchObject({ raw: "-12,50", notes: [] });
    }
  });

  it("more decimals than cents are kept, and settle rounds them out loud", () => {
    expect(paste("12,3456").raw).toBe("12,3456");
    expect(parseMoneyText("12,3456", de)).toMatchObject({
      raw: "12,35",
      rounded: true,
    });
  });

  it("1,234 stays as it is and the field asks; it is never 123 cents", () => {
    const r = paste("1,234");
    expect(r.raw).toBe("1,234");
    const ev = evaluateMoney(r.raw, de);
    expect(ev.verdict).toBe("partial");
    expect(ev.minor).toBeNull();
    expect(ev.ambiguous?.thousands.raw).toBe("1.234,00");
    expect(ev.ambiguous?.decimal.raw).toBe("1,23");
    expect(parseMoneyText("1,234", de).minor).toBeNull();
    // The English mirror.
    expect(evaluateMoney(paste("1.234", en).raw, en).ambiguous).not.toBeNull();
    expect(paste("€ 12,345").raw).toBe("12,345");
  });

  it("the field's currency only: another code is not stripped as if it were ours", () => {
    expect(readPastedAmount("USD 12.50", de)).toBeNull();
    expect(
      readPastedAmount(
        "$12.50",
        moneyConfig({ currency: "USD", locale: "en-US" }),
      )?.raw,
    ).toBe("12.50");
  });
});

describe("text with an amount in it", () => {
  it("takes the amount and says what it left out", () => {
    expect(paste("Summe: 24,60 EUR")).toMatchObject({
      raw: "24,60",
      notes: [{ key: "moneyPasteLeftOut", text: "Summe" }],
    });
    expect(paste("ca. 12,50 €")).toMatchObject({
      raw: "12,50",
      notes: [{ key: "moneyPasteLeftOut", text: "ca." }],
    });
  });

  it.each([
    ["Rechnung 4711 über 24,60 €", "24,60"],
    ["01.09.2026 Bäcker 12,50", "12,50"],
    ["IBAN DE89 3704 0044 0532 0130 00 Betrag 12,00", "12,00"],
    ["Tel. 089 123456 – 25 €", "25,00"],
  ])("another number beside the one amount: %j asks with %s, never glues", (text, raw) => {
    const r = paste(text);
    expect(r.raw).toBe("");
    expect(r.refused).toBeNull();
    expect(r.notes).toMatchObject([{ key: "moneyPastePick", choices: [{ raw }] }]);
  });

  it("several amounts in a line of text: asks, the total first, never picks", () => {
    const pick = (text: string) => {
      const r = pasteInto("", 0, 0, text, de);
      expect(r.raw).toBe("");
      const n = r.notes.find((x) => x.key === "moneyPastePick");
      return n && n.key === "moneyPastePick" ? n.choices.map((c) => c.raw) : null;
    };
    expect(pick("Summe: 48,90 EUR (davon MwSt 7,81 EUR)")).toEqual([
      "48,90",
      "7,81",
    ]);
    expect(pick("3 Brezen à 1,50 € = 4,50 €")).toEqual(["4,50", "1,50"]);
    expect(pick("Netto 41,09 Brutto 48,90")).toEqual(["48,90", "41,09"]);
  });

  it.each([
    ["12,50 €, 3,20 €, 8,90 €", "12,50+3,20+8,90"],
    ["12,50 3,20 8,90", "12,50+3,20+8,90"],
    ["12,50; 3,20", "12,50+3,20"],
    ["1 234,56", "1.234,56"],
  ])("a one-line list %j → %s", (text, raw) => {
    expect(paste(text).raw).toBe(raw);
  });

  it("a pasted third decimal keeps the grouping, so the field shows what was pasted", () => {
    expect(paste("1.234.567,891").raw).toBe("1.234.567,891");
  });

  it("quotes at most a short excerpt", () => {
    const r = paste(
      "Überweisung an den Förderverein der Grundschule am Wald 12,50",
    );
    const note = r.notes[0];
    expect(note?.key).toBe("moneyPasteLeftOut");
    expect(note && "text" in note && note.text.length).toBeLessThanOrEqual(20);
    expect(note && "text" in note && note.text.endsWith("…")).toBe(true);
  });

  it("nothing usable is refused (no amount in it) and the value unchanged", () => {
    expect(pasteInto("12", 2, 2, "hallo", de)).toMatchObject({
      raw: "12",
      caret: 2,
      refused: { key: "moneyNoAmount", glyph: "h" },
    });
  });

  it.each([
    ["DE89 3704 0044 0532 0130 00"],
    ["Tel. 089 123456"],
    ["Rechnung 4711"],
  ])("digits without money context are unreadable, quoted: %j", (text) => {
    expect(paste(text).refused).toMatchObject({
      key: "moneyUnreadablePaste",
      quote: expect.stringMatching(/\S/),
    });
  });

  it.each([
    ["12 50", "12,50"],
    ["3 20 €", "3,20"],
    ["123 05", "123,05"],
  ])("a pasted gap before two digits asks with the cents reading: %j -> %s", (text, raw) => {
    const r = pasteInto("", 0, 0, text, de);
    expect(r.raw).toBe("");
    expect(r.refused).toBeNull();
    const n = r.notes.find((x) => x.key === "moneyPastePick");
    expect(n).toMatchObject({ choices: [{ raw }] });
    expect(n && "letter" in n ? n.letter : undefined).toBeUndefined();
  });

  it("a thousands gap still reads as thousands: 12 500", () => {
    expect(pasteInto("", 0, 0, "12 500", de).raw).toBe("12.500,00");
  });

  it("text without digits has no amount", () => {
    expect(paste("Danke!").refused?.key).toBe("moneyNoAmount");
  });

  it.each([
    ["1O,50", "10,50", "O"],
    ["1O0", "100,00", "O"],
    ["l2,50 €", "12,50", "l"],
  ])("a look-alike letter in a number is never guessed: %j asks with %s", (text, raw, letter) => {
    const r = pasteInto("", 0, 0, text, de);
    expect(r.raw).toBe("");
    const n = r.notes.find((x) => x.key === "moneyPastePick");
    expect(n).toMatchObject({ letter, choices: [{ raw }] });
  });

  it("bidi controls are removed and said (foundation rule)", () => {
    expect(paste("\u202E12,50")).toMatchObject({
      raw: "12,50",
      notes: [{ key: "bidiRemoved" }],
    });
    // LRM marks around an amount copied from a bank site count too.
    expect(paste("\u200E12,50\u00A0€\u200E")).toMatchObject({
      raw: "12,50",
      notes: [{ key: "bidiRemoved" }],
    });
  });
});

describe("columns and rows", () => {
  it("a newline column is summed", () => {
    const r = paste("12,50\n3,20\n8,90");
    expect(r).toMatchObject({
      raw: "12,50+3,20+8,90",
      notes: [{ key: "moneyColumnSummed", n: 3 }],
    });
    expect(evaluateMoney(r.raw, de).minor).toBe(2460);
  });

  it("a tab row is summed, CRLF works, blank lines are ignored", () => {
    expect(paste("12,50\t3,20\t8,90").raw).toBe("12,50+3,20+8,90");
    expect(paste("12,50\r\n\r\n3,20\r\n").raw).toBe("12,50+3,20");
    expect(paste("12,50 €\n3,20 €").notes).toEqual([
      { key: "moneyColumnSummed", n: 2 },
    ]);
  });

  it("a pasted slash list is summed, never divided", () => {
    const spaced = paste("12,50 / 3,20 / 8,90 EUR");
    expect(spaced).toMatchObject({
      raw: "12,50+3,20+8,90",
      notes: [{ key: "moneyColumnSummed", n: 3 }],
    });
    expect(evaluateMoney(spaced.raw, de).minor).toBe(2460);
    expect(paste("12,50 / 3,20").raw).toBe("12,50+3,20");
    // Unspaced, but every side carries its cents: still a list.
    expect(paste("12,50/3,20").raw).toBe("12,50+3,20");
    // A bare pasted fraction stays an expression; only cents or a currency make a list.
    expect(paste("10/3").raw).toBe("10/3");
  });

  it("a header line without digits is skipped", () => {
    expect(paste("Betrag\n12,50\n3,20")).toMatchObject({
      raw: "12,50+3,20",
      notes: [{ key: "moneyColumnSummed", n: 2 }],
    });
  });

  it("a column with one bad line: the first line only, and the line says so", () => {
    expect(paste("12,50\nKaffee\n8,90")).toMatchObject({
      raw: "12,50",
      notes: [{ key: "moneyFirstLineOnly" }],
    });
  });

  it("rows of a banking CSV: the one column that holds an amount in every row", () => {
    const csv =
      "01.09.2026\tBäcker Huber\t-12,50\n02.09.2026\tMetzgerei\t-3,20\n03.09.2026\tGetränke\t-8,90";
    expect(paste(csv)).toMatchObject({
      raw: "12,50+3,20+8,90",
      notes: [{ key: "moneySignDropped" }, { key: "moneyColumnSummed", n: 3 }],
    });
  });

  it("whole numbers beside the amounts are no second column", () => {
    expect(paste("4711\t250,00\n4712\t13,00")).toMatchObject({
      raw: "250,00+13,00",
      notes: [{ key: "moneyColumnSummed", n: 2 }],
    });
  });

  it.each([
    ["Rechnung\n4711\n250,00 €", ["250,00", "4.961,00"]],
    ["3,50\n1", ["3,50", "4,50"]],
    ["12,50\n100\n8,90", ["121,40", "12,50", "8,90"]],
    ["4711\toffen\n4712\toffen", ["9.423,00"]],
  ])("a column that may be no sum is asked about, the sum among the answers: %j", (text, choices) => {
    const r = paste(text);
    expect(r.raw).toBe("");
    expect(r.notes).toMatchObject([
      { key: "moneyPastePick", choices: choices.map((raw) => ({ raw })) },
    ]);
  });

  it("two amount columns (Betrag and Saldo) are not guessed between", () => {
    const csv = "01.09.\t-12,50\t1.000,00\n02.09.\t-3,20\t996,80";
    expect(paste(csv).notes).toContainEqual({ key: "moneyFirstLineOnly" });
  });

  it("mixed signs keep their meaning; the sum starts with a positive amount", () => {
    expect(paste("-12,50\n100,00")).toMatchObject({ raw: "100,00-12,50" });
    expect(evaluateMoney(paste("-12,50\n100,00").raw, de).minor).toBe(8750);
    expect(paste("-12,50\n100,00", deNeg).raw).toBe("-12,50+100,00");
  });

  it("an ambiguous cell stays in the sum and the field asks about it", () => {
    const r = paste("1,234\n5");
    expect(r.raw).toBe("1,234+5,00");
    expect(evaluateMoney(r.raw, de).ambiguous).toMatchObject({
      start: 0,
      end: 5,
    });
  });

  it("no sums where the field does not calculate", () => {
    expect(
      paste("12,50\n3,20", moneyConfig({ calculate: false })),
    ).toMatchObject({
      raw: "12,50",
      notes: [{ key: "moneyFirstLineOnly" }],
    });
  });

  it(`more than ${MONEY_MAX_TERMS} amounts is not a pile of receipts`, () => {
    const many = Array.from({ length: MONEY_MAX_TERMS + 1 }, () => "1,00").join(
      "\n",
    );
    expect(paste(many).notes).toContainEqual({ key: "moneyFirstLineOnly" });
  });
});

describe("pasteInto: landing in what is already there", () => {
  it("a complete amount next to a number is added, not glued on", () => {
    expect(pasteInto("12", 2, 2, "3,50", de)).toMatchObject({
      raw: "12+3,50",
      caret: 7,
    });
    expect(pasteInto("12", 0, 0, "3,50", de)).toMatchObject({
      raw: "3,50+12",
      caret: 5,
    });
    expect(pasteInto("12+", 3, 3, "3,50 €", de)).toMatchObject({
      raw: "12+3,50",
      caret: 7,
    });
    expect(pasteInto("12", 2, 2, "3,50\n1,20", de).raw).toBe("12+3,50+1,20");
  });

  it("digits finish what is typed, under the typing rule for decimals", () => {
    expect(pasteInto("12,", 3, 3, "50", de)).toMatchObject({
      raw: "12,50",
      caret: 5,
      refused: null,
    });
    expect(pasteInto("12,34", 5, 5, "5", de).refused?.key).toBe(
      "moneyThirdDecimal",
    );
    expect(pasteInto("12,34", 5, 5, "5", de).raw).toBe("12,34");
  });

  it("an amount into the middle of a grouped one keeps its digits", () => {
    expect(pasteInto("1.234,50", 4, 4, "12,50", de)).toMatchObject({
      raw: "123+12,50+4,50",
      caret: 10,
    });
    expect(pasteInto("1.234,50", 4, 4, "9", de)).toMatchObject({
      raw: "12.394,50",
      caret: 5,
    });
    expect(pasteInto("1.234", 2, 5, "5", de)).toMatchObject({ raw: "15", caret: 2 });
  });

  it("without sums an amount beside a number is refused, not glued on", () => {
    const plain = moneyConfig({ calculate: false });
    for (const [raw, at] of [["12", 2], ["12", 0], ["1.234,50", 4]] as const)
      expect(pasteInto(raw, at, at, "250,00", plain), raw).toMatchObject({
        raw,
        refused: { key: "moneyWouldFuse" },
      });
    expect(pasteInto("12", 0, 2, "250,00", plain).raw).toBe("250,00");
    const signed = moneyConfig({ calculate: false, allowNegative: true });
    expect(pasteInto("12", 2, 2, "-250,00", signed)).toMatchObject({
      raw: "12",
      refused: { key: "moneyWouldFuse" },
    });
  });

  it("replaces a selection", () => {
    expect(pasteInto("12,50", 0, 5, "€ 7,20", de)).toMatchObject({
      raw: "7,20",
      caret: 4,
    });
  });

  it("a pasted expression is accepted as typed text", () => {
    expect(paste("12,50 + 3,20 + 8,90").raw).toBe("12,50+3,20+8,90");
    expect(paste("3 x 4,50 €").raw).toBe("3x4,50");
    expect(paste("-5 + 10")).toMatchObject({
      raw: "5+10",
      notes: [{ key: "moneySignDropped" }],
    });
  });

  it("the calculator tidy-up runs over the result and reports what it dropped", () => {
    expect(pasteInto("", 0, 0, "+3", de).raw).toBe("3,00");
    expect(pasteInto("12+", 3, 3, "+3", de)).toMatchObject({ raw: "12+3,00" });
    expect(pasteInto("", 0, 0, "×5+1", de)).toMatchObject({
      raw: "5+1",
      notes: [{ key: "moneyStartOp" }],
    });
  });

  it("an ISO date is not an expression", () => {
    expect(paste("2026-09-01").refused?.key).toBe("moneyNoAmount");
  });

  it("too long for the field is refused whole", () => {
    expect(
      pasteInto("1".repeat(398), 398, 398, "12,50\n3,20", de).refused?.key,
    ).toBe("moneyTooLong");
  });
});

describe("parseMoneyText (the server's no-JS reading)", () => {
  it("reads typed text with the field's rules", () => {
    expect(parseMoneyText("12,50 + 3,20 + 8,90", de)).toMatchObject({
      minor: 2460,
      raw: "24,60",
      expression: "12,50 + 3,20 + 8,90",
      eval: { verdict: "valid" },
    });
    expect(parseMoneyText("1234,5", de)).toMatchObject({
      minor: 123450,
      raw: "1.234,50",
    });
    expect(parseMoneyText("5/0", de).eval.issue?.key).toBe("moneyDivZero");
    expect(parseMoneyText("", de).eval.verdict).toBe("empty");
  });

  it("refuses a posted leading minus where negatives are off, as a prefill does", () => {
    for (const t of ["-5", "−5", " -12,50 €"]) {
      expect(parseMoneyText(t, de).eval.issue?.key).toBe("moneyNegative");
    }
    expect(parseMoneyText("-5+10", de).minor).toBe(500);
    // The same texts the leave settles: one reading for both.
    for (const t of ["- 5+10", "–5 + 10"]) expect(parseMoneyText(t, de).minor, t).toBe(500);
    expect(parseMoneyText("-5", moneyConfig({ allowNegative: true })).minor).toBe(-500);
  });
});

describe("normalizeMoneyPaste", () => {
  it("marks a bare digit string as typing, a formatted amount as joinable", () => {
    expect(normalizeMoneyPaste("50", de)).toMatchObject({
      raw: "50",
      joinable: false,
    });
    expect(normalizeMoneyPaste("50 €", de)).toMatchObject({
      raw: "50,00",
      joinable: true,
    });
  });
});
