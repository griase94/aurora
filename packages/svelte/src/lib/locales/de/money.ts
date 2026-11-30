/** German pack of the amount family. */
import { plural } from "../plural.js";
import type { MoneyMessages } from "../../components/ui/money-field/money-messages.js";

const listDe = (a: string[]) =>
  a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} oder ${a.at(-1)}`;
export const moneyMessagesDe: MoneyMessages = {
  moneySumLive: (sum) => `= ${sum}`,
  moneyFromExpr: (expr) => `Aus ${expr} gerechnet`,
  moneyFromExprRounded: (expr) => `Gerundet – aus ${expr}`,
  moneyShowWorking: "Rechenweg zeigen",
  moneyRounded: "Auf den Cent gerundet.",
  moneyRoundedLive: (sum) => `= ${sum}, auf den Cent gerundet`,
  moneyRoundedFrom: (text) => `Gerundet – aus ${text}`,
  moneyDivZero: "Durch null teilen klappt leider nicht.",
  moneyNegative: "Unterm Strich unter null – das geht hier nicht.",
  moneyBelowMin: (min) => `Mindestens ${min}.`,
  moneyAboveMax: (max) => `Höchstens ${max}.`,
  moneyTooBig: "Das ist mehr, als dieses Feld rechnen kann.",
  moneyZero: (zero) => `${zero} ist kein Betrag – wie viel soll es sein?`,
  moneyUnreadable: (text) => `„${text}“ können wir nicht als Betrag lesen.`,
  // The operator run never splits: „und + − × :" takes its row whole
  // (a lone „− × :" row read as a stray formula in a 176 px column at 390).
  moneyLetters: "Hier gehen nur Ziffern und\u00a0+\u00a0−\u00a0×\u00a0:",
  moneyDigitsOnly: "Hier gehen nur Ziffern.",
  moneyThirdDecimal: "Nur zwei Nachkommastellen – Cent ist Cent.",
  moneyOneSeparator: "Ein Komma pro Betrag reicht.",
  moneyOneDot: "Ein Punkt pro Betrag reicht.",
  moneySpaceInside: "Ohne Leerzeichen – Komma für die Cent.",
  moneyNoMinus: "Ein Minus braucht’s hier nicht.",
  moneyStartOp: "Fang mit einer Zahl an – rechnen geht danach.",
  moneyEuroThere: (symbol) => `Das ${symbol}-Zeichen steht schon da.`,
  moneyTooLong: "Mehr passt hier nicht rein.",
  moneyGroupOfThree: "Nach dem Punkt kommen genau drei Ziffern.",
  moneyNoAmount: "Darin finden wir keinen Betrag.",
  moneyUnreadablePaste: (text) =>
    `„${text}“ können wir nicht als Betrag lesen.`,
  moneyLookAlikeLead: (letter) => `„${letter}“ ist keine Ziffer – meintest du`,
  moneyWouldFuse: "Erst eine löschen – sonst kleben sie zusammen.",
  moneySignDropped: "Minus weggelassen – hier zählt der Betrag.",
  moneyColumnSummed: (n) =>
    plural("de", n, {
      one: "Einen Betrag eingefügt.",
      other: (k) => `${k} Beträge eingefügt und zusammengerechnet.`,
    }),
  moneyColumnTotal: (n, sum) => `${n} Beträge eingefügt – zusammen ${sum}.`,
  moneyFirstLineOnly: "Nur die erste Zeile – nicht überall stand ein Betrag.",
  moneyPasteLeftOut: (text) => `„${text}“ haben wir weggelassen.`,
  moneyLeftOutAndSign: (text) => `„${text}“ samt Minus weggelassen.`,
  moneyAmbiguous: { lead: "Meintest du", or: "oder", tail: "?" },
  moneyAsk: (a) => `Meintest du ${listDe(a)}?`,
  moneyAnnounce: (sum, n) =>
    plural("de", n, {
      one: `${sum}.`,
      other: (k) => `${sum}, aus ${k} Beträgen gerechnet.`,
    }),
  moneyPlusKey: "Plus – weiteren Betrag addieren",
  moneyPlusLine: "Betrag",
  moneyAnnounceExpr: (sum, expr) => `${sum}, aus ${expr} gerechnet.`,
  moneySpokenOps: {
    "+": "plus",
    "−": "minus",
    "×": "mal",
    ":": "geteilt durch",
  },
  moneyInCurrency: (name) => `Betrag in ${name}.`,
};
