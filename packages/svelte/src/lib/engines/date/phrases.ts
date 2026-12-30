/**
 * The words become a day: everything a person may type into a date field,
 * read in one place.
 *
 * Two modes, derived from the text and never stored. Text without a letter is
 * NUMERIC and goes through the mask (`maskDateInput`), which this module
 * extends with the year a person leaves out (`15.3.` means this year in a
 * Beleg field, next year in a Frist field). Text with a letter is a PHRASE —
 * `gestern`, `letzten Fr`, `vor 3 Tagen`, `15. März` — read against a small
 * grammar from a locale pack.
 *
 * The grammar is a list of SHAPES (sequences of slots: a relative word, a
 * weekday, `letzten` + weekday, `vor` + count + unit, day + month (+ year) …).
 * The text is split into tokens and walked through every shape at once, so
 * the vocabulary a word is matched against is exactly the words that can stand
 * at that position — which is what makes `mor` mean morgen (no month or
 * weekday starts with it) while `ma` means nothing (Mai and März both do).
 *
 * Matching order (pinned in the tests):
 *   1. An exact word or listed abbreviation wins over a prefix: `mo` is Montag
 *      although it also begins `morgen`; `vor` is the word, not `vorgestern`.
 *   2. Otherwise a prefix of at least two letters that only ONE word at that
 *      position starts with yields that word. Umlauts and their ae/oe/ue
 *      spellings are the same letters (`ü` counts as the two letters `ue`,
 *      which is why `ü` alone already means übermorgen).
 *   3. An ambiguous prefix yields nothing yet — no ghost, no day.
 * The last word, while it is still being typed, is TENTATIVE: it offers the
 * rest of the word as a ghost, and the field treats the reading as partial
 * until the word is complete or the ghost is taken (Tab never
 * takes a ghost). A word the person already typed past is taken as meant.
 *
 * Pure and server-safe: the no-JS path posts the typed text and the server
 * reads it with `parseDateText` here, with the same `today` the field had
 * (the reference app counts it in Europe/Berlin). No clock: the caller
 * passes `today`.
 */
import {
  addDays,
  addMonths,
  dayExists,
  defaultDirection,
  inferDay,
  inferDayMonth,
  inferYear,
  isoParts,
  resolveWeekday,
  toIso,
  type DateDirection,
} from "./calendar.js";
import { DMY_DOT, type DateDisplayOrder } from "./order.js";
import {
  DATE_ENGINE_MESSAGES_EN,
  dateDotsToDayFirst,
  dateTextMode,
  dateTextToDots,
  DEFAULT_YEAR_WINDOW,
  expandTwoDigitYear,
  impossibleDateGroup,
  maskDateInput,
  yearFirstTyping,
  type BoundMessage,
  type DateEngineMessages,
  type DateInputResult,
  type DateTypingRefusal,
} from "./input.js";

// ---------------------------------------------------------------------------
// Locale packs
// ---------------------------------------------------------------------------

/** The slots a phrase shape is built from. */
export type PhraseSlot =
  | "rel"
  | "weekday"
  | "month"
  | "last"
  | "next"
  | "agoPre"
  | "agoPost"
  | "aheadPre"
  | "unit"
  | "count"
  | "day"
  | "year";

export type PhraseUnit = "day" | "week" | "month";

/** One word of the vocabulary: every spelling it may be typed in, and what it means. */
export interface PhraseWord<T> {
  /** Every accepted form, lower case with umlauts. All are exact matches (rule 1). */
  forms: readonly string[];
  value: T;
  /** The form a ghost completes to. Default: the first form. */
  ghost?: string;
  /** The ghost after a count other than one (`vor 3 ta` → `tagen`). */
  ghostMany?: string;
}

type WordSlot = Exclude<PhraseSlot, "day" | "year">;

export interface DatePhrasePack {
  /** BCP 47 tag; also the locale of the echo sentence. */
  locale: string;
  rel: readonly PhraseWord<number>[];
  weekday: readonly PhraseWord<number>[];
  month: readonly PhraseWord<number>[];
  last: readonly PhraseWord<true>[];
  next: readonly PhraseWord<true>[];
  agoPre: readonly PhraseWord<true>[];
  agoPost: readonly PhraseWord<true>[];
  aheadPre: readonly PhraseWord<true>[];
  unit: readonly PhraseWord<PhraseUnit>[];
  /** Number words; digits are always accepted as counts too. */
  count: readonly PhraseWord<number>[];
  shapes: readonly (readonly PhraseSlot[])[];
  /**
   * Words a date is often written after (`am 5. Mai`, `vom 3.11.`): read
   * the date behind them. Lower case, folded; optional.
   */
  lead?: readonly string[];
  /** Units are nouns written with a capital (German: „vor 3 Tagen“). */
  capitalizeUnits?: boolean;
}

export const phraseWord = <T>(
  forms: string[],
  value: T,
  ghost?: string,
  ghostMany?: string,
): PhraseWord<T> => ({
  forms,
  value,
  ...(ghost ? { ghost } : {}),
  ...(ghostMany ? { ghostMany } : {}),
});

const w = phraseWord;

/** Shapes most packs share, apart from where "ago" sits. */
export const COMMON_PHRASE_SHAPES: readonly (readonly PhraseSlot[])[] = [
  ["rel"],
  ["weekday"],
  ["last", "weekday"],
  ["next", "weekday"],
  ["aheadPre", "count", "unit"],
  ["day", "month"],
  ["day", "month", "year"],
  ["month", "day"],
  ["month", "day", "year"],
];

/**
 * English basics (the date-field spec): today, mon …, last fri, 3 days ago, 15 mar.
 * The default pack; the German one is in `locales/de` (`DATE_PHRASES_EN`).
 */
export const DATE_PHRASES_EN: DatePhrasePack = {
  locale: "en-GB",
  rel: [w(["today"], 0), w(["yesterday"], -1), w(["tomorrow"], 1)],
  weekday: [
    w(["sunday", "sun"], 0),
    w(["monday", "mon"], 1),
    w(["tuesday", "tue", "tues"], 2),
    w(["wednesday", "wed"], 3),
    w(["thursday", "thu", "thur", "thurs"], 4),
    w(["friday", "fri"], 5),
    w(["saturday", "sat"], 6),
  ],
  month: [
    w(["january", "jan"], 1),
    w(["february", "feb"], 2),
    w(["march", "mar"], 3),
    w(["april", "apr"], 4),
    w(["may"], 5),
    w(["june", "jun"], 6),
    w(["july", "jul"], 7),
    w(["august", "aug"], 8),
    w(["september", "sep", "sept"], 9),
    w(["october", "oct"], 10),
    w(["november", "nov"], 11),
    w(["december", "dec"], 12),
  ],
  last: [w(["last"], true)],
  next: [w(["next"], true)],
  agoPre: [],
  agoPost: [w(["ago"], true)],
  aheadPre: [w(["in"], true)],
  unit: [
    w(["day", "days"], "day", "day", "days"),
    w(["week", "weeks"], "week", "week", "weeks"),
    w(["month", "months"], "month", "month", "months"),
  ],
  count: [
    w(["a", "an", "one"], 1, "one"),
    w(["two"], 2),
    w(["three"], 3),
    w(["four"], 4),
    w(["five"], 5),
    w(["six"], 6),
    w(["seven"], 7),
    w(["eight"], 8),
    w(["nine"], 9),
    w(["ten"], 10),
    w(["eleven"], 11),
    w(["twelve"], 12),
  ],
  shapes: [...COMMON_PHRASE_SHAPES, ["count", "unit", "agoPost"]],
  lead: ["on"],
};

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

