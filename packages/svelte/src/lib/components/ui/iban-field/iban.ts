/**
 * iban — everything the IbanField knows about IBANs, pure.
 *
 * Core and domain-free: formats and ISO 13616, never a Verein or a payout
 * rule. Policy (which countries a form takes) comes in as `countries` and only
 * ever produces a verdict with a sentence, never a refused keystroke. The
 * server shares this module (`normalizeIban`, `validateIban`), so a value the
 * field accepts is never one the server rejects.
 *
 * WHAT MAY STAND WHERE (the refusal rules). Refusal uses the
 * ISO 13616 registry only: it is the definition of "impossible".
 *   0      a letter that starts some registry country (every letter but W, Z)
 *   1      a letter completing a registry country code
 *   2–3    check digits, 02–98
 *   4 …    per the country's BBAN structure: n digit, a letter, c either
 *   ≥ len  nothing; with a failing checksum that is a doubled character
 *          earlier, which is far likelier than a wrong last one
 *
 * WE NEVER GUESS A DIFFERENT ACCOUNT. Mod-97 could "repair" a transposition;
 * nothing here ever proposes another IBAN. Money never follows a guess.
 */
import {
  defineMask,
  groupedDisplay,
  type Acceptance,
  type Display,
  type EditKind,
  type Mask,
  type Note,
  type Refusal,
} from "../smart-field/edit-model.js";
import {
  baseNormalize,
  graphemes,
  stripLabel,
} from "../smart-field/normalize-text.js";
import { ibanMessagesEn, type IbanMessages } from "./iban-messages.js";
import type { IbanCountrySpec } from "./iban-registry.js";

export type { IbanCountrySpec };

// ---------------------------------------------------------------------------
// The registry, a lazy chunk
// ---------------------------------------------------------------------------
//
// The SWIFT registry (iban-registry.ts, generated) is about 11 KB that only an
// IBAN field needs, so it is its own chunk: the first IbanField that mounts
// starts `loadIbanRegistry()` and swaps its stand-in mask for the real one
// when the table is there. Every lookup below reads the loaded table; before
// it, a lookup knows no country (the field then runs `ibanPendingMask`, which
// refuses nothing a registry could allow). Server code never reads this
// module: it keeps its own check (sepaSafe, the checksum).

let REGISTRY: Readonly<Record<string, IbanCountrySpec>> | null = null;
let RELEASE: number | null = null;
let START_LETTERS: ReadonlySet<string> = new Set();
let pending: Promise<void> | null = null;

/** True once the registry has loaded. */
export function ibanRegistryReady(): boolean {
  return REGISTRY !== null;
}

/**
 * Load the registry (idempotent; a failed load is forgotten, so the next call
 * tries again). Resolves when every lookup answers from it.
 */
export function loadIbanRegistry(): Promise<void> {
  pending ??= import("./iban-registry.js").then(
    (m) => {
      REGISTRY = m.IBAN_REGISTRY;
      RELEASE = m.IBAN_REGISTRY_RELEASE;
      START_LETTERS = new Set(Object.keys(REGISTRY).map((c) => c[0] ?? ""));
    },
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

/** The loaded registry, or an empty one before `loadIbanRegistry` resolved. */
export function ibanRegistry(): Readonly<Record<string, IbanCountrySpec>> {
  return REGISTRY ?? {};
}

/** The SWIFT release the loaded registry transcribes, or null before it loaded. */
export function ibanRegistryRelease(): number | null {
  return RELEASE;
}

/** ISO 13616: no IBAN is longer. The ceiling before a country is known. */
export const IBAN_MAX_LENGTH = 34;
/** Progress denominator before a country is known (the German length, the common case). */
export const IBAN_ASSUMED_LENGTH = 22;
/** Display group size. */
export const IBAN_GROUP = 4;

/**
 * IBAN country codes in the SEPA schemes' geographical scope: EPC409-09
 * "EPC List of SEPA Scheme Countries" (EPC409-09 v8.0 §5, 24 Dec 2025), the IBAN column.
 * Territories use their state's code (Åland FI; Azores and Madeira PT; Canary
 * Islands ES; French overseas departments, Saint-Barthélemy, Saint-Martin and
 * Saint-Pierre-et-Miquelon FR; Guernsey, Jersey and the Isle of Man GB). FO and
 * GL are not in the list. Core ships it as a named constant for products to
 * pass as `countries`; nothing in this module applies it by itself.
 */
export const SEPA_COUNTRIES: readonly string[] = Object.freeze([
  // EU
  "AT",
  "BE",
  "BG",
  "CY",
  "CZ",
  "DE",
  "DK",
  "EE",
  "ES",
  "FI",
  "FR",
  "GR",
  "HR",
  "HU",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SE",
  "SI",
  "SK",
  // EEA
  "IS",
  "LI",
  "NO",
  // non-EEA (AL, MD, ME, MK since Oct 2025; RS earliest ORD May 2026)
  "AD",
  "AL",
  "CH",
  "GB",
  "GI",
  "MC",
  "MD",
  "ME",
  "MK",
  "RS",
  "SM",
  "VA",
]);
export const SEPA_COUNTRIES_SOURCE =
  "EPC409-09 v8.0 (24 Dec 2025), §5, IBAN column";

// ---------------------------------------------------------------------------
// Registry lookups
// ---------------------------------------------------------------------------

export type Slot = "n" | "a" | "c";

export function ibanSpec(cc: string): IbanCountrySpec | null {
  return (
    (REGISTRY as Record<string, IbanCountrySpec | undefined> | null)?.[cc] ??
    null
  );
}

export function isIbanCountry(cc: string): boolean {
  return ibanSpec(cc) !== null;
}

/** First letters some registry country starts with (every letter but W and Z today); empty before it loaded. */
export function ibanStartLetters(): ReadonlySet<string> {
  return START_LETTERS;
}

const slotCache = new Map<string, string>();

/**
 * The slot of every raw position of a country's IBAN: "aann" + the BBAN
 * expanded ("8!n10!n" → 18 × "n"). Null for a code outside the registry.
 */
export function ibanSlots(cc: string): string | null {
  const cached = slotCache.get(cc);
  if (cached !== undefined) return cached;
  const spec = ibanSpec(cc);
  if (!spec) return null;
  let s = "aann";
  for (const m of spec.bban.matchAll(/(\d+)!([nac])/g))
    s += (m[2] ?? "c").repeat(Number(m[1]));
  slotCache.set(cc, s);
  return s;
}

/** The structural ghost of a country: `DENN NNNN …`; N digit, A letter, X either. */
export function ibanTemplate(cc: string): string | null {
  const slots = ibanSlots(cc);
  if (!slots) return null;
  const raw =
    cc +
    slots
      .slice(2)
      .replace(/[nac]/g, (k) => (k === "n" ? "N" : k === "a" ? "A" : "X"));
  return formatRaw(raw);
}

/**
 * What the ghost overlay draws after the typed value: the rest of the
 * template, aligned to the grouped display (it starts with the group space
 * when the value ends on a group boundary). "" when nothing is left or no
 * country is known.
 */
export function ibanGhostRest(
  raw: string,
  cc: string | null = raw.length >= 2 ? raw.slice(0, 2) : null,
): string {
  if (!cc) return "";
  const t = ibanTemplate(cc);
  if (!t) return "";
  const shown = formatRaw(raw);
  return shown.length < t.length ? t.slice(shown.length) : "";
}

/** The raw bank identifier range of a country, end exclusive; null when the registry names none. */
export function ibanBankRange(cc: string): readonly [number, number] | null {
  return ibanSpec(cc)?.bankCode ?? null;
}

/** The bank identifier once it is completely typed, else null. */
export function ibanBankCode(raw: string): string | null {
  const range = ibanBankRange(raw.slice(0, 2));
  if (!range || raw.length < range[1]) return null;
  return raw.slice(range[0], range[1]);
}

/** Which display groups (0-based) the bank identifier touches: DE → [1, 2]. */
export function ibanBankGroups(cc: string): number[] {
  const range = ibanBankRange(cc);
  if (!range) return [];
  const out: number[] = [];
  for (
    let g = Math.floor(range[0] / IBAN_GROUP);
    g <= Math.floor((range[1] - 1) / IBAN_GROUP);
    g++
  )
    out.push(g);
  return out;
}

// QWERTZ key positions (row, column with the row's stagger) for nearest-code hints.
const KEYS: Record<string, [number, number]> = {};
["QWERTZUIOP", "ASDFGHJKL", "YXCVBNM"].forEach((row, r) =>
  [...row].forEach((k, c) => (KEYS[k] = [r, c + r * 0.4])),
);
// The codes people here type most, to break ties among equally near keys.
const COMMON = [
  "DE",
  "AT",
  "CH",
  "NL",
  "FR",
  "IT",
  "ES",
  "BE",
  "LU",
  "GB",
  "IE",
  "PL",
  "DK",
  "SE",
  "PT",
];

function keyDistance(a: string, b: string): number {
  const ka = KEYS[a];
  const kb = KEYS[b];
  if (!ka || !kb) return 9;
  return Math.hypot(ka[0] - kb[0], ka[1] - kb[1]);
}

/**
 * The closest registry codes to a mistyped one, best first: same first
 * letter, ranked by how near the second letter sits on the keyboard, common
 * codes first on a tie. `DX` → `["DE", …]`.
 */
export function nearestCountries(cc: string, max = 2): string[] {
  const first = cc[0] ?? "";
  const second = cc[1] ?? "";
  const rank = (c: string) => {
    const i = COMMON.indexOf(c);
    return i < 0 ? COMMON.length : i;
  };
  return Object.keys(ibanRegistry())
    .filter((c) => c[0] === first && c !== cc)
    .map((c) => ({
      c,
      d: second ? keyDistance(second, c[1] ?? "") : 0,
      r: rank(c),
    }))
    .sort(
      (x, y) =>
        (second ? Math.round(x.d) - Math.round(y.d) : 0) ||
        x.r - y.r ||
        x.d - y.d,
    )
    .slice(0, max)
    .map((x) => x.c);
}

// ---------------------------------------------------------------------------
// Checksum, formatting
// ---------------------------------------------------------------------------

/**
 * ISO 7064 mod 97-10 over the rearranged IBAN (country and check digits moved
 * to the end, letters as 10..35). A valid IBAN gives 1. -1 for a character
 * that is not A–Z / 0–9.
 */
export function mod97(iban: string): number {
  let r = 0;
  const s = iban.slice(4) + iban.slice(0, 4);
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 48 && code <= 57) r = (r * 10 + (code - 48)) % 97;
    else if (code >= 65 && code <= 90) r = (r * 100 + (code - 55)) % 97;
    else return -1;
  }
  return r;
}

