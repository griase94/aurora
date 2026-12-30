// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { MoneyIssue, MoneyRefusalKey } from "./money-expr.js";
import type { MoneyNote } from "./money-paste.js";
import {
  issueText,
  moneyMessagesEn,
  noteText,
  refusalText,
  type MoneyMessages,
} from "./money-messages.js";
import { moneyMessagesDe } from "../../../locales/de/index.js";

const fmt = (minor: number) => `${minor} ¢`;

// Every key the logic can emit. `satisfies` makes a key added to a union
// without a sentence a type error here, and the loops below a test failure.
const REFUSALS = [
  "moneyLetters",
  "moneyDigitsOnly",
  "moneyThirdDecimal",
  "moneyOneSeparator",
  "moneySpaceInside",
  "moneyNoMinus",
  "moneyStartOp",
  "moneyEuroThere",
  "moneyTooLong",
  "moneyGroupOfThree",
  "moneyNoAmount",
  "moneyUnreadablePaste",
  "moneyWouldFuse",
] as const satisfies readonly MoneyRefusalKey[];
const ISSUES: MoneyIssue[] = [
  { key: "moneyDivZero" },
  { key: "moneyNegative" },
  { key: "moneyBelowMin", min: 100 },
  { key: "moneyAboveMax", max: 100 },
  { key: "moneyUnreadable", text: "1.2.3" },
  { key: "moneyStartOp" },
  { key: "moneyTooBig" },
];
const NOTES: MoneyNote[] = [
  { key: "moneySignDropped" },
  { key: "moneyColumnSummed", n: 3 },
  { key: "moneyFirstLineOnly" },
  { key: "moneyPasteLeftOut", text: "Summe" },
  { key: "moneyStartOp" },
  { key: "moneyNoMinus" },
  { key: "bidiRemoved" },
  {
    key: "moneyPastePick",
    choices: [
      { raw: "48,90", minor: 4890 },
      { raw: "7,81", minor: 781 },
    ],
    at: 0,
    to: 0,
  },
];

describe("money messages", () => {
  it("both packs have the same keys", () => {
    expect(Object.keys(moneyMessagesEn).sort()).toEqual(
      Object.keys(moneyMessagesDe).sort(),
    );
  });

  it.each([
    ["de", moneyMessagesDe],
    ["en", moneyMessagesEn],
  ] as [string, MoneyMessages][])(
    "every refusal, issue and note has a sentence (%s)",
    (_, m) => {
      for (const k of REFUSALS) expect(refusalText(k, m, "€", "12 50"), k).toMatch(/\S/);
      for (const i of ISSUES) expect(issueText(i, m, fmt), i.key).toMatch(/\S/);
      for (const n of NOTES) expect(noteText(n, m, "bidi"), n.key).toMatch(/\S/);
    },
  );

  it("the German pack says the signed-off sentences", () => {
    const m = moneyMessagesDe;
    expect(m.moneySumLive("24,60 €")).toBe("= 24,60 €");
    expect(m.moneyFromExpr("12,50 + 3,20 + 8,90")).toBe(
      "Aus 12,50 + 3,20 + 8,90 gerechnet",
    );
    expect(m.moneyShowWorking).toBe("Rechenweg zeigen");
    expect(m.moneyRounded).toBe("Auf den Cent gerundet.");
    expect(m.moneyLetters).toBe("Hier gehen nur Ziffern und\u00a0+\u00a0−\u00a0×\u00a0:");
    expect(m.moneyThirdDecimal).toBe(
      "Nur zwei Nachkommastellen – Cent ist Cent.",
    );
    expect(m.moneyEuroThere("€")).toBe("Das €-Zeichen steht schon da.");
    expect(m.moneyColumnSummed(3)).toBe(
      "3 Beträge eingefügt und zusammengerechnet.",
    );
    expect(m.moneyAnnounce("24,60 €", 3)).toBe(
      "24,60 €, aus 3 Beträgen gerechnet.",
    );
    expect(m.moneyPasteLeftOut("Summe")).toBe("„Summe“ haben wir weggelassen.");
    expect(issueText({ key: "moneyAboveMax", max: 500 }, m, fmt)).toBe(
      "Höchstens 500 ¢.",
    );
  });

  it("counts go through plural rules", () => {
    expect(moneyMessagesDe.moneyColumnSummed(1)).toBe(
      "Einen Betrag eingefügt.",
    );
    expect(moneyMessagesEn.moneyColumnSummed(1)).toBe("Pasted one amount.");
    expect(moneyMessagesEn.moneyAnnounce("$5.00", 2)).toBe(
      "$5.00, from 2 amounts.",
    );
  });

  it("the operator run never breaks inside itself", () => {
    // No-break spaces glue „und + − × :" (and „and + − × : here."), so a
    // narrow line never strands the operators on a row of their own.
    for (const s of [moneyMessagesDe.moneyLetters, moneyMessagesEn.moneyLetters]) {
      expect(s.slice(s.search(/ und| and/) + 1)).not.toMatch(/ /);
    }
  });

  it("the operator list is the same in both packs", () => {
    const ops = (s: string) => s.match(/[+−×:]/g)?.join("");
    expect(ops(moneyMessagesEn.moneyLetters)).toBe(
      ops(moneyMessagesDe.moneyLetters),
    );
  });
});
