/**
 * PostcodeCity, the pure half of the PLZ.
 *
 * What a postcode IS per country, how pasted text becomes a postcode and maybe
 * a town („80331 München", „D-80331 München", „80331, München", a whole
 * address block), the structural mask the PLZ input runs on, its verdict, and
 * the town comparison the derivation needs.
 *
 * No DOM and no data: towns come from a `ResolvePostcode` the product passes
 * in (./resolver.ts), so the kit never ships a postcode table. The same module
 * runs on the server for no-JS posts (`parsePostcode`).
 *
 * A postcode is TEXT, never a number: `01067` keeps its zero.
 */
import {
  identityDisplay,
  type Acceptance,
  type Mask,
  type Note,
} from "../smart-field/edit-model.js";
import {
  baseNormalize,
  collapseSpaces,
  stripLabel,
} from "../smart-field/normalize-text.js";
import { smartFieldMessagesEn, type SmartFieldMessages } from "../smart-field/messages.js";
import type { PostcodeMessages } from "./messages.js";

export type PostcodeCountry = "DE" | "AT" | "CH";

export const POSTCODE_COUNTRIES: readonly PostcodeCountry[] = [
  "DE",
  "AT",
  "CH",
];

/** Digits per postcode. A new country adds a length here and an `{inLand}` phrase per pack. */
export const POSTCODE_LENGTH: Readonly<Record<PostcodeCountry, number>> = {
  DE: 5,
  AT: 4,
  CH: 4,
};

/** A country a postcode prefix can name: ours, and Liechtenstein (Swiss postcodes). */
export type PrefixCountry = PostcodeCountry | "LI";

/** The prefixes people and old letterheads put in front of a postcode („D-80331", „FL-9490"). */
const PREFIX_COUNTRY: Readonly<Record<string, PrefixCountry>> = {
  D: "DE",
  DE: "DE",
  A: "AT",
  AT: "AT",
  CH: "CH",
  FL: "LI",
  LI: "LI",
};

/**
 * A prefix that names another postal area than the field's. Liechtenstein
 * uses Swiss postcodes (9485–9498), so „FL-9490" belongs in a CH field.
 */
export function isForeignPrefix(
  prefix: PrefixCountry | null,
  country: PostcodeCountry,
): boolean {
  if (!prefix || prefix === country) return false;
  return !(prefix === "LI" && country === "CH");
}

/** Labels copied along with a postcode. */
const LABELS = ["PLZ", "Postleitzahl", "Postcode", "Postal code", "ZIP"];

/** A trailing country name after the town („80331 München, Deutschland"). */
const COUNTRY_TAIL =
  /[\s,;]+(?:Deutschland|Germany|BRD|Österreich|Oesterreich|Austria|Schweiz|Switzerland|Suisse|Svizzera|Liechtenstein)\.?$/i;

export function isPostcodeCountry(value: string): value is PostcodeCountry {
  return (POSTCODE_COUNTRIES as readonly string[]).includes(value);
}

/** Country names as people write them in a free-text Land field. */
const COUNTRY_NAMES: Readonly<Record<string, PostcodeCountry>> = {
  de: "DE",
  deu: "DE",
  deutschland: "DE",
  germany: "DE",
  "bundesrepublik deutschland": "DE",
  brd: "DE",
  at: "AT",
  aut: "AT",
  österreich: "AT",
  oesterreich: "AT",
  austria: "AT",
  ch: "CH",
  che: "CH",
  schweiz: "CH",
  switzerland: "CH",
  suisse: "CH",
  svizzera: "CH",
  // Liechtenstein's four-digit codes live in the Swiss table.
  liechtenstein: "CH",
  li: "CH",
};

/**
 * The PostcodeCity country for a free-text Land ("Deutschland", "Österreich",
 * "CH"): an empty Land is Germany (the form's default), anything else
 * PostcodeCity has no grammar for is null, and the form keeps plain inputs.
 */