/**
 * Lower case, composed, and every umlaut written out: `Übermorgen` and
 * `uebermorgen` fold to the same letters, so both spellings match one word
 * and a prefix is measured in the same letters either way.
 */
export function foldPhrase(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
}

interface NumToken {
  kind: "num";
  text: string;
  value: number;
  dotted: boolean;
}
interface WordToken {
  kind: "word";
  text: string;
  fold: string;
}
type Token = NumToken | WordToken;

const LETTER = /\p{L}/u;
const DIGIT = /\d/;
/** Characters a phrase may contain between its words. */
const SPACING = /[\s,]/;

/** Split a phrase into number and word tokens; `null` when it holds a stray character. */
function tokenize(text: string): Token[] | null {
  const tokens: Token[] = [];
  let current: Token | null = null;
  const close = () => {
    if (current) tokens.push(current);
    current = null;
  };
  for (const ch of text.normalize("NFC")) {
    if (DIGIT.test(ch)) {
      if (current?.kind !== "num" || current.dotted) close();
      if (!current)
        current = { kind: "num", text: "", value: 0, dotted: false };
      const num = current as NumToken;
      num.text += ch;
      num.value = Number(num.text);
    } else if (LETTER.test(ch)) {
      if (current?.kind !== "word") close();
      if (!current) current = { kind: "word", text: "", fold: "" };
      const word = current as WordToken;
      word.text += ch;
      word.fold = foldPhrase(word.text);
    } else if (ch === ".") {
      // A dot ends a day (`15.`) or an abbreviation (`Fr.`, `Sept.`); a
      // doubled one means nothing more.
      if (current?.kind === "num") current.dotted = true;
      close();
    } else if (SPACING.test(ch)) {
      close();
    } else {
      return null;
    }
  }
  close();
  return tokens;
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

const WORD_SLOTS = new Set<PhraseSlot>([
  "rel",
  "weekday",
  "month",
  "last",
  "next",
  "agoPre",
  "agoPost",
  "aheadPre",
  "unit",
  "count",
]);

interface Hit {
  slot: WordSlot;
  word: PhraseWord<unknown>;
}

interface Binding {
  slot: PhraseSlot;
  token: Token;
  word?: PhraseWord<unknown>;
  /** The word rests on a prefix of the last token, still being typed. */
  tentative?: boolean;
  /** A year of one or three digits: on its way, not yet a year. */
  partialYear?: boolean;
  /** Several words still fit the prefix; nothing is decided. */
  ambiguous?: boolean;
}

interface State {
  shape: readonly PhraseSlot[];
  bindings: Binding[];
}

function slotWords(
  pack: DatePhrasePack,
  slot: WordSlot,
): readonly PhraseWord<unknown>[] {
  return pack[slot];
}

/**
 * Month names written with a capital, as a chip shows them („15. märz" →
 * „15. März"): only a whole word that is a month of the pack changes.
 */
export function capitalizeMonths(
  text: string,
  pack: DatePhrasePack = DATE_PHRASES_EN,
): string {
  const forms = new Map<string, string>();
  for (const word of pack.month)
    for (const form of word.forms)
      forms.set(foldPhrase(form), capitalize(form));
  return text.replace(/\p{L}+/gu, (w) => forms.get(foldPhrase(w)) ?? w);
}

/** The minimum folded prefix length for rule 2. */
const MIN_PREFIX = 2;

/**
 * Match one word token against every word that may stand at its position.
 * Returns the hits (by slot) and how firmly they are decided.
 */
function resolveWord(
  token: WordToken,
  candidates: Hit[],
  open: boolean,
): { hits: Hit[]; how: "exact" | "unique" | "ambiguous" } | null {
  const exact = candidates.filter((c) =>
    c.word.forms.some((f) => foldPhrase(f) === token.fold),
  );
  if (exact.length > 0) return { hits: exact, how: "exact" };
  const prefix = candidates.filter((c) =>
    c.word.forms.some((f) => foldPhrase(f).startsWith(token.fold)),
  );
  if (prefix.length === 0) return null;
  const words = new Set(prefix.map((h) => h.word));
  if (words.size === 1 && token.fold.length >= MIN_PREFIX)
    return { hits: prefix, how: "unique" };
  // An ambiguous or too-short prefix can only still be on its way somewhere.
  return open ? { hits: prefix, how: "ambiguous" } : null;
}

function numberFits(
  slot: PhraseSlot,
  token: NumToken,
  open: boolean,
): Binding | null {
  const len = token.text.length;
  if (slot === "day") return len <= 2 ? { slot, token } : null;
  if (slot === "count")
    return len <= 3 && !token.dotted ? { slot, token } : null;
  if (slot === "year") {
    if (len === 2 || len === 4) return { slot, token };
    if ((len === 1 || len === 3) && open && !token.dotted)
      return { slot, token, partialYear: true };
  }
  return null;
}

/** Walk the tokens through every shape of the pack at once. */
function match(
  tokens: Token[],
  pack: DatePhrasePack,
  textOpen: boolean,
): State[] {
  let states: State[] = pack.shapes.map((shape) => ({ shape, bindings: [] }));
  tokens.forEach((token, i) => {
    const open = textOpen && i === tokens.length - 1;
    const alive = states.filter((s) => s.shape.length > i);
    const next: State[] = [];
    if (token.kind === "num") {
      for (const s of alive) {
        const b = numberFits(s.shape[i]!, token, open);
        if (b) next.push({ shape: s.shape, bindings: [...s.bindings, b] });
      }
    } else {
      const seen = new Set<string>();
      const candidates: Hit[] = [];
      for (const s of alive) {
        const slot = s.shape[i]!;
        if (!WORD_SLOTS.has(slot) || seen.has(slot)) continue;
        seen.add(slot);
        for (const word of slotWords(pack, slot as WordSlot))
          candidates.push({ slot: slot as WordSlot, word });
      }
      const r = resolveWord(token, candidates, open);
      if (r) {
        for (const s of alive) {
          const mine = r.hits.filter((h) => h.slot === s.shape[i]);
          if (mine.length === 0) continue;
          const distinct = new Set(mine.map((h) => h.word));
          const binding: Binding =
            r.how === "ambiguous" || distinct.size > 1
              ? { slot: s.shape[i]!, token, ambiguous: true }
              : {
                  slot: s.shape[i]!,
                  token,
                  word: mine[0]!.word,
                  tentative: open && r.how === "unique",
                };
          next.push({ shape: s.shape, bindings: [...s.bindings, binding] });
        }
      }
    }
    states = next;
  });
  return states;
}

// ---------------------------------------------------------------------------
// Meaning
// ---------------------------------------------------------------------------

export interface PhraseOptions {
  /** Today, ISO, in the caller's zone. */
  today: string;
  direction: DateDirection;
  pack?: DatePhrasePack;
}

/** What a phrase says, before bounds and plausibility (those are the field's). */
export type PhraseRead =
  | {
      kind: "date";
      iso: string;
      /** The last word is still a prefix; the ghost would finish it. */
      tentative: boolean;
      /** The rest of the last word, or the year the date would get ("" for none). */
      ghost: string;
      ghostKind: "phrase" | "year";
      /** The day text + ghost means (`null`: no ghost, or no full date yet). */
      ghostIso: string | null;
      yearInferred: boolean;
      /** A four-digit year was typed: nothing can change the day any more. */
      closed: boolean;
      /** The phrase in canonical form when it is relative (`letzten Freitag`), else `null`. */
      relative: string | null;
      /** The last word is a whole word that is also the start of a longer one (`mo`, `fr`). */
      growing?: boolean;
    }
  | { kind: "calendar"; display: string }
  | {
      kind: "partial";
      ghost: string;
      ghostKind: "phrase" | "year";
      ghostIso: string | null;
      /**
       * The last word fits several words that each make a whole date
       * (`letzten m` → „letzten Montag", „letzten Mittwoch"): the field may
       * offer them instead of saying it did not understand. At most three.
       */
      alternatives?: string[];
    }
  | { kind: "unreadable" };

function bindingValue(b: Binding | undefined): number {
  if (!b) return NaN;
  if (b.word) return b.word.value as number;
  return b.token.kind === "num" ? b.token.value : NaN;
}

/** The rest of `word`'s ghost form after what was typed, in its own spelling. */
function completion(typed: WordToken, form: string): string {
  const folded = typed.fold;
  // Walk the umlaut spelling until its folded prefix equals what was typed,
  // so `mä` completes to `rz` (März) and `nae` to `chsten`.
  for (let k = 0; k <= form.length; k++) {
    if (foldPhrase(form.slice(0, k)) === folded)
      return caseLike(typed.text, form.slice(k));
  }
  // The typed text ends inside a digraph (`na` towards `nae…`): complete in
  // the spelling the person is using.
  return caseLike(typed.text, foldPhrase(form).slice(folded.length));
}

function caseLike(typed: string, rest: string): string {
  return typed.length > 1 && typed === typed.toUpperCase()
    ? rest.toUpperCase()
    : rest;
}

/**
 * The form a ghost completes to: the preferred one (`tagen` after a count
 * other than one), or — should a pack's preferred form not begin with what
 * was typed — the first form that does.
 */
function ghostForm(binding: Binding, typed: WordToken, count: number): string {
  const word = binding.word!;
  const preferred =
    binding.slot === "unit" && count !== 1 && word.ghostMany
      ? word.ghostMany
      : (word.ghost ?? word.forms[0]!);
  const extends_ = (f: string) => foldPhrase(f).startsWith(typed.fold);
  return extends_(preferred)
    ? preferred
    : (word.forms.find(extends_) ?? preferred);
}

/** The year a two- or four-digit year token stands for. */
function explicitYear(token: NumToken, today: string): number {
  return token.text.length === 2
    ? expandTwoDigitYear(token.value, today)
    : token.value;
}

/** The rest of `year` after the typed digits, when they begin it. */
function yearRest(typed: string, year: number): string {
  const full = String(year);
  return typed.length < full.length && full.startsWith(typed)
    ? full.slice(typed.length)
    : "";
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Does some word of the vocabulary begin with `fold` and go on (`mo` → montag, morgen)? */
function startsLongerWord(fold: string, pack: DatePhrasePack): boolean {
  for (const slot of WORD_SLOTS) {
    for (const word of slotWords(pack, slot as WordSlot)) {
      if (
        word.forms.some((f) => {
          const g = foldPhrase(f);
          return g.length > fold.length && g.startsWith(fold);
        })
      )
        return true;
    }
  }
  return false;
}

/** Slots that make a phrase RELATIVE to today: it is worth echoing as said. */
const RELATIVE_SLOTS = new Set<PhraseSlot>([
  "rel",
  "last",
  "next",
  "agoPre",
  "agoPost",
  "aheadPre",
]);

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * A relative phrase written the way the echo says it: `letzten fr` becomes
 * „letzten Freitag", `vor 3 ta` „vor 3 Tagen", `vor einer wo` „vor einer
 * Woche". Words keep the form the person chose when they typed one in full
 * (`vergangenen`), weekdays and months are written out and capitalised, and
 * a pack that says so capitalises the unit too (German). `null` for an
 * absolute phrase.
 */
function canonicalRelative(state: State, pack: DatePhrasePack): string | null {
  if (!state.shape.some((slot) => RELATIVE_SLOTS.has(slot))) return null;
  const count = bindingValue(state.bindings.find((b) => b.slot === "count"));
  return state.bindings
    .map((b) => {
      if (b.token.kind === "num" || !b.word) return b.token.text;
      const typed = (b.token as WordToken).fold;
      const own = b.word.forms.find((f) => foldPhrase(f) === typed);
      if (b.slot === "weekday" || b.slot === "month")
        return capitalize(b.word.forms[0]!);
      if (b.slot === "unit") {
        const form =
          count !== 1 && b.word.ghostMany
            ? b.word.ghostMany
            : (b.word.ghost ?? b.word.forms[0]!);
        return pack.capitalizeUnits ? capitalize(form) : form;
      }
      return own ?? b.word.ghost ?? b.word.forms[0]!;
    })
    .join(" ");
}

interface Meaning {
  iso: string | null;
  calendar?: string;
  yearInferred: boolean;
  closed: boolean;
}

/**
 * What to call a year-less day-month the calendar cannot place: with the
 * year it would have been read in when some year has it (`29.02.2026`), bare
 * when none does (`31.02.`).
 */
function missingDayMonth(
  day: number,
  month: number,
  today: string,
  direction: DateDirection,
): string {
  const dm = `${pad2(day)}.${pad2(month)}.`;
  return month >= 1 && month <= 12 && dayExists(2000, month, day)
    ? `${dm}${inferYear(day, month, today, direction)}`
    : dm;
}

/** The day a fully bound shape means. */
function meaning(state: State, opts: PhraseOptions): Meaning {
  const { today, direction } = opts;
  const by = (slot: PhraseSlot) => state.bindings.find((b) => b.slot === slot);
  const shape = state.shape;
  const none: Meaning = { iso: null, yearInferred: false, closed: false };

  if (shape.includes("rel"))
    return { ...none, iso: addDays(today, bindingValue(by("rel"))) };

  if (shape.includes("weekday")) {
    const wd = bindingValue(by("weekday"));
    if (shape.includes("last"))
      return { ...none, iso: resolveWeekday(wd, today, "past", true) };
    if (shape.includes("next"))
      return { ...none, iso: resolveWeekday(wd, today, "future", true) };
    return { ...none, iso: resolveWeekday(wd, today, direction) };
  }

  if (shape.includes("unit")) {
    const n = bindingValue(by("count"));
    const sign = shape.includes("aheadPre") ? 1 : -1;
    const unit = by("unit")!.word!.value as PhraseUnit;
    const iso =
      unit === "month"
        ? addMonths(today, sign * n)
        : addDays(today, sign * n * (unit === "week" ? 7 : 1));
    return { ...none, iso };
  }

  // day + month (+ year)
  const day = bindingValue(by("day"));
  const month = bindingValue(by("month"));
  const yearBinding = by("year");
  if (yearBinding && !yearBinding.partialYear) {
    const year = explicitYear(yearBinding.token as NumToken, today);
    const closed = yearBinding.token.text.length === 4;
    return dayExists(year, month, day)
      ? { iso: toIso(year, month, day), yearInferred: false, closed }
      : {
          iso: null,
          calendar: `${pad2(day)}.${pad2(month)}.${yearBinding.token.text}`,
          yearInferred: false,
          closed,
        };
  }
  const iso = inferDayMonth(day, month, today, direction);
  if (!iso)
    return { ...none, calendar: missingDayMonth(day, month, today, direction) };
  return { iso, yearInferred: true, closed: false };
}

/**
 * Read a phrase. `text` is what the person typed, as typed.
 *
 * Returns the day it means (possibly still tentative, with the ghost that
 * would finish it), a calendar-impossible day (`31. Februar`), a phrase that
 * is still on its way (`letzten `, `vor 3`, `ma`), or `unreadable`.
 */
export function readPhrase(text: string, options: PhraseOptions): PhraseRead {
  const pack = options.pack ?? DATE_PHRASES_EN;
  const tokens = tokenize(text);
  if (!tokens || tokens.length === 0) return { kind: "unreadable" };
  const textOpen = /[\p{L}\d]$/u.test(text);
  const states = match(tokens, pack, textOpen);
  if (states.length === 0) return { kind: "unreadable" };

  const n = tokens.length;
  const last = tokens[n - 1]!;
  const value = (s: State, slot: PhraseSlot) =>
    bindingValue(s.bindings.find((b) => b.slot === slot));
  const decided = (s: State) =>
    s.bindings.every((b) => !b.ambiguous && !b.partialYear);
  const full = states.filter((s) => s.shape.length === n && decided(s));

  // The ghost for a last word that one word finishes (`ges` → `tern`).
  const wordGhost = (s: State): string => {
    const b = s.bindings[n - 1];
    if (!b?.tentative || last.kind !== "word") return "";
    return completion(last, ghostForm(b, last, value(s, "count")));
  };
  const inferredFor = (s: State) =>
    inferDayMonth(
      value(s, "day"),
      value(s, "month"),
      options.today,
      options.direction,
    );

  if (full.length > 0) {
    const s = full[0]!;
    const m = meaning(s, options);
    if (!m.iso) return { kind: "calendar", display: m.calendar ?? "" };
    const base = {
      kind: "date" as const,
      iso: m.iso,
      yearInferred: m.yearInferred,
      closed: m.closed,
      relative: canonicalRelative(s, pack),
      ...(textOpen && last.kind === "word" && startsLongerWord(last.fold, pack)
        ? { growing: true }
        : {}),
    };
    if (s.bindings.some((b) => b.tentative)) {
      const ghost = wordGhost(s);
      return {
        ...base,
        tentative: true,
        ghost,
        ghostKind: "phrase",
        ghostIso: m.iso,
      };
    }
    // The year arrives on its own: after a whole day + month …
    const yb = s.bindings.find((b) => b.slot === "year");
    if (!yb && m.yearInferred && s.shape.includes("month")) {
      const ghost = `${/\s$/.test(text) ? "" : " "}${isoParts(m.iso)[0]}`;
      return {
        ...base,
        tentative: false,
        ghost,
        ghostKind: "year",
        ghostIso: m.iso,
      };
    }
    // … or finishing a two-digit year that begins it (`15. März 20` → `26`).
    if (yb && yb.token.text.length === 2 && textOpen) {
      const inferred = inferredFor(s);
      const rest = inferred
        ? yearRest(yb.token.text, isoParts(inferred)[0])
        : "";
      if (rest) {
        return {
          ...base,
          tentative: false,
          ghost: rest,
          ghostKind: "year",
          ghostIso: inferred,
        };
      }
    }
    return {
      ...base,
      tentative: false,
      ghost: "",
      ghostKind: "phrase",
      ghostIso: null,
    };
  }

  // A number that no longer can be a day or a month, however the word goes on
  // (`0a`, `32a`): nothing to wait for, so it is unreadable and rests like
  // `xyz` does. A lone digit is not a binding here, it stays numeric.
  const dead = (s: State) =>
    s.bindings.some((b) => {
      if (b.word || b.ambiguous || b.token.kind !== "num") return false;
      const v = b.token.value;
      return (
        (b.slot === "day" && (v < 1 || v > 31)) ||
        (b.slot === "month" && (v < 1 || v > 12))
      );
    });
  if (states.every(dead)) return { kind: "unreadable" };

  // Still on its way. A year of one or three digits may already have its ghost.
  for (const s of states) {
    if (!s.bindings[n - 1]?.partialYear) continue;
    if (s.bindings.some((b) => b.ambiguous)) continue;
    const iso = inferredFor(s);
    if (!iso) {
      return {
        kind: "calendar",
        display: missingDayMonth(
          value(s, "day"),
          value(s, "month"),
          options.today,
          options.direction,
        ),
      };
    }
    const rest = yearRest(s.bindings[n - 1]!.token.text, isoParts(iso)[0]);
    return {
      kind: "partial",
      ghost: rest,
      ghostKind: "year",
      ghostIso: rest ? iso : null,
    };
  }
  const withGhost = states.find((s) => s.bindings[n - 1]?.tentative);
  const alternatives =
    last.kind === "word" && !withGhost
      ? ambiguousEndings(text, last, states, options)
      : [];
  return {
    kind: "partial",
    ghost: withGhost ? wordGhost(withGhost) : "",
    ghostKind: "phrase",
    ghostIso: null,
    ...(alternatives.length ? { alternatives } : {}),
  };
}

/**
 * The shortest whole phrase that `text` is the head of, built by filling the
 * slots its words leave open (`letzten` → „letzten Sonntag“, `vor 3` →
 * „vor 3 Tagen“), or null when the words bind to no shape. Only whole words
 * count: a word still being typed has its ghost or its alternatives.
 */
export function phraseExample(
  text: string,
  options: PhraseOptions,
): string | null {
  const pack = options.pack ?? DATE_PHRASES_EN;
  const tokens = tokenize(text);
  if (!tokens || tokens.length === 0) return null;
  const states = match(tokens, pack, /[\p{L}\d]$/u.test(text));
  const n = tokens.length;
  const samples = (slot: PhraseSlot): string[] => {
    if (slot === "count") return ["3"];
    if (slot === "day") return ["15"];
    if (!WORD_SLOTS.has(slot)) return [];
    return slotWords(pack, slot as WordSlot).flatMap((word) =>
      word.forms.map((f) =>
        slot === "weekday" || slot === "month" ? capitalize(f) : f,
      ),
    );
  };
  const head = text.replace(/\s+$/u, "");
  for (const s of states) {
    if (s.bindings.length !== n || s.shape.length <= n) continue;
    if (s.bindings.some((b) => b.ambiguous || b.partialYear || b.tentative))
      continue;
    const open = s.shape.slice(n);
    if (open.length > 2) continue;
    const firsts = samples(open[0]!);
    const seconds = open[1] ? samples(open[1]) : [""];
    for (const a of firsts) {
      for (const b of seconds) {
        const candidate = b ? `${head} ${a} ${b}` : `${head} ${a}`;
        const read = readPhrase(candidate, options);
        if (read.kind === "date" && !read.tentative) return candidate;
      }
    }
  }
  return null;
}

/**
 * The whole phrases an ambiguous last word could finish into, each one a
 * date (`letzten m` → „letzten Montag", „letzten Mittwoch"); none when more
 * than three fit (`m` alone would be a list, not a question).
 */
function ambiguousEndings(
  text: string,
  last: WordToken,
  states: State[],
  options: PhraseOptions,
): string[] {
  const pack = options.pack ?? DATE_PHRASES_EN;
  const n = states[0]?.bindings.length ?? 0;
  const head = text.slice(0, text.lastIndexOf(last.text));
  const found = new Set<string>();
  const isos = new Map<string, string>();
  for (const s of states) {
    if (!s.bindings[n - 1]?.ambiguous) continue;
    const slot = s.shape[n - 1]!;
    if (!WORD_SLOTS.has(slot)) continue;
    for (const word of slotWords(pack, slot as WordSlot)) {
      if (!word.forms.some((f) => foldPhrase(f).startsWith(last.fold)))
        continue;
      const form = word.forms[0]!;
      const written =
        slot === "weekday" || slot === "month" ? capitalize(form) : form;
      const candidate = `${head}${written}`;
      const read = readPhrase(candidate, options);
      // Two spellings of the same day (`letzten fr` / `letzter fr`) are no
      // choice: the first one stands.
      if (read.kind === "date" && ![...isos.values()].includes(read.iso)) {
        found.add(candidate);
        isos.set(candidate, read.iso);
      }
    }
  }
  return found.size <= 3 ? [...found] : [];
}

// ---------------------------------------------------------------------------
// Numeric mode with the year left out
// ---------------------------------------------------------------------------

export { dateTextMode, type DateTextMode } from "./input.js";

/** A ghost the field may draw after the text, and what taking it gives. */
export interface DateGhost {
  text: string;
  /** `phrase`: finishes a word. `year`: the year the field inferred (structural). */
  kind: "phrase" | "year";
  /** The day the text + ghost means, if it is a full date. */
  iso: string | null;
}

export type DateTextRead =
  | { kind: "empty"; mode: "empty" }
  | {
      kind: "date";
      mode: "numeric" | "phrase";
      iso: string;
      /** Rests on a ghost the person has not taken: the field calls it partial. */
      tentative: boolean;
      ghost: DateGhost | null;
      yearInferred: boolean;
      /** A four-digit year was typed (doctrine 2: closed values bloom at once). */
      closed: boolean;
      /**
       * A RELATIVE phrase in its canonical form (`gestern`, `letzten
       * Freitag`, `vor 3 Tagen`), for the relative echo. `null` for numbers
       * and for absolute phrases (`Montag`, `15. März`): their echo needs no
       * prefix.
       */
      phrase: string | null;
      /**
       * Only a day was typed (`15.`): the month is the field's guess, so the
       * field must not treat it as a decision (it offers it as a chip).
       */
      dayOnly?: boolean;
      /** A weekday written before the date (`Sa, 03.10.2026`), 0 = Sunday. */
      statedWeekday?: number;
      /**
       * A reading the next keystroke may still change into another day:
       * `15.1` (10–12 may follow), `15.10.` (a year may follow), `15.10.20`
       * (2020 or 2026…), `mo` (Montag, or on to morgen). A field names no day
       * for it until a pause or a leave makes it stand.
       */
      growing?: boolean;
    }
  | {
      kind: "partial";
      mode: "numeric" | "phrase";
      ghost: DateGhost | null;
      /** Only a day stands and no month within one is a guess worth offering. */
      dayOnly?: boolean;
      /** Whole phrases an ambiguous last word could finish into (see readPhrase). */
      alternatives?: string[];
      /**
       * A whole phrase the text is the head of (`letzten` → „letzten Sonntag“):
       * the words are understood and only the tail is missing, so the field
       * asks for it instead of saying it cannot read them.
       */
      example?: string;
    }
  | {
      kind: "calendar";
      mode: "numeric" | "phrase";
      display: string;
      /** The group the person typed that cannot be (`32`, month `31`, a fifth year digit). */
      problem?: DateTypingRefusal;
      /**
       * The real day the same digits make the other way round (`12.31.2025` →
       * 2025-12-31, US order) or, for a 29 February the inferred year lacks,
       * the nearest leap day in the field's direction. Offered, never taken.
       */
      offer?: string;
    }
  | {
      kind: "unreadable";
      mode: "numeric" | "phrase";
      /** Near-miss words put right (`gesterm` → „gestern"), each a whole date. */
      suggestions?: string[];
    };

function readNumeric(
  typed: string,
  today: string,
  direction: DateDirection,
  order: DateDisplayOrder = DMY_DOT,
): DateTextRead {
  const mode = "numeric" as const;
  // The grammar reads the order's groups in place with dots (`03/15/2026` in
  // en-US is `03.15.2026`); below, the day-month reading turns them day first.
  const monthFirst = order.order === "mdy";
  const o: DateDisplayOrder = monthFirst
    ? { order: "mdy", separator: "." }
    : DMY_DOT;
  const text = dateTextToDots(typed, order);
  // Year first (`2026-10-0`): on its way, never a day-month the auto-dot made up.
  const yearFirst = yearFirstTyping(text, o);
  if (yearFirst !== null && !yearFirst.includes(".")) {
    const ymd = /^(\d{4})-(\d{2})-([1-9])$/.exec(yearFirst);
    if (ymd) {
      const [, y = "", m = "", d = ""] = ymd;
      if (!dayExists(Number(y), Number(m), Number(d)))
        return { kind: "partial", mode, ghost: null };
      // `2026-10-3` is the 3rd, unless a second digit follows: open, not closed.
      return {
        kind: "date",
        mode,
        iso: toIso(Number(y), Number(m), Number(d)),
        tentative: false,
        ghost: null,
        yearInferred: false,
        closed: false,
        phrase: null,
      };
    }
    return { kind: "partial", mode, ghost: null };
  }
  // A finished year-first reading (`20151012` → 12.10.2015) is what typing
  // the same digits shows, so the paste and the server read agree.
  const positional =
    yearFirst !== null && /^\d{2}\.\d{2}\.\d{4}$/.test(yearFirst)
      ? yearFirst
      : maskDateInput(text.trim(), undefined, o).display;
  if (positional === "") return { kind: "unreadable", mode };
  // Month first, a month alone (`03.`) is no day yet; one that cannot be is named.
  const monthOnly = monthFirst ? /^(\d{1,2})\.$/.exec(positional) : null;
  if (monthOnly) {
    const problem = impossibleDateGroup(positional, o);
    return problem
      ? { kind: "calendar", mode, display: positional, problem }
      : { kind: "partial", mode, ghost: null };
  }
  const display = dateDotsToDayFirst(positional, o);
  const date = (
    iso: string,
    extra: Partial<Extract<DateTextRead, { kind: "date" }>> = {},
  ): DateTextRead => ({
    kind: "date",
    mode,
    iso,
    tentative: false,
    ghost: null,
    yearInferred: false,
    closed: false,
    phrase: null,
    ...extra,
  });

  if (/^\d{1,2}$/.test(display)) return { kind: "partial", mode, ghost: null };

  // A group the person typed that can never be: named, with the day the same
  // digits make the other way round when there is one (rule a).
  const impossible = (
    shown: string,
    dd: string,
    mm: string,
    yy: string,
  ): DateTextRead => {
    const problem = impossibleDateGroup(positional, o) ?? undefined;
    const offer = swappedDay(dd, mm, yy, today, direction);
    return {
      kind: "calendar",
      mode,
      display: shown,
      ...(problem ? { problem } : {}),
      ...(offer ? { offer } : {}),
    };
  };

  const dayOnly = /^(\d{1,2})\.$/.exec(display);
  if (dayOnly) {
    const day = Number(dayOnly[1]);
    if (day < 1 || day > 31) return impossible(display, dayOnly[1]!, "", "");
    const iso = inferDay(day, today, direction);
    return iso
      ? date(iso, { yearInferred: true, dayOnly: true })
      : { kind: "partial", mode, ghost: null, dayOnly: true };
  }

  const dm = /^(\d{1,2})\.(\d{1,2})(\.?)$/.exec(display);
  if (dm) {
    const [, dd = "", mm = "", dot = ""] = dm;
    const iso = inferDayMonth(Number(dd), Number(mm), today, direction);
    // An unterminated `0` or `1` may still grow into 01–09 or 10–12.
    // Month first the day is the open group: a 1, 2 or 3 may still grow.
    const growing = monthFirst
      ? !dot && dd.length === 1 && Number(dd) <= 3
      : !dot && mm.length === 1 && Number(mm) <= 1;
    if (!iso) {
      if (growing) return { kind: "partial", mode, ghost: null };
      if (Number(dd) === 29 && Number(mm) === 2) {
        const year = inferYear(29, 2, today, direction);
        return {
          kind: "calendar",
          mode,
          display: `29.02.${year}`,
          problem: { chars: String(year), reason: "leap" },
          offer: nearestLeapDay(year, today, direction),
        };
      }
      return impossible(
        missingDayMonth(Number(dd), Number(mm), today, direction),
        dd,
        mm,
        "",
      );
    }
    const ghost: DateGhost | null = dot
      ? { text: String(isoParts(iso)[0]), kind: "year", iso }
      : null;
    return date(iso, { yearInferred: true, ghost, growing: true });
  }

  // A year the person ended after one or three digits, and what followed it.
  const marked = /^(\d{1,2})\.(\d{1,2})\.(\d*)\.(\d*)$/.exec(display);
  if (marked) return impossible(display, marked[1]!, marked[2]!, "");

  const full = /^(\d{1,2})\.(\d{1,2})\.(\d+)$/.exec(display);
  if (full) {
    const [, dd = "", mm = "", yy = ""] = full;
    if (yy.length > 4) return impossible(display, dd, mm, "");
    const day = Number(dd);
    const month = Number(mm);
    const inferred = inferDayMonth(day, month, today, direction);
    const rest = inferred ? yearRest(yy, isoParts(inferred)[0]) : "";
    const ghost: DateGhost | null = rest
      ? { text: rest, kind: "year", iso: inferred }
      : null;
    if (yy.length === 1 || yy.length === 3) {
      if (!inferred)
        return impossible(
          missingDayMonth(day, month, today, direction),
          dd,
          mm,
          "",
        );
      return { kind: "partial", mode, ghost };
    }
    const year =
      yy.length === 2 ? expandTwoDigitYear(Number(yy), today) : Number(yy);
    if (!dayExists(year, month, day)) return impossible(display, dd, mm, yy);
    return date(toIso(year, month, day), {
      ghost,
      closed: yy.length === 4,
      growing: yy.length === 2 && !/\s$/.test(text),
    });
  }
  return { kind: "unreadable", mode };
}

/**
 * `dd`.`mm` read the other way round, when only that makes a real day: the
 * US order (`12.31.2025`, `3/15/2026`). The year is the typed one (two or
 * four digits) or, with none, inferred in the field's direction. `null` when
 * the month as typed is possible, or the swap is not a day either.
 */
function swappedDay(
  dd: string,
  mm: string,
  yy: string,
  today: string,
  direction: DateDirection,
): string | null {
  const [day, month] = [Number(mm), Number(dd)];
  if (dd === "" || mm === "" || Number(mm) <= 12 || month < 1 || month > 12)
    return null;
  if (yy === "") return inferDayMonth(day, month, today, direction);
  if (yy.length !== 2 && yy.length !== 4) return null;
  const year =
    yy.length === 2 ? expandTwoDigitYear(Number(yy), today) : Number(yy);
  return dayExists(year, month, day) ? toIso(year, month, day) : null;
}

/** The 29 February nearest `year` that exists, searched in the field's direction. */
function nearestLeapDay(
  year: number,
  today: string,
  direction: DateDirection,
): string {
  for (let k = 1; k <= 4; k++) {
    const back = year - k;
    const ahead = year + k;
    const backOk =
      direction !== "future" &&
      dayExists(back, 2, 29) &&
      toIso(back, 2, 29) <= today;
    const aheadOk =
      direction !== "past" &&
      dayExists(ahead, 2, 29) &&
      toIso(ahead, 2, 29) >= today;
    if (backOk) return toIso(back, 2, 29);
    if (aheadOk) return toIso(ahead, 2, 29);
  }
  // Every fourth year has one; only a direction pinned against today misses it.
  for (let k = 1; k <= 8; k++)
    if (dayExists(year - k, 2, 29)) return toIso(year - k, 2, 29);
  return toIso(year, 2, 28);
}

export interface DateTextOptions {
  /** Today, ISO, in the caller's zone: relative words count from it. */
  today: string;
  direction?: DateDirection;
  /** The phrase pack, or `false` to read digits only. Default English. */
  phrases?: DatePhrasePack | false;
  /** The order digits are typed in (`dateOrderOf(locale)`). Default day first with dots. */
  order?: DateDisplayOrder;
}

/**
 * Read whatever was typed into a date field: `15.3.`, `1503`, `15.03.26`,
 * `2026-03-15`, `gestern`, `letzten Fr`, `vor 3 Tagen`, `15. März`.
 */
export function readDateText(
  text: string,
  options: DateTextOptions,
): DateTextRead {
  const today = options.today;
  const direction = options.direction ?? "nearest";
  // A time after a written date (`Mo., 05.10.2026, 09:14 Uhr`, the banking
  // and booking shape) is not part of the day; the numeric mask drops it on
  // its own, words need it cut here.
  // A numeric date keeps every digit now (a fifth year digit is blamed), so
  // the time is cut in both modes.
  text = text.replace(TIME_TAIL, "");
  const mode = dateTextMode(text);
  if (mode === "empty") return { kind: "empty", mode };

  // Copied from a mail or a receipt, a date often comes after a word
  // (`am 5. Mai`, `vom 03.11.2026`): read what follows it. The word alone
  // is still being typed, never a refusal.
  const leadWord =
    options.phrases === false
      ? null
      : leadingWord(text, options.phrases ?? DATE_PHRASES_EN);
  if (leadWord) {
    if (!leadWord.rest.trim())
      return { kind: "partial", mode: "phrase", ghost: null };
    const r = readDateText(leadWord.rest, { ...options, today, direction });
    if (r.kind !== "unreadable" && r.kind !== "empty")
      return { ...r, mode: "phrase" };
  }
  // Receipts, banking apps and invitations write the weekday first
  // (`Sa, 03.10.2026`, `Sa. 3. Okt. 2026`): read the date after it, and keep
  // the weekday so the field can check it.
  const lead =
    options.phrases === false
      ? null
      : leadingWeekday(text, options.phrases ?? DATE_PHRASES_EN);
  if (lead) {
    const r = readDateText(lead.rest, { ...options, today, direction });
    if (r.kind === "date")
      return { ...r, mode: "phrase", statedWeekday: lead.weekday };
    if (r.kind === "partial" || r.kind === "calendar")
      return { ...r, mode: "phrase" };
  }
  if (mode === "numeric")
    return readNumeric(text, today, direction, options.order);
  if (options.phrases === false) return { kind: "unreadable", mode };

  const popts = { today, direction, pack: options.phrases ?? DATE_PHRASES_EN };
  const r = readPhrase(text, popts);
  if (r.kind === "unreadable") {
    const suggestions = nearMisses(text, popts);
    return {
      kind: "unreadable",
      mode,
      ...(suggestions.length ? { suggestions } : {}),
    };
  }
  if (r.kind === "calendar")
    return { kind: "calendar", mode, display: r.display };
  const ghost: DateGhost | null = r.ghost
    ? { text: r.ghost, kind: r.ghostKind, iso: r.ghostIso }
    : null;
  if (r.kind === "partial") {
    const example =
      !ghost && !r.alternatives ? phraseExample(text, popts) : null;
    return {
      kind: "partial",
      mode,
      ghost,
      ...(r.alternatives ? { alternatives: r.alternatives } : {}),
      ...(example ? { example } : {}),
    };
  }
  return {
    kind: "date",
    mode,
    iso: r.iso,
    tentative: r.tentative,
    ghost,
    yearInferred: r.yearInferred,
    closed: r.closed,
    phrase: r.relative,
    ...(r.growing ? { growing: true } : {}),
  };
}

/**
 * Typing slips over the vocabulary (`gesterm`, `gestren`, `letzen fr`): each
 * word that matches nothing is tried against every word of the pack within
 * an edit distance of one (two for words of five letters or more, a swapped
 * pair counting once); a candidate counts only when the whole text then reads
 * as a day. The nearest first, at most two.
 */
function nearMisses(text: string, options: PhraseOptions): string[] {
  const pack = options.pack ?? DATE_PHRASES_EN;
  const words = [...text.matchAll(/\p{L}+/gu)];
  const found = new Map<string, number>();
  const isoOf = new Map<string, string>();
  for (const w of words) {
    const fold = foldPhrase(w[0]);
    if (fold.length < 3) continue;
    const limit = fold.length >= 5 ? 2 : 1;
    for (const slot of WORD_SLOTS) {
      for (const word of slotWords(pack, slot as WordSlot)) {
        for (const form of word.forms) {
          if (form.length < 3) continue;
          const d = editDistance(fold, foldPhrase(form));
          if (d === 0 || d > limit) continue;
          const written =
            slot === "weekday" || slot === "month" ? capitalize(form) : form;
          const at = w.index ?? 0;
          const candidate =
            `${text.slice(0, at)}${written}${text.slice(at + w[0].length)}`.trim();
          const r = readPhrase(candidate, options);
          if (r.kind !== "date" || r.tentative) continue;
          isoOf.set(candidate, r.iso);
          const best = found.get(candidate);
          if (best === undefined || d < best) found.set(candidate, d);
        }
      }
    }
  }
  // One choice per day: `letzen fr` must not ask „letzten fr / letzter fr".
  const seen = new Set<string>();
  return [...found.entries()]
    .sort((a, b) => a[1] - b[1])
    .filter(([c]) => {
      const iso = isoOf.get(c) ?? c;
      if (seen.has(iso)) return false;
      seen.add(iso);
      return true;
    })
    .slice(0, 2)
    .map(([c]) => c);
}

/** Optimal string alignment distance: insert, delete, substitute, swap a neighbour pair. */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

/** `, 09:14 Uhr`, ` um 9.14`, ` 14:22:05` at the end of a date. */
export const TIME_TAIL =
  /[\s,]+(?:um\s+)?(?:\d{1,2}[:.]\d{2}(?::\d{2})?(?:\s*uhr)?|\d{1,2}\s*uhr)\s*$/iu;

/**
 * A weekday standing before a date that begins with a digit (`Sa, 03.10.`,
 * `Samstag 3. Oktober`, `Fr. 2.10.2026`): the weekday and the rest. Only an
 * exact weekday word counts, never a prefix, and never a phrase like
 * `letzten Fr`, whose weekday comes last.
 */
function leadingWord(
  text: string,
  pack: DatePhrasePack,
): { rest: string } | null {
  const m = /^\s*(\p{L}+)(?:\s+|$)/u.exec(text);
  if (!m || !pack.lead?.includes(foldPhrase(m[1]!))) return null;
  return { rest: text.slice(m[0].length) };
}

function leadingWeekday(
  text: string,
  pack: DatePhrasePack,
): { weekday: number; rest: string } | null {
  const m = /^\s*(\p{L}+)\.?\s*,?\s*(?=\d)/u.exec(text);
  if (!m) return null;
  const fold = foldPhrase(m[1]!);
  const word = pack.weekday.find((w) =>
    w.forms.some((f) => foldPhrase(f) === fold),
  );
  return word ? { weekday: word.value, rest: text.slice(m[0].length) } : null;
}

/** Half a year: an end further on than that is no guess for a year nobody typed. */
const NEAR_DAYS = 183;

/**
 * The year of a last day typed without one: the first such day on or after
 * `start`. After 05.06.2025 a `15.7.` is that summer's, after 28 December a
 * `3.1.` is the new year's. A day before the start stays where it was read when
 * the next one is more than half a year on: that is more likely a mistake than
 * a period of eleven months, and the field says so.
 */
export function periodEnd(
  r: DateTextRead,
  start: string | undefined,
): DateTextRead {
  if (!start || r.kind !== "date" || !r.yearInferred || r.dayOnly) return r;
  const [year, month, day] = isoParts(r.iso);
  let iso = r.iso;
  for (let y = year - 1; toIso(y, month, day) >= start; y--)
    if (dayExists(y, month, day)) iso = toIso(y, month, day);
  if (iso < start) {
    const near = addDays(start, NEAR_DAYS);
    for (let y = year + 1; toIso(y, month, day) <= near; y++)
      if (dayExists(y, month, day) && toIso(y, month, day) >= start) {
        iso = toIso(y, month, day);
        break;
      }
  }
  if (iso === r.iso) return r;
  return {
    ...r,
    iso,
    ghost:
      r.ghost?.kind === "year"
        ? { ...r.ghost, text: iso.slice(0, 4), iso }
        : r.ghost,
  };
}

// ---------------------------------------------------------------------------
// The server's reading (no-JS posts the typed text)
// ---------------------------------------------------------------------------

export interface ParseDateTextOptions extends DateTextOptions {
  /** The first day of the period this date ends: a day without its year follows it (`periodEnd`). */
  start?: string;
  min?: string;
  max?: string;
  minError?: BoundMessage;
  maxError?: BoundMessage;
  /**
   * The years a date may have at all, the field's `years` prop; default
   * `DEFAULT_YEAR_WINDOW` (1900–2100), so a no-JS post never stores a year
   * the JS field refuses.
   */
  years?: readonly [from: number, to: number];
  /** The sentences of a refusal; English by default (the field's pack on a server). */
  messages?: DateEngineMessages;
}

export type DateTextResult =
  | DateInputResult
  | { ok: false; kind: "unreadable"; message: string }
  | { ok: false; kind: "year"; message: string; iso: string };

/**
 * The commit decision for typed text, words included — what a form action
 * calls when the page ran without JavaScript and posted `gestern` instead of
 * an ISO date. Same sentences as `parseDateInput`; the direction defaults
 * from the bounds exactly as the field's does.
 *
 * A reading that still rests on an untaken ghost (`ges`) is not a date here:
 * nobody saw the completion, so nobody chose it.
 */
export function parseDateText(
  text: string,
  options: ParseDateTextOptions,
): DateTextResult {
  const { min, max, minError, maxError, today } = options;
  const say = options.messages ?? DATE_ENGINE_MESSAGES_EN;
  const direction = options.direction ?? defaultDirection(min, max, today);
  const r = periodEnd(
    readDateText(text, { ...options, today, direction }),
    options.start,
  );
  const trimmed = text.trim();
  switch (r.kind) {
    case "empty":
      return { ok: false, kind: "empty" };
    case "calendar":
      return {
        ok: false,
        kind: "calendar",
        message: say.calendar(r.display),
      };
    case "unreadable":
      return {
        ok: false,
        kind: "unreadable",
        message: say.notUnderstood({ text: trimmed }),
      };
    case "partial":
      return r.mode === "numeric"
        ? { ok: false, kind: "incomplete", message: say.incomplete }
        : {
            ok: false,
            kind: "unreadable",
            message: say.notUnderstood({ text: trimmed }),
          };
    case "date": {
      if (r.tentative)
        return {
          ok: false,
          kind: "unreadable",
          message: say.notUnderstood({ text: trimmed }),
        };
      const iso = r.iso;
      const [fromYear, toYear] = options.years ?? DEFAULT_YEAR_WINDOW;
      const year = Number(iso.slice(0, 4));
      if (year < fromYear || year > toYear)
        return {
          ok: false,
          kind: "year",
          iso,
          message: say.yearRange({ year, from: fromYear, to: toYear }),
        };
      if (min && iso < min) {
        const message =
          typeof minError === "function"
            ? minError(iso)
            : (minError ?? say.min(min));
        return { ok: false, kind: "min", iso, message };
      }
      if (max && iso > max) {
        const message =
          typeof maxError === "function"
            ? maxError(iso)
            : (maxError ?? say.max({ max, today }));
        return { ok: false, kind: "max", iso, message };
      }
      const [y, m, d] = isoParts(iso);
      return { ok: true, iso, display: `${pad2(d)}.${pad2(m)}.${y}` };
    }
  }
}