function formatRaw(raw: string): string {
  return raw.replace(/(.{4})(?=.)/g, "$1 ");
}

/** Paper format, groups of four with regular spaces: "DE89 3704 0044 0532 0130 00". */
export function formatIban(text: string): string {
  return formatRaw(normalizeIban(text));
}

/** The mask's display: groups of four, caret maps in raw space. */
export function ibanDisplay(raw: string): Display {
  return groupedDisplay(raw, IBAN_GROUP);
}

/**
 * The display mask for a STORED IBAN: "DE89 •••• 3000" — country + check
 * digits and the last four stay readable. Never elide the tail: the last four
 * are how a person recognises their own account.
 */
export function maskIbanDisplay(
  iban: string | null | undefined,
): string | null {
  if (!iban) return null;
  const clean = iban.replace(/[\s-]+/g, "").toUpperCase();
  if (clean.length <= 8) return clean;
  return `${clean.slice(0, 4)} •••• ${clean.slice(-4)}`;
}

// ---------------------------------------------------------------------------
// Position rules
// ---------------------------------------------------------------------------

/** Why a character cannot stand at a position, as data; `iban-messages` turns it into words. */
export type SlotIssue =
  | { key: "notIbanChar"; c: string }
  | { key: "startLetters" }
  | { key: "noCountryLetter"; c: string }
  | { key: "countryTwoLetters"; first: string; near: string[] }
  | { key: "noCountry"; cc: string; near: string[] }
  | { key: "checkDigits" }
  | { key: "checkDigitsRange" }
  | { key: "digitHere"; cc: string }
  | { key: "letterHere"; cc: string }
  | { key: "tooLong"; cc: string; n: number }
  | { key: "extraChar" }
  | { key: "maxLength" };

const isDigit = (c: string) => c >= "0" && c <= "9";
const isLetter = (c: string) => c >= "A" && c <= "Z";

/** Issues that end a longer insert as a cut (said with `pasteCut`), not as a refusal. */
const CUT_ISSUES: ReadonlySet<SlotIssue["key"]> = new Set([
  "tooLong",
  "extraChar",
  "maxLength",
]);

/** Letters that stand for a digit in a copied or retyped IBAN (named, never repaired in v1). */
const LOOKALIKE: Readonly<Record<string, string>> = { O: "0", I: "1", L: "1" };
/** What a pasted or composed look-alike glyph is read as in a digit place: O, o = 0 and I, l = 1, nothing else (the paste is upper-cased before the mask sees it, so a lower-case l arrives as L). */
const READ_AS: Readonly<Record<string, string>> = { O: "0", o: "0", I: "1", l: "1", L: "1" };

/**
 * Can the upper-cased character `c` stand at raw index `at` of `raw` (the
 * value WITHOUT it)? Null when it can. Only the definition decides: the
 * country code, the check digits, the BBAN structure and the length.
 *
 * `overtype` is a head edit that replaces the character in the slot, key by
 * key (a selected „DE" typed over with „NL", a selected „89" with „91"): the
 * pair the keys form on the way (the „NE" between „DE" and „NL", the „99"
 * between „89" and „91") is not judged until the second key completes it.
 */