export function postcodeCountryOf(
  land: string | null | undefined,
): PostcodeCountry | null {
  const key = (land ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (key === "") return "DE";
  return COUNTRY_NAMES[key] ?? null;
}

export function postcodeLength(country: PostcodeCountry): number {
  return POSTCODE_LENGTH[country];
}

/** The code is as long as a postcode of this country (the moment the lookup starts). */
export function isFullPostcode(raw: string, country: PostcodeCountry): boolean {
  return (
    raw.length === POSTCODE_LENGTH[country] &&
    /^\d+$/.test(raw) &&
    !hasImpossibleStart(raw, country)
  );
}

/**
 * A start no postcode of the country has: AT and CH run from 1000, DE has no
 * Leitregion 00 (01xxx–09xxx are Saxony, Saxony-Anhalt and Thuringia, so
 * Dresden's 01067 is fine). Says nothing about codes the data lacks; this is
 * about the shape alone.
 */
export function hasImpossibleStart(
  raw: string,
  country: PostcodeCountry,
): boolean {
  return country === "DE" ? raw.startsWith("00") : raw.startsWith("0");
}

// ---------------------------------------------------------------------------
// Paste: a whole line or block into the PLZ
// ---------------------------------------------------------------------------

export interface PostcodeLine {
  /** Digits only, at most the country's length. May be short ("1067"). */
  code: string;
  /** The town that followed the code, cleaned; null when the text had none. */
  town: string | null;
  /** A country prefix that stood before the code („D-", „A-", „CH-"), as written. */
  prefix: string | null;
  /** The country that prefix names. */
  prefixCountry: PrefixCountry | null;
  /** More digits than a postcode holds arrived; the rest was dropped. */
  cut: boolean;
  /**
   * Characters that are neither digits nor spacing stand inside the code
   * („80x331"). They are KEPT in `code`, so the mask refuses at the first one
   * and the digits never shift; the server reads it as `plzDigits`.
   */
  dropped: boolean;
  /** A letter that can only have meant a digit was read as one („8O331" → 80331). */
  confusable: { letter: string; digit: string } | null;
  /** Bidi controls were present and removed (normalize-text refuses them). */
  bidi: boolean;
}

/**
 * Split pasted text into a postcode and maybe a town.
 *
 * Recognised, after the shared clean-up (NFKC, invisible characters, Unicode
 * spaces and dashes): an optional label („PLZ:"), an optional country prefix
 * (`D-`/`DE-`/`A-`/`AT-`/`CH-`, with or without spaces round the dash), the
 * code, then an optional town after a space, a comma or nothing at all
 * („80331München"). In a multi-line address the LAST code followed by a town
 * wins („Musterstraße 12\n80331 München"), and a trailing country name is
 * dropped. A street number is never taken for a code: the town must follow it.
 */
export function splitPostcodeLine(
  text: string,
  country: PostcodeCountry,
): PostcodeLine {
  const len = POSTCODE_LENGTH[country];
  const base = baseNormalize(text);
  let t = collapseSpaces(base.text).trim().replace(COUNTRY_TAIL, "").trim();
  t = stripLabel(t, LABELS);

  // <prefix->? <3–6 digits> <sep>? <town>, anchored at the end, so in an
  // address block the line with the town is the one that matches.
  let line =
    /(?:^|[\s,;])(?:(D|DE|A|AT|CH|FL|LI)\s*-\s*)?([\dOoIl]{3,6})\s*[,;]?\s*(\p{L}[\p{L}\p{M}\s.'’()/-]+)$/iu.exec(
      t,
    );
  // An O or l inside the digit group is a repair only for a whole code with at
  // least one real digit („8O331 München"); otherwise it is not a code line.
  const group = line?.[2] ?? "";
  const groupRead = group.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");
  if (line && /[OoIl]/.test(group) && !(/\d/.test(group) && groupRead.length === len))
    line = null;
  let prefix: string | null = null;
  let digits: string;
  let town: string | null = null;
  let dropped = false;
  let confusable: PostcodeLine["confusable"] = null;
  if (line) {
    prefix = line[1] ?? null;
    digits = groupRead;
    if (/[OoIl]/.test(group)) {
      const letter = /[OoIl]/.exec(group)?.[0] ?? "O";
      confusable = { letter, digit: /[Oo]/.test(letter) ? "0" : "1" };
    }
    town = cleanTown(line[3] ?? "");
    // What stood before the matched line (a street, a name) is not part of
    // the postcode, so dropping it is not worth a note.
  } else {
    const pre = /^(D|DE|A|AT|CH|FL|LI)\s*-\s*(?=\d)/i.exec(t);
    if (pre) {
      prefix = pre[1] ?? null;
      t = t.slice(pre[0].length);
    }
    // Spaces inside a code are layout („80 331"), punctuation round it is
    // noise. Anything else is kept where it stands: dropping it would shift
    // the digits into a code nobody pasted („8x331" must not become 8331).
    const core = t
      .replace(/\s+/g, "")
      .replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
    const read = core.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");
    if (/^\d*$/.test(core)) digits = core;
    else if (/\d/.test(core) && /^\d+$/.test(read) && read.length === len) {
      // A whole code with an O for a 0 or an l for a 1 (OCR, a sloppy hand):
      // only one reading is possible, so it is taken, and said.
      digits = read;
      const letter = /[OoIl]/.exec(core)?.[0] ?? "O";
      confusable = { letter, digit: /[Oo]/.test(letter) ? "0" : "1" };
    } else {
      digits = core;
      dropped = true;
    }
  }
  const prefixKey = prefix?.toUpperCase() ?? null;
  const cut = /^\d+$/.test(digits) && digits.length > len;
  return {
    code: digits.slice(0, len),
    town: town || null,
    prefix: prefixKey,
    prefixCountry: prefixKey ? (PREFIX_COUNTRY[prefixKey] ?? null) : null,
    cut,
    dropped,
    confusable,
    bidi: base.bidi,
  };
}

/** Trim, collapse spaces, drop trailing separators; keep dots („Weiden i.d.OPf."). */
export function cleanTown(text: string): string {
  return collapseSpaces(text)
    .trim()
    .replace(/[\s,;:-]+$/u, "")
    .trim();
}

// ---------------------------------------------------------------------------
// The PLZ mask (structural binding)
// ---------------------------------------------------------------------------

/**
 * A note that carries the town of a pasted line. The component takes the town
 * into the Ort (as the person's own value) and does NOT show the note on the
 * PLZ line: the Ort's flash and announcement say it.
 */
export interface CityFromPasteNote extends Note {
  key: "cityFromPaste";
  town: string;
  /** The code that came with it: the town is taken only if this code went in. */
  code: string;
}

/*
 * A paste the PLZ cannot take whole is refused whole (Acceptance.keep): the
 * value and the selection stay, the line says why. `normalize` may only say
 * what the text IS, so it hands these verdicts to `accept` as markers that no
 * person can type or paste (control characters are removed before).
 */
const FOREIGN = "\u0001";
const TOO_LONG = "\u0002";

export function isCityFromPaste(note: Note): note is CityFromPasteNote {
  return note.key === "cityFromPaste" && "town" in note;
}

/**
 * The PLZ mask: digits only, the country's length as a hard ceiling, display
 * = raw (no separators), a closed value that is at rest when complete.
 * Letters and spaces are refused with the country's sentence; a sixth digit
 * hits the limit with its own. A pasted whole code replaces the value.
 */
export function postcodeMask(
  country: PostcodeCountry,
  messages: PostcodeMessages,
  shared: Pick<SmartFieldMessages, "bidiRemoved"> = smartFieldMessagesEn,
): Mask {
  const len = POSTCODE_LENGTH[country];
  return {
    mode: "structural",
    normalize(text) {
      const line = splitPostcodeLine(text, country);
      const notes: Note[] = [];
      if (line.bidi) notes.push({ key: "bidi", text: shared.bidiRemoved });
      // Another country's code is not repaired into ours, and more digits
      // than a PLZ has are not cut into a code nobody pasted: refused whole.
      if (isForeignPrefix(line.prefixCountry, country))
        return { raw: FOREIGN + line.prefixCountry, notes };
      if (line.cut) return { raw: TOO_LONG, notes };
      if (line.town && !line.dropped) {
        const note: CityFromPasteNote = {
          key: "cityFromPaste",
          text: messages.cityFilled(line.town),
          town: line.town,
          code: line.code,
        };
        notes.push(note);
      }
      if (line.confusable)
        notes.push({
          key: "plzConfusable",
          text: messages.plzConfusable(
            line.confusable.letter,
            line.confusable.digit,
          ),
        });
      // Kept letters („80x331") are refused whole by `accept` with plzDigits.
      return { raw: line.code, notes };
    },
    accept(raw, at, chars, kind): Acceptance {
      if (kind !== "type") {
        // A paste, a drop, dictation: it goes in whole or not at all.
        const refuse = (key: string, text: string, glyph: string): Acceptance => ({
          insert: "",
          refused: { key, text, glyph, at },
          keep: true,
        });
        if (chars.startsWith(FOREIGN)) {
          const from = chars.slice(1);
          return refuse(
            "plzOtherCountry",
            messages.plzOtherCountry(
              isPostcodeCountry(from) || from === "LI" ? from : country,
              country,
            ),
            "",
          );
        }
        if (chars === TOO_LONG || raw.length + chars.length > len)
          return chars.length >= len && /^\d+$/.test(chars) && chars.length === len
            ? { insert: "", refused: null, replace: { raw: chars, caret: len } }
            : refuse("limit", messages.plzTooLong(len), "");
        const bad = /\D/.exec(chars);
        if (bad) return refuse("plzDigits", messages.plzDigits(country), bad[0]);
        return { insert: chars, refused: null };
      }
      let insert = "";
      for (const ch of chars) {
        if (/^\d$/.test(ch)) {
          // The head this digit lands behind: it may not make a start no
          // postcode has (AT/CH „0", DE „00"). Refused where it is typed.
          if (
            ch === "0" &&
            hasImpossibleStart(`${raw.slice(0, at)}${insert}0`, country) &&
            `${raw.slice(0, at)}${insert}`.length < 2
          )
            return {
              insert,
              refused: {
                key: "plzLeadingZero",
                text: messages.plzLeadingZero(country),
                glyph: ch,
                at: at + insert.length,
              },
            };
          insert += ch;
          continue;
        }
        return {
          insert,
          refused: {
            key: "plzDigits",
            text: messages.plzDigits(country),
            glyph: ch,
            at: at + insert.length,
          },
        };
      }
      return { insert, refused: null };
    },
    display: identityDisplay,
    limit: () => ({ max: len, reason: messages.plzTooLong(len) }),
    settle: (raw) => raw,
    atRest: (raw) => raw.length >= len,
    closure: () => "closed",
  };
}

/**
 * A space or comma typed after a complete PLZ means "on to the town". The
 * mask refuses it like any non-digit; a component MAY move focus to the Ort
 * instead (an explicit keystroke, so not a surprise context change). Pure
 * signal only; whether the kit wires it is a STEP 2 call.
 */
export function isAdvanceKey(
  raw: string,
  typed: string,
  country: PostcodeCountry,
): boolean {
  return isFullPostcode(raw, country) && (typed === " " || typed === ",");
}

// ---------------------------------------------------------------------------
// Verdicts and problems
// ---------------------------------------------------------------------------

export type PostcodeVerdict = "empty" | "partial" | "valid" | "unusual";

/**
 * `known`: what the data said about this exact code. `'unknown'` makes a
 * complete code `unusual` (never invalid: data never rejects a postcode);
 * anything else, including no resolver at all, leaves it `valid`.
 */
export function postcodeVerdict(
  raw: string,
  country: PostcodeCountry,
  known: "known" | "unknown" | "unchecked" = "unchecked",
): PostcodeVerdict {
  if (!raw) return "empty";
  // Not a postcode however many digits it has: a shown problem, never valid.
  if (hasImpossibleStart(raw, country)) return "partial";
  if (raw.length < POSTCODE_LENGTH[country]) return "partial";
  return known === "unknown" ? "unusual" : "valid";
}

/** Progress for the ring: digits typed / digits needed (reported, not used for charge). */
export function postcodeProgress(
  raw: string,
  country: PostcodeCountry,
): number {
  return Math.min(1, raw.length / POSTCODE_LENGTH[country]);
}

/** The sentence a partial PLZ shows on leave or submit; null when nothing is missing. */
export function postcodeProblem(
  raw: string,
  country: PostcodeCountry,
  messages: PostcodeMessages,
): { key: "plzShort" | "plzLeadingZero"; text: string } | null {
  const len = POSTCODE_LENGTH[country];
  if (hasImpossibleStart(raw, country))
    return { key: "plzLeadingZero", text: messages.plzLeadingZero(country) };
  if (!raw || raw.length >= len) return null;
  return { key: "plzShort", text: messages.plzShort(len - raw.length, len) };
}

/**
 * A German 4-digit value that is probably a postcode whose leading zero a
 * spreadsheet ate ("1067" → "01067"). Only Saxony, Saxony-Anhalt and
 * Thuringia start with 0, so this is a suggestion, never an automatic fix.
 * Not wired in v1; offered for the pasted-from-Excel case.
 */
export function lostLeadingZero(
  raw: string,
  country: PostcodeCountry,
): string | null {
  return country === "DE" && /^[1-9]\d{3}$/.test(raw) ? `0${raw}` : null;
}

// ---------------------------------------------------------------------------
// Server / no-JS
// ---------------------------------------------------------------------------

export type ParsedPostcode =
  | { ok: true; code: string; town: string | null }
  | {
      ok: false;
      issue:
        | "empty"
        | "plzShort"
        | "plzLeadingZero"
        | "plzTooLong"
        | "plzDigits"
        | "plzOtherCountry";
    };

/**
 * Parse a posted PLZ value (the canonical digits from JS, or whatever a no-JS
 * person typed). The same rules as the field; a trailing town is returned so
 * the server may use it when the Ort was left empty.
 */
export function parsePostcode(
  text: string,
  country: PostcodeCountry,
): ParsedPostcode {
  if (!baseNormalize(text).text) return { ok: false, issue: "empty" };
  const line = splitPostcodeLine(text, country);
  if (isForeignPrefix(line.prefixCountry, country))
    return { ok: false, issue: "plzOtherCountry" };
  if (line.cut) return { ok: false, issue: "plzTooLong" };
  if (line.dropped || line.bidi || !/^\d+$/.test(line.code))
    return { ok: false, issue: "plzDigits" };
  if (hasImpossibleStart(line.code, country))
    return { ok: false, issue: "plzLeadingZero" };
  if (line.code.length < POSTCODE_LENGTH[country])
    return { ok: false, issue: "plzShort" };
  return { ok: true, code: line.code, town: line.town };
}

// ---------------------------------------------------------------------------
// Towns: comparison without pedantry
// ---------------------------------------------------------------------------

/**
 * The comparison keys of a town name: lower case, punctuation as spaces, and
 * both German spellings of an umlaut („München" → "muenchen" and "munchen"),
 * so "Muenchen" and "Munchen" both agree with „München". ß → ss.
 */
export function townKeys(name: string): string[] {
  const base = collapseSpaces(
    name
      .normalize("NFC")
      .toLowerCase()
      .replace(/ß/g, "ss")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " "),
  ).trim();
  const expanded = base
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue");
  const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "");
  return [...new Set([plain(expanded), plain(base)])];
}

