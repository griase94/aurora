/**
 * IbanField strings: the English defaults, as a message family
 * of the smart-field mechanism (`smart-field/messages.ts`: English defaults ->
 * packs in effect -> the component's own `messages`). The German pack lives
 * in `locales/de/iban.ts`.
 *
 * COUNTRY NAMES ARE NEVER INFLECTED. `Intl.DisplayNames` gives bare
 * nominatives, so a name stands only label-style before a colon
 * („Deutschland: noch 18 Stellen."); everywhere else a sentence uses the ISO
 * code („Bei DE-IBANs …"). Every count goes through `plural()`.
 *
 * Voice: explain, never blame; name groups instead of asking people to count
 * places in a grouped value. Every sentence the line shows fits ONE line at
 * 390 px (12 px Inter, 298 px) and says its meaning first, so a clamp can
 * never cut the negation or the action. German quotes: „…" for sentences, ‚…‘ for a
 * single character or code.
 */
import {
  defineMessages,
  plural,
  smartFieldMessagesEn,
  type Lang,
} from "../smart-field/messages.js";

export interface IbanMessages {
  lang: Lang;
  /** The country's name in this language (label-style use only). */
  countryName: (cc: string) => string;

  // Refusals (rank 4) — what could never stand where it was typed.
  /** A digit on an empty field when no country is assumed. */
  startLetters: string;
  noCountryLetter: (c: string) => string;
  /** Two letters that are no IBAN country; `near` = the closest codes, best first. */
  noCountry: (cc: string, near: readonly string[]) => string;
  /** A digit where the country's second letter belongs. */
  countryTwoLetters: (first: string, near: readonly string[]) => string;
  checkDigits: string;
  /** 00, 01 and 99 are never check digits (ISO 13616: 02–98). */
  checkDigitsRange: string;
  digitHere: (cc: string) => string;
  /** A typed O/I/l where a check digit stands. */
  checkDigitsLookalike: (digit: string, c: string) => string;
  /** A typed O/I/l where the account part has a digit. */
  digitHereLookalike: (cc: string, digit: string, c: string) => string;
  /** A single letter: the country code is not complete yet. */
  countryIncomplete: string;
  letterHere: (cc: string) => string;
  /** A character that belongs in no IBAN at all ("*", "#", "€"). */
  notIbanChar: (c: string) => string;
  tooLong: (cc: string, n: number) => string;
  /** Before a country is known: the ISO maximum. */
  maxLength: string;
  /** One past the end while the checksum fails: a doubled character earlier. */
  extraChar: string;
  /** A composition had a character in a digit place: that one is left out, the rest stays. */
  composedRefused: (cc: string, c: string) => string;
  /** The same for any other impossible character. */
  removed: (c: string) => string;

  // A paste that cannot be placed whole changes nothing; the line says why.
  /** Any other letter where the paste puts it in a digit place. */
  letterInDigits: (c: string, group: number) => string;
  /** Any other character that cannot stand where the paste puts it. */
  pasteRefused: (c: string, group: number) => string;
  /** Text without an IBAN in it. */
  notIban: string;
  /** An old Kontonummer + BLZ pair: never turned into an IBAN. */
  accountAndBlz: string;

  // The head (country, check digits) is positional: edits there overtype or are refused.
  /** A long run of digits without country and check digits (the body of an IBAN). */
  bodyOnly: string;
  headKeptCountry: string;
  headKeptCheck: string;

  // Notes (shown once).
  adopted: (cc: string) => string;
  /** The adoption and the country's length as ONE sentence (shown and spoken once). */
  adoptedCountry: (cc: string, n: number) => string;
  ocrFixed: (from: string, to: string) => string;
  /** Several look-alikes read as digits in one paste or composition. */
  ocrFixedMany: (n: number) => string;
  pasteCut: (n: number) => string;
  bidiRemoved: string;

  // The line while typing and at rest.
  countdown: (cc: string, left: number) => string;
  bankCountdown: (bank: string, left: number) => string;
  valid: (bank?: string | null) => string;
  short: (left: number, cc: string, n: number) => string;
  checksum: string;
  /** Unknown bank code: names the code and the groups it sits in (0-based group indices). */
  checksumBank: (bankCode: string, groups: readonly number[]) => string;
  unknownBank: string;
  countryNotAllowed: (cc: string) => string;
  /** A prefilled or autofilled value whose structure breaks at a group (0-based). */
  malformed: (cc: string, group: number) => string;
  /**
   * The same, naming the character: a look-alike letter where a digit
   * belongs („Im fünften Block steht ein ‚O‘ statt einer 0.").
   */
  malformedLookalike: (group: number, c: string, digit: string) => string;
  /** The same, naming any other character where the country wants a digit. */
  malformedChar: (cc: string, group: number, c: string) => string;
  /** The value does not start with a country code (a prefilled or restored value). */
  noCountryStart: string;

  // Screen reader only.
  countryAnnounce: (cc: string, n: number) => string;
  bankRecognized: (bank: string) => string;
  ok: (bank?: string | null) => string;

  // The in-field keyboard switch, accessible names.
  keyLetters: string;
  keyDigits: string;

  // Verification of Payee (reserved; no data in v1).
  vopMatch: string;
  vopClose: (name: string) => string;
  vopNoMatch: string;
}

const displayNames = new Map<Lang, Intl.DisplayNames | null>();