export function slotIssue(
  raw: string,
  at: number,
  c: string,
  overtype = false,
): SlotIssue | null {
  if (!isDigit(c) && !isLetter(c)) return { key: "notIbanChar", c };
  // A full value takes nothing more, wherever the caret is.
  const full = fullIssue(raw);
  if (full) return full;
  if (at === 0) {
    if (isDigit(c)) return { key: "startLetters" };
    if (!START_LETTERS.has(c)) return { key: "noCountryLetter", c };
    // A letter in FRONT of a value that already has a country makes a new
    // two-letter prefix („Q" before „DE89…" gives „QD"): that must be a country.
    const next = raw[0] ?? "";
    if (!overtype && isLetter(next) && !isIbanCountry(c + next))
      return { key: "noCountryLetter", c: c + next };
    return null;
  }
  if (at === 1) {
    const first = raw[0] ?? "";
    if (isDigit(c))
      return { key: "countryTwoLetters", first, near: nearestCountries(first) };
    const cc = first + c;
    return isIbanCountry(cc)
      ? null
      : { key: "noCountry", cc, near: nearestCountries(cc) };
  }
  const cc = raw.slice(0, 2);
  if (at === 2 || at === 3) {
    if (!isDigit(c)) return { key: "checkDigits" };
    // 00, 01 and 99 can never be check digits (98 − r for r in 0..96).
    const pair = at === 2 ? c + (raw[2] ?? "") : (raw[2] ?? "") + c;
    if (
      !(overtype && at === 2) &&
      pair.length === 2 &&
      (pair === "00" || pair === "01" || pair === "99")
    )
      return { key: "checkDigitsRange" };
    return null;
  }
  const slot = ibanSlots(cc)?.[at];
  if (slot === "n" && !isDigit(c)) return { key: "digitHere", cc };
  if (slot === "a" && !isLetter(c)) return { key: "letterHere", cc };
  return null;
}

/** The issue of adding anything to a value that already has its full length. */
function fullIssue(raw: string): SlotIssue | null {
  if (raw.length < 2) return null;
  const spec = ibanSpec(raw.slice(0, 2));
  const len = spec?.length ?? IBAN_MAX_LENGTH;
  if (raw.length < len) return null;
  if (!spec) return { key: "maxLength" };
  // Past the end with a failing checksum: a doubled character earlier is far
  // likelier than a wrong last one, so say that instead of "the last place".
  return mod97(raw) === 1 || raw.length > len
    ? { key: "tooLong", cc: spec.code, n: len }
    : { key: "extraChar" };
}

/** The first raw index whose character breaks the structure, or -1. */
export function ibanStructureError(raw: string): number {
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i] ?? "";
    const before = raw.slice(0, i);
    // Length is not structure here: a too-long value is reported by the verdict.
    const issue = slotIssue(before, i, c);
    if (
      issue &&
      issue.key !== "tooLong" &&
      issue.key !== "extraChar" &&
      issue.key !== "maxLength"
    )
      return i;
  }
  return -1;
}

export function slotIssueText(m: IbanMessages, issue: SlotIssue): string {
  switch (issue.key) {
    case "notIbanChar":
      return m.notIbanChar(issue.c);
    case "startLetters":
      return m.startLetters;
    case "noCountryLetter":
      return m.noCountryLetter(issue.c);
    case "countryTwoLetters":
      return m.countryTwoLetters(issue.first, issue.near);
    case "noCountry":
      return m.noCountry(issue.cc, issue.near);
    case "checkDigits":
      return m.checkDigits;
    case "checkDigitsRange":
      return m.checkDigitsRange;
    case "digitHere":
      return m.digitHere(issue.cc);
    case "letterHere":
      return m.letterHere(issue.cc);
    case "tooLong":
      return m.tooLong(issue.cc, issue.n);
    case "extraChar":
      return m.extraChar;
    case "maxLength":
      return m.maxLength;
  }
}

// ---------------------------------------------------------------------------
// Paste normalisation
// ---------------------------------------------------------------------------

export type IbanPasteNote =
  | { key: "pasteCut"; n: number }
  | { key: "ocrFixed"; from: string; to: string }
  | { key: "bidiRemoved" };

export interface ParsedIbanText {
  /**
   * Upper-case A–Z0–9. Cut at the country's
   * length (with a `pasteCut` note) unless `cut: false`, which keeps glued
   * extra characters so a validator sees a value that is too long.
   */
  raw: string;
  notes: IbanPasteNote[];
  /** A BIC that followed the IBAN (`COBADEFFXXX`), dropped from `raw`. */
  pastedBic?: string;
}

const LABELS = [
  "IBAN-Nr.",
  "IBAN-Nr",
  "IBAN",
  "Kontonummer",
  "Konto-Nr.",
  "Konto",
  "Account",
];
// Two letters, then two digit-like glyphs (OCR confusions O/o, I/l), dictation spaces allowed.
const START_RE =
  /(?<![A-Za-z0-9])([A-Za-z]{2})[ .-]*([0-9OoIl])[ .-]*([0-9OoIl])/g;
// Every whitespace, line breaks included: an IBAN wrapped across lines by a PDF or a mail is one IBAN.
const SEPARATOR_RE = /^[\s.\-/]+/;
const CHUNK_RE = /^[A-Za-z0-9]+/;
/** Text after an IBAN, not part of it: three or more letters and no digit. */
const isWord = (chunk: string) => /^[A-Za-z]{3,}$/.test(chunk);
const OCR_DIGIT: Record<string, string> = { O: "0", o: "0", I: "1", l: "1" };

/**
 * Turn pasted, dictated or autofilled text into raw IBAN characters, with
 * what changed on the way. Order matters: base clean-up,
 * labels, the first IBAN-shaped run, separators, OCR repair on the original
 * glyphs (only with `ocr`, only where the structure demands a digit),
 * upper-case, cut at the country's length, a trailing BIC. A bare country
 * code stays (the field's prefill); `normalizeIban` turns it into "".
 */