/**
 * Small words of a town's qualifier and their postal abbreviations
 * („Frankfurt a. M.", „Neustadt i. H.", „Halle a. d. Saale", „Weil a. Rhein",
 * „Rothenburg o. d. T."): they carry no identity, so they are left out when
 * two qualifiers are compared.
 */
const QUALIFIER_WORDS = new Set([
  "a", "am", "an", "d", "der", "die", "den", "dem", "des",
  "i", "in", "im", "b", "bei", "o", "ob", "u", "unter", "v", "vor", "auf",
]);
/** The first word's abbreviations („St. Ingbert" ~ „Sankt Ingbert"). */
const HEAD_WORDS: Readonly<Record<string, string>> = { st: "sankt" };

/**
 * Same place, the qualifier written the postal way: the first word agrees
 * and every remaining word of one is the start of the matching word of the
 * other („Frankfurt a. M." / „Frankfurt/Main" / „Frankfurt (Main)" ~
 * „Frankfurt am Main"; „Neustadt i. H." ~ „Neustadt in Holstein"; „Halle an
 * der Saale" ~ „Halle (Saale)"). Never „Frankfurt (Oder)" ~ „Frankfurt am Main".
 */
function sameQualified(x: string, y: string): boolean {
  const words = (k: string) => {
    const [head = "", ...rest] = k.split(" ");
    return { head: HEAD_WORDS[head] ?? head, rest: rest.filter((w) => !QUALIFIER_WORDS.has(w)) };
  };
  const a = words(x);
  const b = words(y);
  if (!a.head || a.head !== b.head || a.rest.length !== b.rest.length || !a.rest.length) return false;
  return a.rest.every((w, i) => {
    const v = b.rest[i] ?? "";
    return v.startsWith(w) || w.startsWith(v);
  });
}