/** Bare country name for an ISO code, or the code itself when the runtime has none. */
export function countryName(lang: Lang, cc: string): string {
  let dn = displayNames.get(lang);
  if (dn === undefined) {
    try {
      dn = new Intl.DisplayNames([lang], { type: "region" });
    } catch {
      dn = null;
    }
    displayNames.set(lang, dn);
  }
  try {
    const name = dn?.of(cc);
    return name && name !== cc ? name : cc;
  } catch {
    return cc;
  }
}

const lists = new Map<string, Intl.ListFormat>();
export function listIn(
  lang: Lang,
  items: readonly string[],
  type: "conjunction" | "disjunction",
): string {
  const key = `${lang}:${type}`;
  let lf = lists.get(key);
  if (!lf) {
    lf = new Intl.ListFormat(lang, { type, style: "long" });
    lists.set(key, lf);
  }
  return lf.format(items);
}

export const ibanMessagesEn: IbanMessages = {
  lang: "en",
  countryName: (cc) => countryName("en", cc),

  startLetters: "An IBAN starts with the country code, like DE.",
  noCountryLetter: (c) => `No country code starts with ‘${c}’.`,
  noCountry: (cc, near) =>
    near.length
      ? `‘${cc}’ isn't a country code – ${listIn("en", near, "disjunction")}?`
      : `‘${cc}’ isn't a country code.`,
  countryTwoLetters: (first, near) =>
    near.length
      ? `Two letters, please. Did you mean ${listIn("en", near, "disjunction")}?`
      : `A country code has two letters; ‘${first}’ alone isn't one.`,
  checkDigits: "Places 3 and 4 are two check digits.",
  checkDigitsRange: "Check digits are between 02 and 98.",
  digitHere: (cc) => `${cc} IBANs have only digits here.`,
  checkDigitsLookalike: (digit, c) => `Check digits are digits: ‘${c}’ is not a ${digit}.`,
  digitHereLookalike: (cc, digit, c) => `${cc} IBANs: digits only, ‘${c}’ is not a ${digit}.`,
  countryIncomplete: "A country code has two letters, like DE.",
  letterHere: (cc) => `${cc} IBANs have a letter here.`,
  notIbanChar: (c) =>
    `‘${c}’ doesn't belong in an IBAN: letters and digits only.`,
  tooLong: (cc, n) => `That was the last place: ${cc} IBANs have ${n}.`,
  maxLength: "An IBAN is never longer than 34 characters.",
  extraChar: "One too many: an earlier one is probably doubled.",
  composedRefused: (cc, c) => `${cc}: only digits here, so ‘${c}’ was left out.`,
  removed: (c) => `‘${c}’ didn't fit and was left out.`,

  letterInDigits: (c, g) =>
    `Group ${g} has ‘${c}’ instead of a digit. Please check.`,
  pasteRefused: (c, g) => `‘${c}’ can't stand in group ${g}. Please check.`,
  notIban: "There's no IBAN in that.",
  accountAndBlz: "Account + bank code? Your bank app has the IBAN.",

  bodyOnly: "The country code and check digits are missing.",
  headKeptCountry: "The country code stays: type the new one over it.",
  headKeptCheck: "The check digits stay: type the new ones over them.",

  adopted: (cc) => `${cc} added.`,
  adoptedCountry: (cc, n) => `${cc} added: an IBAN with ${n} characters.`,
  ocrFixed: (from, to) => `‘${from}’ read as ${to}.`,
  ocrFixedMany: (n) => `${n} characters read as digits.`,
  pasteCut: (n) => `Kept the first ${n} characters; the rest didn't fit.`,
  bidiRemoved: smartFieldMessagesEn.bidiRemoved,

  countdown: (cc, left) =>
    `${countryName("en", cc)}: ${plural("en", left, { one: "1 to go", other: (n) => `${n} to go` })}.`,
  bankCountdown: (bank, left) =>
    `${bank}: ${plural("en", left, { one: "1 to go", other: (n) => `${n} to go` })}.`,
  valid: (bank) => bank || "Looks good.",
  short: (left, cc, n) =>
    plural("en", left, {
      one: `1 more to go: ${cc} IBANs have ${n}.`,
      other: (k) => `${k} more to go: ${cc} IBANs have ${n}.`,
    }),
  checksum: "Not quite right – check your bank app.",
  checksumBank: (_code, groups) =>
    `Unknown bank code – check ${groups.length > 1 ? "groups" : "group"} ${listIn(
      "en",
      groups.map((g) => String(g + 1)),
      "conjunction",
    )}.`,
  unknownBank: "Bank not known yet, but the check digits match.",
  countryNotAllowed: (cc) => `${cc} IBANs don't work here, sorry.`,
  malformed: (cc, group) =>
    `Block ${group + 1} has a character ${cc} IBANs can't have.`,
  malformedLookalike: (group, c, digit) => `Block ${group + 1} has an ‘${c}’ where a ${digit} belongs.`,
  malformedChar: (cc, group, c) => `Block ${group + 1} has ‘${c}’, but ${cc} IBANs have digits there.`,
  noCountryStart: "The country code is missing at the start, like DE.",

  countryAnnounce: (cc, n) =>
    `${countryName("en", cc)}: IBAN with ${n} characters.`,
  bankRecognized: (bank) => `${bank} recognised.`,
  ok: (bank) => (bank ? `IBAN looks good, ${bank}.` : "IBAN looks good."),

  keyLetters: "Letter keyboard",
  keyDigits: "Number pad",

  vopMatch: "Name and account match.",
  vopClose: (name) => `The bank has “${name}”. Is that it?`,
  vopNoMatch: "Bank says name and IBAN don't match. Both right?",
};

/** The IBAN family: its name and English defaults. */
export const ibanMessages = /* @__PURE__ */ defineMessages("iban", ibanMessagesEn);
