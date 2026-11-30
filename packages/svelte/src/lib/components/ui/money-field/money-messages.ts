// Every string the MoneyField shows or announces, as
// functions so each pack builds its own word order and plurals. English is the
// default pack; the German one lives in `locales/de/money.ts`. The operator
// list is the same in every pack. Amounts arrive pre-formatted (`24,60 €`):
// formatting belongs to the money formatter, not to a sentence.
//
// The refusal, issue and note keys are money-expr's and money-paste's keys,
// so a key can never exist on one side only (money-messages.test.ts).

import { defineMessages, plural } from "../smart-field/messages.js";
import type { MoneyIssue, MoneyRefusalKey } from "./money-expr.js";
import type { MoneyNote } from "./money-paste.js";

export interface MoneyMessages {
  // Live and settled line
  moneySumLive: (sum: string) => string;
  moneyFromExpr: (expr: string) => string;
  /**
   * The same, when the result was rounded to the cent (one sentence, one
   * row). The rounding leads: the line gives way at its END, and the one word
   * that says the money was rounded must never be what is cut.
   */
  moneyFromExprRounded: (expr: string) => string;
  moneyShowWorking: string;
  moneyRounded: string;
  /** While focused: the amount the field will hold, rounded. */
  moneyRoundedLive: (sum: string) => string;
  /** After settle: a single amount was rounded from what was pasted. */
  moneyRoundedFrom: (text: string) => string;
  // Problems (rank 2)
  moneyDivZero: string;
  moneyNegative: string;
  moneyBelowMin: (min: string) => string;
  moneyAboveMax: (max: string) => string;
  moneyTooBig: string;
  /** An explicit zero where an amount is required: it was typed, so say so. */
  moneyZero: (zero: string) => string;
  moneyUnreadable: (text: string) => string;
  // Refusal reasons (rank 4)
  moneyLetters: string;
  moneyDigitsOnly: string;
  moneyThirdDecimal: string;
  moneyOneSeparator: string;
  /** The refused glyph was a point: the line names it. */
  moneyOneDot: string;
  moneySpaceInside: string;
  moneyNoMinus: string;
  moneyStartOp: string;
  moneyEuroThere: (symbol: string) => string;
  moneyTooLong: string;
  moneyGroupOfThree: string;
  moneyNoAmount: string;
  moneyUnreadablePaste: (text: string) => string;
  /** The look-alike question's lead: „„O“ ist keine Ziffer – meintest du“ [chip]?. */
  moneyLookAlikeLead: (letter: string) => string;
  /** Deleting an operator would glue two amounts into one unreadable number. */
  moneyWouldFuse: string;
  // Paste notes
  moneySignDropped: string;
  moneyColumnSummed: (n: number) => string;
  /**
   * The same note with its total, for a paste whose sum is known: the note now
   * holds until the next edit, so it says the total the line would.
   */
  moneyColumnTotal: (n: number, sum: string) => string;
  moneyFirstLineOnly: string;
  moneyPasteLeftOut: (text: string) => string;
  /** Both at once: the minus and some text were left out of a paste. */
  moneyLeftOutAndSign: (text: string) => string;
  // The ambiguity question: lead, the two chips in between, tail.
  moneyAmbiguous: { lead: string; or: string; tail: string };
  /** The question read out: „Meintest du 48,90 € oder 7,81 €?" (2-3 amounts). */
  moneyAsk: (amounts: string[]) => string;
  // Screen reader and in-field key
  moneyAnnounce: (sum: string, n: number) => string;
  /** With a multiplier or divisor: the working, spoken (`13,50 €, aus 3 mal 4,50 gerechnet.`). */
  moneyAnnounceExpr: (sum: string, expr: string) => string;
  /** How a reader says the operators of a working. */
  moneySpokenOps: Record<string, string>;
  /** The currency in the field's description: „Betrag in Euro.“ */
  moneyInCurrency: (name: string) => string;
  moneyPlusKey: string;
  /** `phoneSums="line"`: the action's visible word beside its plus icon. */
  moneyPlusLine: string;
}