export function parseIbanText(
  text: string,
  opts: { ocr?: boolean; cut?: boolean } = {},
): ParsedIbanText {
  const notes: IbanPasteNote[] = [];
  const base = baseNormalize(text);
  if (base.bidi) notes.push({ key: "bidiRemoved" });
  const t = stripLabel(base.text, LABELS);

  // Prefer a run that starts with a registry country; else the first IBAN-shaped one.
  let start = -1;
  for (const m of t.matchAll(START_RE)) {
    if (isIbanCountry((m[1] ?? "").toUpperCase())) {
      start = m.index ?? -1;
      break;
    }
    if (start < 0) start = m.index ?? -1;
  }
  if (start < 0) {
    // No country in sight (a bare body, a typo'd code, a word typed into the
    // middle): the separators go; anything else stays, so the mask refuses
    // it BY NAME. „3#3" from a keyboard's whole word lost its „#" with no
    // sentence: never silently.
    const raw = t
      .replace(/[\s\-./_]/g, "")
      .toUpperCase()
      .slice(0, IBAN_MAX_LENGTH);
    return { raw, notes };
  }

  const cc = t.slice(start, start + 2).toUpperCase();
  const slots = ibanSlots(cc);
  const len = ibanSpec(cc)?.length ?? IBAN_MAX_LENGTH;
  const slotAt = (i: number): Slot | "" =>
    i < 2 ? "a" : i < 4 ? "n" : ((slots?.[i] as Slot | undefined) ?? "c");
  // Can a chunk starting with `ch` continue the IBAN at a `slot`? A run of
  // digits with OCR look-alikes ("O532") counts as digits here, so the chunk
  // joins and the look-alike is either repaired (`ocr`) or refused by name.
  const joins = (chunk: string, slot: Slot | "") => {
    const ch = chunk[0] ?? "";
    if (slot === "n") return isDigit(ch) || /^[0-9OoIl]+$/.test(chunk);
    if (slot === "a") return /[A-Za-z]/.test(ch);
    return /[A-Za-z0-9]/.test(ch);
  };

  let raw = "";
  let rest = t.slice(start);
  while (rest.length && raw.length < len) {
    const chunk = CHUNK_RE.exec(rest)?.[0];
    if (!chunk) break;
    // A chunk after the check digits that cannot stand where it would land
    // ends the IBAN only when it is a WORD ("… 0130 00 danke"). A group with
    // a stray letter ("DE89 3704 0044 X532 …") joins, so the mask refuses the
    // whole paste and names the letter instead of placing half an IBAN.
    // Country and check digits may be spread over chunks ("DE 89 3704").
    if (raw.length >= 4 && !joins(chunk, slotAt(raw.length)) && isWord(chunk))
      break;
    let used = 0;
    for (const ch of chunk) {
      if (raw.length >= len && opts.cut !== false) break;
      let out = ch;
      if (opts.ocr && slotAt(raw.length) === "n" && !isDigit(ch) && ch in OCR_DIGIT) {
        out = OCR_DIGIT[ch] ?? ch;
        notes.push({ key: "ocrFixed", from: ch, to: out });
      }
      raw += out.toUpperCase();
      used++;
    }
    rest = rest.slice(chunk.length);
    if (used < chunk.length) {
      // More IBAN characters glued to the last group than the country has.
      notes.push({ key: "pasteCut", n: len });
      break;
    }
    const sep = SEPARATOR_RE.exec(rest)?.[0];
    if (!sep) {
      // A stray symbol INSIDE the IBAN („05*2 0130"): kept, so the mask
      // refuses the whole paste and names it, never half an IBAN placed
      // in silence.
      // Glued on both sides and followed by more of the number, never a word.
      const stray = /^([^A-Za-z0-9\s])(?=([A-Za-z0-9]+))/.exec(rest);
      if (!stray || raw.length >= len || isWord(stray[2] ?? "")) break;
      raw += stray[1];
      rest = rest.slice(1);
      continue;
    }
    rest = rest.slice(sep.length);
  }
  // Full, and all that follows is more digit groups („… 0130 00 123"):
  // the tail was dropped, so say so, as for a glued one. A word („… 00 danke", a bank name) or an amount („12,50 €")
  // after it is text, and ends the IBAN in silence.
  if (
    raw.length >= len &&
    opts.cut !== false &&
    !notes.some((n) => n.key === "pasteCut") &&
    /^\d+(?:[\s\-/]+\d+)*\s*$/.test(rest)
  )
    notes.push({ key: "pasteCut", n: len });

  const bic = findBic(rest, cc);
  const out: ParsedIbanText = { raw, notes };
  if (bic) out.pastedBic = bic;
  return out;
}

const BIC_RE =
  /(?:^|[^A-Za-z0-9])(BIC|SWIFT)?[\s:.-]*([A-Za-z]{4}[A-Za-z]{2}[A-Za-z0-9]{2}(?:[A-Za-z0-9]{3})?)(?![A-Za-z0-9])/;

/** A BIC after the IBAN: labelled ("BIC: …"), or upper-case and of the IBAN's country. */
function findBic(rest: string, cc: string): string | undefined {
  const m = BIC_RE.exec(rest);
  if (!m) return undefined;
  const bic = m[2] ?? "";
  const labelled = !!m[1];
  if (labelled) return bic.toUpperCase();
  if (bic === bic.toUpperCase() && bic.slice(4, 6) === cc) return bic;
  return undefined;
}

/**
 * The server's and the field's one normaliser: text → raw IBAN (upper-case
 * A–Z0–9, no separators, labels or surrounding words). A bare country code is
 * empty: an untouched prefill must never post as a value.
 * Never cuts: characters glued past the country's length stay, so the
 * value fails validation instead of silently becoming a shorter IBAN.
 */
export function normalizeIban(text: string): string {
  if (typeof text !== "string") return "";
  const raw = parseIbanText(text, { cut: false }).raw;
  return /^[A-Z]{2}$/.test(raw) ? "" : raw;
}

/**
 * Is `iban` exactly one valid IBAN of a registry country (and, with
 * `countries`, of an allowed one)? Strict: separators, case and a leading
 * label are forgiven, anything else in the text is not. Structure, length,
 * check-digit range and mod-97.
 *
 * Returns false until the lazy registry is loaded: outside an IbanField
 * (a server, your own validator) `await loadIbanRegistry()` first
 * (idempotent); `ibanRegistryReady()` tells whether it is there.
 */
export function validateIban(
  iban: string,
  opts: { countries?: readonly string[] } = {},
): boolean {
  if (typeof iban !== "string") return false;
  const raw = stripLabel(baseNormalize(iban).text, LABELS)
    .replace(/[\s.-]+/g, "")
    .toUpperCase();
  if (!/^[A-Z0-9]+$/.test(raw)) return false;
  const spec = ibanSpec(raw.slice(0, 2));
  if (!spec || raw.length !== spec.length) return false;
  if (opts.countries && !opts.countries.includes(spec.code)) return false;
  if (ibanStructureError(raw) >= 0) return false;
  return mod97(raw) === 1;
}

export type IbanVerdict =
  | "empty"
  | "partial"
  | "valid"
  | "unusual"
  | "invalid"
  | "malformed";

/** What a bank-code resolver has said so far. */
export type BankLookup =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "found"; name: string; bic?: string }
  | { status: "unknown" }
  | { status: "unsupported" }
  | { status: "error" };

/** Why the verdict is what it is, as data for the line. */
export type IbanReason =
  | { key: "short"; left: number; cc: string; n: number }
  | { key: "checksum" }
  | { key: "checksumBank"; bankCode: string; groups: number[] }
  | { key: "unknownBank" }
  | { key: "countryNotAllowed"; cc: string }
  | {
    key: "malformed";
    cc: string;
    at: number;
    group: number;
    /** What the slot wanted (the same issue typing would have named), and the character. */
    issue?: SlotIssue["key"];
    c?: string;
  }
  | { key: "noCountryStart" }
  | { key: "tooLong"; cc: string; n: number };

