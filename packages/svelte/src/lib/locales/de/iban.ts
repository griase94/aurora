/**
 * German pack of the IBAN family. German quotes: „…" for
 * sentences, ‚…‘ for a single character or code.
 */
import {
  countryName,
  listIn,
  type IbanMessages,
} from "../../components/ui/iban-field/iban-messages.js";
import { plural } from "../plural.js";
import { smartFieldMessagesDe } from "./smart-field.js";

/** A block of four, counted in words (0-based): „fünften". An IBAN has at most nine. */
const BLOCKS_DE = [
  "ersten",
  "zweiten",
  "dritten",
  "vierten",
  "fünften",
  "sechsten",
  "siebten",
  "achten",
  "neunten",
];
function blockDe(group: number): string {
  return BLOCKS_DE[group] ?? `${group + 1}.`;
}

export const ibanMessagesDe: IbanMessages = {
  lang: "de",
  countryName: (cc) => countryName("de", cc),

  startLetters: "Eine IBAN beginnt mit dem Länderkürzel, z. B. DE.",
  noCountryLetter: (c) => `Mit ‚${c}‘ fängt kein Länderkürzel an.`,
  noCountry: (cc, near) =>
    near.length
      ? `‚${cc}‘ ist kein Länderkürzel – ${listIn("de", near, "disjunction")}?`
      : `‚${cc}‘ ist kein Länderkürzel.`,
  countryTwoLetters: (first, near) =>
    near.length
      ? `Zwei Buchstaben – meintest du ${listIn("de", near, "disjunction")}?`
      : `Zwei Buchstaben fürs Land – ‚${first}‘ allein reicht nicht.`,
  checkDigits: "An Stelle 3 und 4 stehen zwei Prüfziffern.",
  checkDigitsRange: "Prüfziffern liegen zwischen 02 und 98.",
  digitHere: (cc) => `Bei ${cc}-IBANs kommen hier nur Ziffern.`,
  checkDigitsLookalike: (digit, c) =>
    `Prüfziffern sind Ziffern – das ‚${c}‘ ist keine ${digit}.`,
  digitHereLookalike: (cc, digit, c) =>
    `Bei ${cc}-IBANs nur Ziffern – das ‚${c}‘ ist keine ${digit}.`,
  countryIncomplete: "Zwei Buchstaben, z. B. DE.",
  letterHere: (cc) => `Bei ${cc}-IBANs steht an dieser Stelle ein Buchstabe.`,
  notIbanChar: (c) => `‚${c}‘ gehört nicht in eine IBAN.`,
  tooLong: (cc, n) => `${cc}-IBANs haben ${n} Stellen – das war die letzte.`,
  maxLength: "Länger als 34 Stellen ist keine IBAN.",
  extraChar: "Eine zu viel – vorne steckt wohl eine doppelt.",
  composedRefused: (cc, c) =>
    `Bei ${cc} nur Ziffern – ‚${c}‘ haben wir weggelassen.`,
  removed: (c) => `‚${c}‘ passt da nicht – das haben wir weggelassen.`,

  letterInDigits: (c, g) =>
    `In Gruppe ${g} steht ‚${c}‘ statt einer Ziffer – bitte prüfen.`,
  pasteRefused: (c, g) => `In Gruppe ${g} passt ‚${c}‘ nicht – bitte prüfen.`,
  notIban: "Darin steckt keine IBAN.",
  accountAndBlz: "Kontonummer + BLZ? Die IBAN zeigt die Bank-App.",

  bodyOnly: "Es fehlen Länderkürzel und Prüfziffern.",
  headKeptCountry: "Das Länderkürzel bleibt – tipp das neue drüber.",
  headKeptCheck: "Die Prüfziffern bleiben – tipp die neuen drüber.",

  adopted: (cc) => `${cc} ergänzt.`,
  adoptedCountry: (cc, n) => `${cc} ergänzt – IBAN mit ${n} Stellen.`,
  ocrFixed: (from, to) => `‚${from}‘ als ${to} gelesen.`,
  ocrFixedMany: (n) => `${n} Stellen als Ziffern gelesen.`,
  pasteCut: (n) => `${n} Stellen übernommen – der Rest war zu viel.`,
  bidiRemoved: smartFieldMessagesDe.bidiRemoved,

  countdown: (cc, left) =>
    `${countryName("de", cc)}: ${plural("de", left, { one: "noch eine Stelle", other: (n) => `noch ${n} Stellen` })}.`,
  bankCountdown: (bank, left) =>
    `${bank} – ${plural("de", left, { one: "noch eine Stelle", other: (n) => `noch ${n} Stellen` })}.`,
  valid: (bank) => bank || "Passt.",
  short: (left, cc, n) =>
    plural("de", left, {
      one: `Noch eine Stelle – ${cc}-IBANs haben ${n}.`,
      other: (k) => `Noch ${k} Stellen – ${cc}-IBANs haben ${n}.`,
    }),
  checksum: "Stimmt so nicht – vergleich mit der Bank-App.",
  checksumBank: (_code, groups) =>
    `BLZ unbekannt – prüf Gruppe ${listIn(
      "de",
      groups.map((g) => String(g + 1)),
      "conjunction",
    )}.`,
  unknownBank: "Bank noch unbekannt – die Prüfziffern passen aber.",
  countryNotAllowed: (cc) => `${cc}-IBANs gehen hier leider nicht.`,
  // „Gruppe 5" meant nothing on a stored value: the block, counted as
  // people count the IBAN they read in fours.
  malformed: (cc, group) =>
    `Im ${blockDe(group)} Block steht ein Zeichen, das bei ${cc} nicht geht.`,
  malformedLookalike: (group, c, digit) =>
    `Im ${blockDe(group)} Block steht ein ‚${c}‘ statt einer ${digit}.`,
  malformedChar: (cc, group, c) =>
    `Im ${blockDe(group)} Block steht ‚${c}‘ – bei ${cc} gehören da Ziffern hin.`,
  noCountryStart: "Am Anfang fehlt das Länderkürzel, z. B. DE.",

  countryAnnounce: (cc, n) =>
    `${countryName("de", cc)}: IBAN mit ${n} Stellen.`,
  bankRecognized: (bank) => `${bank} erkannt.`,
  ok: (bank) => (bank ? `IBAN passt, ${bank}.` : "IBAN passt."),

  keyLetters: "Buchstaben-Tastatur",
  keyDigits: "Ziffernblock",

  vopMatch: "Name und Konto passen zusammen.",
  vopClose: (name) => `Laut Bank: „${name}“ – meintest du das?`,
  vopNoMatch: "Laut Bank passt der Name nicht – stimmt beides?",
};