const listEn = (a: string[]) =>
  a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} or ${a.at(-1)}`;

export const moneyMessagesEn: MoneyMessages = {
  moneySumLive: (sum) => `= ${sum}`,
  moneyFromExpr: (expr) => `Sum of ${expr}`,
  moneyFromExprRounded: (expr) => `Rounded – from ${expr}`,
  moneyShowWorking: "Show working",
  moneyRounded: "Rounded to the cent.",
  moneyRoundedLive: (sum) => `= ${sum}, rounded to the cent`,
  moneyRoundedFrom: (text) => `Rounded – from ${text}`,
  moneyDivZero: "Can't divide by zero.",
  moneyNegative: "The result is below zero; only positive amounts work here.",
  moneyBelowMin: (min) => `At least ${min}.`,
  moneyAboveMax: (max) => `At most ${max}.`,
  moneyTooBig: "That's more than this field can count.",
  moneyZero: (zero) => `${zero} is not an amount. How much should it be?`,
  moneyUnreadable: (text) => `“${text}” isn't an amount. Enter one like 12.50.`,
  moneyLetters: "Only digits and\u00a0+\u00a0−\u00a0×\u00a0:\u00a0here.",
  moneyDigitsOnly: "Only numbers here.",
  moneyThirdDecimal: "Two decimals only: a cent is a cent.",
  moneyOneSeparator: "One comma per amount.",
  moneyOneDot: "One decimal point per amount.",
  moneySpaceInside: "No spaces in an amount – use the decimal point.",
  moneyNoMinus: "Only positive amounts here, no minus needed.",
  moneyStartOp: "Start with a number, then calculate.",
  moneyEuroThere: (symbol) => `The ${symbol} is already there.`,
  moneyTooLong: "That's as long as it gets.",
  moneyGroupOfThree: "A thousands group has exactly three digits.",
  moneyNoAmount: "There's no amount in that.",
  moneyUnreadablePaste: (text) => `“${text}” isn't an amount. Paste one like 12.50.`,
  moneyLookAlikeLead: (letter) => `“${letter}” is no digit. Did you mean`,
  moneyWouldFuse: "Delete a number first, or they'd stick together.",
  moneySignDropped: "Minus dropped: amounts here are positive.",
  moneyColumnSummed: (n) =>
    plural("en", n, {
      one: "Pasted one amount.",
      other: (k) => `Pasted ${k} amounts and added them up.`,
    }),
  moneyColumnTotal: (n, sum) => `Pasted ${n} amounts – ${sum} in all.`,
  moneyFirstLineOnly:
    "Took the first line only; not every line held an amount.",
  moneyPasteLeftOut: (text) => `Left out: “${text}”.`,
  moneyLeftOutAndSign: (text) => `Left out: “${text}” and the minus.`,
  moneyAmbiguous: { lead: "Did you mean", or: "or", tail: "?" },
  moneyAsk: (a) => `Did you mean ${listEn(a)}?`,
  moneyAnnounce: (sum, n) =>
    plural("en", n, { one: `${sum}.`, other: (k) => `${sum}, from ${k} amounts.` }),
  moneyPlusKey: "Plus: add another amount",
  moneyPlusLine: "Amount",
  moneyAnnounceExpr: (sum, expr) => `${sum}, from ${expr}.`,
  moneySpokenOps: { "+": "plus", "−": "minus", "×": "times", ":": "divided by" },
  moneyInCurrency: (name) => `Amount in ${name}.`,
};

/** The amount family: its name and English defaults. */
export const moneyMessages = /* @__PURE__ */ defineMessages("money", moneyMessagesEn);

/** Amount formatter the sentences need for their parameters. */
export type FormatAmount = (minor: number) => string;

/** The sentence for an issue (a problem shown on leave, at rest or on submit). */
export function issueText(
  issue: MoneyIssue,
  m: MoneyMessages,
  fmt: FormatAmount,
): string {
  switch (issue.key) {
    case "moneyDivZero":
      return m.moneyDivZero;
    case "moneyNegative":
      return m.moneyNegative;
    case "moneyBelowMin":
      return m.moneyBelowMin(fmt(issue.min));
    case "moneyAboveMax":
      return m.moneyAboveMax(fmt(issue.max));
    case "moneyTooBig":
      return m.moneyTooBig;
    case "moneyUnreadable":
      return m.moneyUnreadable(issue.text);
    case "moneyStartOp":
      return m.moneyStartOp;
  }
}

/** The sentence for a refusal reason. */
export function refusalText(
  key: MoneyRefusalKey,
  m: MoneyMessages,
  symbol: string,
  quote = "",
  glyph = "",
): string {
  if (key === "moneyOneSeparator" && glyph === ".") return m.moneyOneDot;
  if (key === "moneyEuroThere") return m.moneyEuroThere(symbol);
  if (key === "moneyUnreadablePaste") return m.moneyUnreadablePaste(quote);
  return m[key];
}

/** The sentence for a paste note (`bidiRemoved` is the foundation's sentence). */
export function noteText(note: MoneyNote, m: MoneyMessages, bidiRemoved: string): string {
  switch (note.key) {
    case "bidiRemoved":
      return bidiRemoved;
    case "moneyColumnSummed":
      return m.moneyColumnSummed(note.n);
    case "moneyPasteLeftOut":
      return m.moneyPasteLeftOut(note.text);
    case "moneyPastePick":
      return note.letter
        ? `${m.moneyLookAlikeLead(note.letter)} ${note.choices[0]?.raw ?? ""}?`
        : m.moneyAsk(note.choices.map((c) => c.raw));
    default:
      return m[note.key];
  }
}