export interface IbanParsed {
  country: string;
  check: string;
  bban: string;
  bankCode: string | null;
  bank: { name: string; bic?: string } | null;
  pastedBic?: string;
  /** A Verification of Payee doubt the field showed (never blocks). */
  payee?: "close" | "no-match";
}

export interface IbanStatus {
  verdict: IbanVerdict;
  /** Country code once two registry letters stand, else null. */
  country: string | null;
  /** The country's length, or null before it is known. */
  length: number | null;
  /** Places still to type (null before a country is known). */
  left: number | null;
  /** 0..1, typed / (length − supplied). Honest: a supplied country counts 0. */
  progress: number;
  /** Mod-97 at full length: true/false; null before. */
  checksumOk: boolean | null;
  bankCode: string | null;
  reason: IbanReason | null;
  parsed: IbanParsed | null;
}

export interface IbanVerdictOptions {
  /** Policy: allowed countries. Verdict only, never refuses a key. Default: every registry country. */
  countries?: readonly string[];
  /** How many leading characters the field supplied (an adopted ghost or a prefill): 0 or 2. */
  supplied?: number;
  bank?: BankLookup;
}

/**
 * The pure verdict of a raw value. `valid` never waits for
 * the bank lookup: a pending resolver counts as valid, the name fades in later.
 */
export function ibanVerdict(
  raw: string,
  opts: IbanVerdictOptions = {},
): IbanStatus {
  const supplied = Math.max(0, Math.min(opts.supplied ?? 0, raw.length));
  const bank = opts.bank ?? { status: "idle" };
  const cc = raw.length >= 2 ? raw.slice(0, 2) : null;
  const spec = cc ? ibanSpec(cc) : null;
  const length = spec?.length ?? null;
  const need = (length ?? IBAN_ASSUMED_LENGTH) - supplied;
  const typed = raw.length - supplied;
  const progress = typed <= 0 ? 0 : Math.max(0, Math.min(1, typed / need));
  const bankCode = ibanBankCode(raw);
  const base = {
    country: spec ? spec.code : null,
    length,
    left: length === null ? null : Math.max(0, length - raw.length),
    progress,
    checksumOk: null as boolean | null,
    bankCode,
    reason: null as IbanReason | null,
    parsed: null as IbanParsed | null,
  };

  if (raw.length === 0 || typed <= 0)
    return { ...base, verdict: "empty", progress: 0 };

  const bad = ibanStructureError(raw);
  // Not even a country at the start: say that, not a group „of 89".
  if (bad >= 0 && !(raw.length >= 2 && /^[A-Z]{2}/.test(raw) && spec)) {
    return {
      ...base,
      verdict: "malformed",
      reason: { key: "noCountryStart" },
    };
  }
  if (bad >= 0) {
    return {
      ...base,
      verdict: "malformed",
      reason: {
        key: "malformed",
        cc: cc ?? "",
        at: bad,
        group: Math.floor(bad / IBAN_GROUP),
        // The issue typing would have named at that place, so a stored value
        // says the same as a typed one (a stored „DE00 …" said „Gruppe 1
        // hat ein Zeichen…" where typing says the check-digit range).
        issue: slotIssue(raw.slice(0, bad), bad, raw[bad] ?? "")?.key,
        c: raw[bad],
      },
    };
  }
  if (!spec || length === null) return { ...base, verdict: "partial" };
  if (opts.countries && !opts.countries.includes(spec.code)) {
    return {
      ...base,
      verdict: "invalid",
      reason: { key: "countryNotAllowed", cc: spec.code },
    };
  }
  if (raw.length < length) {
    return {
      ...base,
      verdict: "partial",
      reason: {
        key: "short",
        left: length - raw.length,
        cc: spec.code,
        n: length,
      },
    };
  }
  if (raw.length > length) {
    return {
      ...base,
      verdict: "malformed",
      progress: 1,
      reason: { key: "tooLong", cc: spec.code, n: length },
    };
  }

  const ok = mod97(raw) === 1;
  const found =
    bank.status === "found"
      ? { name: bank.name, ...(bank.bic ? { bic: bank.bic } : {}) }
      : null;
  const parsed: IbanParsed = {
    country: spec.code,
    check: raw.slice(2, 4),
    bban: raw.slice(4),
    bankCode,
    bank: found,
  };
  if (!ok) {
    const reason: IbanReason =
      bank.status === "unknown" && bankCode
        ? { key: "checksumBank", bankCode, groups: ibanBankGroups(spec.code) }
        : { key: "checksum" };
    return { ...base, verdict: "invalid", checksumOk: false, reason };
  }
  if (bank.status === "unknown") {
    return {
      ...base,
      verdict: "unusual",
      checksumOk: true,
      reason: { key: "unknownBank" },
      parsed,
    };
  }
  return { ...base, verdict: "valid", checksumOk: true, parsed };
}

/**
 * The ONE charge helper (three rows) for `<Button charge>`:
 * the honest progress while partial (the Button applies its own 90 % cap, so
 * a partial value never looks solid), 0 when a complete value fails or its
 * country is not allowed (the button drains to the gated look), 1 when valid.
 * A value with a question beside it stays just under full: the action works,
 * but it does not celebrate next to the „?": `unusual` (bank unknown) and a Verification of Payee doubt (`parsed.payee`).
 * Takes the pure `ibanVerdict` or the field's `onstate` alike.
 */
/**
 * what the action shows beside a value with a
 * question (bank unknown, a payee doubt). `hold` (as built, recommended): a wash held just short of full that never completes, the action works but does not
 * celebrate. `full`: the completion, the doubt lives only in the field's „?".
 * `drain`: the gated look, as for a value that cannot go.
 */
export type IbanDoubtCharge = "hold" | "full" | "drain";
export const IBAN_DOUBT_LOOK: IbanDoubtCharge = "hold";

export function ibanCharge(
  s:
    | {
        verdict: IbanVerdict;
        progress: number;
        parsed?: Pick<IbanParsed, "payee"> | null;
        /** The field showed a problem the person asked for (leave, submit). */
        asked?: "leave" | "submit" | null;
      }
    | null
    | undefined,
  doubt: IbanDoubtCharge = IBAN_DOUBT_LOOK,
): number {
  if (!s) return 0;
  const doubtful = doubt === "full" ? 1 : doubt === "drain" ? 0 : IBAN_DOUBT_CHARGE;
  if (s.verdict === "unusual") return doubtful;
  if (s.verdict === "valid") return s.parsed?.payee ? doubtful : 1;
  // A countdown the field has SHOWN as a problem (leave, submit): the action
  // drains, it never charges beside a red field.
  if (s.verdict === "partial" && s.asked) return 0;
  if (s.verdict === "partial")
    return Number.isNaN(s.progress) ? 0 : Math.max(0, Math.min(1, s.progress));
  return 0;
}

/** The charge of a valid IBAN with a payee doubt: a wash just short of full, never the completion. */
export const IBAN_DOUBT_CHARGE = 0.99;