/**
 * The person's town and the data's town name the same place: equal keys,
 * one is the other plus more words („Frankfurt" ~ „Frankfurt am Main",
 * „Halle" ~ „Halle (Saale)"), or the qualifier is written the postal way
 * (`sameQualified`). Case, umlaut spelling and punctuation never make a
 * mismatch.
 */
export function sameTown(a: string, b: string): boolean {
  const ka = townKeys(a);
  const kb = townKeys(b);
  if (!ka[0] || !kb[0]) return false;
  return ka.some((x) =>
    kb.some(
      (y) =>
        x === y ||
        y.startsWith(`${x} `) ||
        x.startsWith(`${y} `) ||
        sameQualified(x, y),
    ),
  );
}

/**
 * The same name, letter for letter, up to case, umlaut spelling and
 * punctuation („MÜNCHEN", „Muenchen", „münchen" ~ „München"). Stricter than
 * `sameTown`: „Frankfurt" is not the spelling of „Frankfurt am Main".
 */
export function sameSpelling(a: string, b: string): boolean {
  const kb = townKeys(b);
  return townKeys(a).some((x) => x !== "" && kb.includes(x));
}

/**
 * The person has typed the start of this town (or of one of its words):
 * "gra" → „Grauel", "main" → „Frankfurt am Main". Used to narrow chips while
 * the Ort is being typed.
 */
export function townStartsWith(town: string, typed: string): boolean {
  const kt = townKeys(typed);
  if (!kt[0]) return false;
  return townKeys(town).some((key) =>
    kt.some(
      (t) =>
        key.startsWith(t) ||
        (t.length >= 2 &&
          key.split(" ").some((word, i) => i > 0 && word.startsWith(t))),
    ),
  );
}