/** The sentence for a verdict's reason, in the resolved pack. */
export function reasonText(m: IbanMessages, r: IbanReason): string {
  switch (r.key) {
    case "short":
      return m.short(r.left, r.cc, r.n);
    case "checksum":
      return m.checksum;
    case "checksumBank":
      return m.checksumBank(r.bankCode, r.groups);
    case "unknownBank":
      return m.unknownBank;
    case "countryNotAllowed":
      return m.countryNotAllowed(r.cc);
    case "malformed": {
      const lookalike = r.c ? LOOKALIKE[r.c.toUpperCase()] : undefined;
      if (r.issue === "checkDigits")
        return lookalike && r.c ? m.checkDigitsLookalike(lookalike, r.c) : m.checkDigits;
      if (r.issue === "checkDigitsRange") return m.checkDigitsRange;
      if (r.issue === "digitHere" && r.c)
        return lookalike
          ? m.malformedLookalike(r.group, r.c, lookalike)
          : m.malformedChar(r.cc, r.group, r.c);
      return m.malformed(r.cc, r.group);
    }
    case "noCountryStart":
      return m.noCountryStart;
    case "tooLong":
      return m.tooLong(r.cc, r.n);
  }
}

/**
 * The progress line while typing (rank 6/5): the countdown, the bank
 * countdown once a name is known, the bank name (or „Passt.") when valid.
 * Null when there is nothing to count yet.
 */
export function ibanLine(
  m: IbanMessages,
  s: IbanStatus,
  bankName?: string | null,
): string | null {
  if (!s.country || s.length === null) return null;
  if (s.verdict === "valid" || s.verdict === "unusual")
    return m.valid(bankName ?? null);
  if (s.verdict !== "partial" && s.verdict !== "empty") return null;
  const left = s.left ?? 0;
  return bankName
    ? m.bankCountdown(bankName, left)
    : m.countdown(s.country, left);
}

// ---------------------------------------------------------------------------
// The mask
// ---------------------------------------------------------------------------

export interface IbanMaskOptions {
  /** The assumed country: a structural ghost or a prefill. */
  defaultCountry?: string | null;
  countryMode?: "ghost" | "prefill";
  /** The resolved message pack, or a getter when it can change (locale). */
  messages?: IbanMessages | (() => IbanMessages);
  /** OCR repair of O/o → 0 and I/l → 1 on paste, where a digit must stand (later scope). */
  ocr?: boolean;
  /**
   * The mask supplied the assumed country (a first digit adopted it). Called
   * inside the edit, before the value is validated, so progress can leave
   * the supplied letters out from the first digit on.
   */
  onadopt?: (cc: string) => void;
  /**
   * A paste or composition had look-alike letters (O, I, l) in digit places
   * and the mask read them AS the digits. Called with the resulting raw
   * value, only when the edit went through, and the raw indices of the
   * characters that were read (the field underlines them); the field marks
   * that value unusual (a „?") until it is edited.
   */
  onread?: (raw: string, text: string, at: number[]) => void;
  /** A letter over a bare country code started a new country. */
  onrestart?: () => void;
  /**
   * May a letter over the bare country code `raw` start a new country? Only
   * for a country the person did not type: an untouched prefill, an adopted
   * ghost, or a selection over the whole value or body (the field knows,
   * the pure mask cannot). Default: never, so a typed „DE" + „O" is a
   * check-digit refusal, not a lost country.
   */
  restart?: (raw: string) => boolean;
}

/**
 * Keys of the notes and refusals the mask emits (`iban.<SlotIssue key>` for
 * refusals). The field reacts to some: an adoption is said once, an extra
 * character with a failing checksum shows the checksum problem at once.
 */
export const IBAN_KEYS = {
  adopted: "iban.adopted",
  extraChar: "iban.extraChar",
  pasteCut: "iban.pasteCut",
  ocrFixed: "iban.ocrFixed",
} as const;

/**
 * The IBAN mask for the smart-field engine: structural, grouped in fours,
 * refusal by position, ghost adoption, letter restart, paste replace rules.
 */
/**
 * The stand-in an IbanField runs for the moment before the registry has
 * loaded (a few milliseconds after mount, from our own origin): upper-case
 * letters and digits in groups of four, up to ISO 13616's 34, and nothing
 * else refused, so no keystroke a registry would allow is ever turned away.
 * The real mask takes over on the same text the moment the table is there.
 */
const pendingRaw = (text: string, room: number) =>
  baseNormalize(text)
    .text.toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, Math.max(0, room));

export function ibanPendingMask(): Mask {
  return defineMask({
    mode: "structural",
    normalize: (text) => ({ raw: pendingRaw(text, IBAN_MAX_LENGTH), notes: [] }),
    accept: (raw, _at, chars) => ({
      insert: pendingRaw(chars, IBAN_MAX_LENGTH - raw.length),
      refused: null,
    }),
    display: ibanDisplay,
  });
}

export function ibanMask(opts: IbanMaskOptions = {}): Mask {
  const msgs = (): IbanMessages =>
    typeof opts.messages === "function"
      ? opts.messages()
      : (opts.messages ?? ibanMessagesEn);
  // The assumed country a first digit on an EMPTY field adopts: the ghost,
  // and the prefill once the person deleted it, so a
  // number pad never meets „Eine IBAN beginnt mit dem Länderkürzel".
  // Read per edit, not once: a mask built before the registry loaded still
  // adopts its country once the table is there.
  const assumed = () =>
    opts.defaultCountry && isIbanCountry(opts.defaultCountry)
      ? opts.defaultCountry
      : null;

  const refusal = (issue: SlotIssue, glyph: string, at: number): Refusal => {
    const digit = LOOKALIKE[glyph.toUpperCase()];
    // A look-alike letter where a digit must stand gets the digit offered.
    const text =
      digit && (issue.key === "checkDigits" || issue.key === "checkDigitsRange")
        ? msgs().checkDigitsLookalike(digit, glyph)
        : digit && issue.key === "digitHere"
          ? msgs().digitHereLookalike(issue.cc, digit, glyph)
          : slotIssueText(msgs(), issue);
    return { key: `iban.${issue.key}`, text, glyph, at };
  };

  /**
   * Run `chars` through the position rules from `at`. Typing (one char)
   * stops at the first refusal. A longer insert also STOPS at a refused
   * character (it never skips one: a dropped character shifts every later
   * digit into a different account) and reports it with its issue, so
   * `accept` can keep the previous value for a paste or the prefix for a
   * composition. Running past the length is a cut, said with `pasteCut`.
   */
  function place(
    raw: string,
    at: number,
    chars: string,
    multi: boolean,
    skipRefused = false,
  ): Acceptance & { issue?: SlotIssue; issueAt?: number } {
    let cur = raw;
    let pos = at;
    let inserted = "";
    let refused: Refusal | null = null;
    let stopIssue: SlotIssue | undefined;
    let stopAt: number | undefined;
    const notes: Note[] = [];
    const reads: { from: string; to: string; at: number }[] = [];
    let adoptedNow = false;
    // A composed word (skipRefused): a character with no place is left out and
    // the valid tail is kept; the first one is named, the rest are counted.
    let skipped = 0;
    const list = graphemes(chars);
    for (let i = 0; i < list.length; i++) {
      const g = list[i] ?? "";
      const c = g.toUpperCase();
      // Structure people type themselves (a space between groups) is drawn anyway.
      if (/^[\s\-.]$/.test(g)) continue;
      // Ghost adoption: a first digit on an empty field takes the assumed country.
      const ghost = assumed();
      if (ghost && cur.length === 0 && pos === 0 && isDigit(c)) {
        cur = ghost;
        pos = ghost.length;
        adoptedNow = true;
        notes.push({ key: IBAN_KEYS.adopted, text: msgs().adopted(ghost) });
        opts.onadopt?.(ghost);
      }
      let issue = slotIssue(cur, pos, c);
      let ch = c;
      // Pasted or composed, a look-alike letter in a digit place is read AS
      // that digit: nothing shifts (a dropped character moves every later
      // digit into another account) and the line asks whether it is right.
      if (
        issue &&
        multi &&
        (issue.key === "digitHere" || issue.key === "checkDigits")
      ) {
        const d = READ_AS[g];
        if (d && !slotIssue(cur, pos, d)) {
          reads.push({ from: g, to: d, at: pos });
          ch = d;
          issue = null;
        }
      }
      if (issue) {
        const r = refusal(issue, g, pos);
        if (!multi)
          return adoptedNow
            ? replaceResult(cur, pos, notes, r)
            : { insert: "", refused: r, notes };
        if (CUT_ISSUES.has(issue.key)) {
          refused = r;
          const leftover = list
            .slice(i)
            .filter((x) => /^[A-Za-z0-9]$/.test(x)).length;
          if (leftover > 0 && issue.key !== "maxLength") {
            const n = ibanSpec(cur.slice(0, 2))?.length ?? IBAN_MAX_LENGTH;
            notes.push({ key: IBAN_KEYS.pasteCut, text: msgs().pasteCut(n) });
          }
          break;
        }
        if (skipRefused) {
          skipped++;
          if (!refused) {
            const m = msgs();
            const text =
              issue.key === "digitHere"
                ? m.composedRefused(issue.cc, g)
                : m.removed(g);
            refused = { ...r, text };
          }
          continue;
        }
        refused = r;
        stopIssue = issue;
        stopAt = pos;
        break;
      }
      cur = cur.slice(0, pos) + ch + cur.slice(pos);
      pos++;
      inserted += ch;
    }
    if (reads.length && !stopIssue) {
      const m = msgs();
      const only = reads.length === 1 ? reads[0] : undefined;
      const text = only
        ? m.ocrFixed(only.from, only.to)
        : m.ocrFixedMany(reads.length);
      notes.push({ key: IBAN_KEYS.ocrFixed, text });
      opts.onread?.(
        cur,
        text,
        reads.map((x) => x.at),
      );
    }
    if (skipped && refused) refused = { ...refused, more: skipped > 1 ? skipped - 1 : undefined };
    // Said as a whole-value rewrite, so the engine's own tail loop never runs on top.
    if (skipped) return replaceResult(cur, pos, notes, refused);
    const out = adoptedNow
      ? replaceResult(cur, pos, notes, refused)
      : { insert: inserted, refused, notes };
    return stopIssue ? { ...out, issue: stopIssue, issueAt: stopAt } : out;
  }

  /**
   * A paste (or dictation, a text replacement) that hit a character which can
   * never stand where it would land changes NOTHING: the previous value
   * stays and the line says what is wrong with the pasted text. Half an
   * IBAN, or one with a character missing, is never placed.
   */
  function refusePaste(
    pasted: string,
    issue: SlotIssue,
    r: Refusal,
  ): Acceptance {
    const m = msgs();
    const ibanShaped = /^[A-Z]{2}\d\d/.test(pasted);
    const group = Math.floor(r.at / IBAN_GROUP) + 1;
    let text: string;
    if (/KTO|KONTO|BLZ|BANKLEITZAHL/.test(pasted)) text = m.accountAndBlz;
    else if (r.at < 2 && !ibanShaped) text = m.notIban;
    else if (r.at < 4) text = r.text;
    else if (issue.key === "digitHere") text = m.letterInDigits(r.glyph, group);
    else text = m.pasteRefused(r.glyph, group);
    // `keep`: the selection and the value stay as they were (foundation d80d1b23).
    return { insert: "", refused: { ...r, text }, notes: [], keep: true };
  }

  /**
   * After a longer insert stopped at a refused character: a paste changes
   * nothing (`refusePaste`); a composition end keeps what came before the
   * character and says where it stopped.
   */
  function finish(
    r: Acceptance & { issue?: SlotIssue },
    pasted: string,
    kind: EditKind,
  ): Acceptance {
    const { issue, ...out } = r;
    delete (out as { issueAt?: number }).issueAt;
    if (!issue || !out.refused) return out;
    if (kind !== "native") return refusePaste(pasted, issue, out.refused);
    const g = out.refused.glyph;
    const text =
      issue.key === "digitHere"
        ? msgs().composedRefused(issue.cc, g)
        : msgs().removed(g);
    return { ...out, refused: { ...out.refused, text } };
  }

  /** A typed or pasted replacement of a selection inside the head, remembered between acceptDelete and accept. */
  let headSelection: { raw: string; from: number; to: number; inc: string } | null = null;

  /** An insert of several characters into the head with a body behind it: refused whole. */
  function headKept(raw: string, at: number, chars: string): Acceptance {
    const m = msgs();
    return {
      insert: "",
      refused: {
        key: "iban.headKept",
        text: at < 2 ? m.headKeptCountry : m.headKeptCheck,
        glyph: graphemes(chars)[0] ?? "",
        at,
      },
      notes: [],
      keep: true,
    };
  }

  function replaceResult(
    raw: string,
    caret: number,
    notes: Note[],
    refused: Refusal | null,
  ): Acceptance {
    return { insert: "", refused, notes, replace: { raw, caret } };
  }

  return {
    mode: "structural",

    normalize(text) {
      const p = parseIbanText(text, { ocr: opts.ocr === true });
      const m = msgs();
      const notes: Note[] = p.notes.map((n) =>
        n.key === "pasteCut"
          ? { key: IBAN_KEYS.pasteCut, text: m.pasteCut(n.n) }
          : n.key === "ocrFixed"
            ? { key: IBAN_KEYS.ocrFixed, text: m.ocrFixed(n.from, n.to) }
            : { key: "bidiRemoved", text: m.bidiRemoved },
      );
      return { raw: p.raw, notes };
    },

    accept(raw, at, chars, kind: EditKind) {
      const sel = headSelection;
      headSelection = null;
      if (
        sel &&
        at === sel.from &&
        raw === sel.raw.slice(0, sel.from) + sel.raw.slice(sel.to)
      ) {
        // Overtype from the start of the selection; the rest of it stays.
        let cur = sel.raw;
        for (let k = 0; k < sel.inc.length; k++) {
          const idx = sel.from + k;
          const ch = sel.inc[k]!;
          const without = cur.slice(0, idx) + cur.slice(idx + 1);
          const issue = slotIssue(without, idx, ch, true);
          if (issue)
            return {
              insert: "",
              refused: refusal(issue, ch, idx),
              notes: [],
              keep: true,
            };
          cur = without.slice(0, idx) + ch + without.slice(idx);
        }
        return {
          insert: "",
          refused: null,
          notes: [],
          replace: { raw: cur, caret: sel.from + sel.inc.length },
        };
      }
      const multi = kind !== "type" || graphemes(chars).length > 1;
      const c = chars.toUpperCase();

      // A stored IBAN without its country code (data from before the rule,
      // kept as the server sent it) says „Am Anfang fehlt das
      // Länderkürzel, z. B. DE.". Letters typed or pasted in front of its
      // digits ARE that country: they are inserted, never typed over the
      // first digits (the positional head rule below assumes a country
      // already stands). „D" then „E", or „DE" at once, both give
      // „DE89…" from „89…".
      const lead = /^[A-Z]{0,2}/.exec(raw)![0].length;
      if (lead < 2 && at === lead && /^\d/.test(raw.slice(lead)) && /^[A-Z]+$/.test(c) && lead + c.length <= 2) {
        let head = raw.slice(0, lead);
        for (const ch of c) {
          const issue = slotIssue(head, head.length, ch);
          if (issue) return { insert: "", refused: refusal(issue, ch, head.length), notes: [], keep: true };
          head += ch;
        }
        const next = head + raw.slice(lead);
        return { insert: "", refused: null, notes: [], replace: { raw: next, caret: head.length } };
      }

      if (!multi) {
        // Letter restart: a letter over a SUPPLIED bare country starts a new
        // one (retyping a whole IBAN over an adopted or prefilled DE). A
        // country the person typed is theirs: the letter is refused below.
        if (/^[A-Z]{2}$/.test(raw) && isLetter(c) && opts.restart?.(raw)) {
          if (!START_LETTERS.has(c)) {
            return {
              insert: "",
              refused: refusal({ key: "noCountryLetter", c }, chars, at),
            };
          }
          opts.onrestart?.();
          return {
            insert: "",
            refused: null,
            replace: { raw: c, caret: 1 },
            notes: [],
          };
        }
        // A digit typed inside a bare country code (a click on the prefilled
        // D put the caret there) can only mean the body: it goes after it.
        if (/^[A-Z]{2}$/.test(raw) && at < 2 && isDigit(c)) {
          const r = place(raw, 2, chars, false);
          if (!r.insert) return r;
          const next = raw + r.insert;
          return {
            insert: "",
            refused: r.refused,
            notes: r.notes ?? [],
            replace: { raw: next, caret: next.length },
          };
        }
        // The head is positional: a letter at 0 or 1 OVERTYPES the
        // country letter, a digit at 2 or 3 overtypes a check digit; nothing is
        // inserted and the body never shifts into the head.
        if (at < 4 && raw.length > at) {
          const without = raw.slice(0, at) + raw.slice(at + 1);
          const issue = slotIssue(without, at, c, true);
          if (issue)
            return { insert: "", refused: refusal(issue, chars, at), notes: [] };
          const next = without.slice(0, at) + c + without.slice(at);
          return {
            insert: "",
            refused: null,
            notes: [],
            replace: { raw: next, caret: at + 1 },
          };
        }
        return place(raw, at, chars, false);
      }

      // A long run of digits with no country and no check digits is the BODY
      // of an IBAN (the part after them): adopting a country would rebuild
      // the person's numbers into another account. Into an
      // EMPTY field that holds from six digits: a pasted Kontonummer is no
      // IBAN either.
      if (
        (kind === "paste" || kind === "replace") &&
        ((/^[0-9]{18,}$/.test(c) && /^[A-Z]{2}$/.test(raw)) ||
          (/^[0-9]{6,}$/.test(c) && raw.length === 0))
      )
        return {
          insert: "",
          refused: {
            key: "iban.bodyOnly",
            text: msgs().bodyOnly,
            glyph: c[0] ?? "",
            at,
          },
          notes: [],
          keep: true,
        };

      // Replace rules: a complete IBAN replaces the whole
      // value whatever was selected; so does anything that starts with a
      // country when the value is empty or only a country code.
      const startsWithCountry =
        /^[A-Z]{2}/.test(c) && isIbanCountry(c.slice(0, 2));
      const baseIsCountryOnly = raw.length === 0 || /^[A-Z]{2}$/.test(raw);
      if (
        kind === "replace" ||
        (startsWithCountry && (c.length >= 15 || baseIsCountryOnly))
      ) {
        const r = finish(place("", 0, c, true, kind === "native"), c, kind);
        if (r.insert === "" && !r.replace && r.refused) return r;
        const next = r.replace ? r.replace.raw : r.insert;
        return {
          insert: "",
          refused: r.refused,
          notes: r.notes ?? [],
          replace: { raw: next, caret: next.length },
        };
      }
      // The head (country, check digits) is positional: nothing is inserted
      // into it and the body never moves into it.
      if (at < 4 && raw.length > at) return headKept(raw, at, chars);
      return finish(place(raw, at, chars, true, kind === "native"), c, kind);
    },

    // Country and check digits are positional: a delete that would pull the body
    // into them (anything from the head to before the end) is refused, unless
    // the whole value goes. Typing over a selection in the head
    // is allowed when it fits: the characters overtype from the start of the
    // selection (select „DE", type „A" then „T" gives „AT"), nothing shifts.
    acceptDelete(raw, from, to, incoming) {
      headSelection = null;
      if (from >= 4 || to >= raw.length) return null;
      if (incoming !== undefined) {
        const inc = incoming.toUpperCase().replace(/[^A-Z0-9]/g, "");
        // A whole IBAN pasted over a selection replaces the value (replace rules).
        if (/^[A-Z]{2}\d\d/.test(inc) && inc.length >= 15) return null;
        if (inc.length > 0 && from + inc.length <= 4) {
          headSelection = { raw, from, to, inc };
          return null;
        }
      }
      const m = msgs();
      return {
        key: "iban.headKept",
        text: from < 2 ? m.headKeptCountry : m.headKeptCheck,
        glyph: raw.slice(from, from + 1),
        at: from,
      };
    },

    display: ibanDisplay,

    limit(raw) {
      const spec = ibanSpec(raw.slice(0, 2));
      if (spec)
        return {
          max: spec.length,
          reason: msgs().tooLong(spec.code, spec.length),
        };
      return { max: IBAN_MAX_LENGTH, reason: msgs().maxLength };
    },

    settle: (raw) => raw,

    atRest(raw) {
      const spec = ibanSpec(raw.slice(0, 2));
      return !!spec && raw.length >= spec.length;
    },

    closure: () => "closed",
  };
}
