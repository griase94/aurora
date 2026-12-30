/**
 * edit-model — the caret-preserving edit engine every smart field is built on.
 *
 * Pure TypeScript, no DOM. A field describes WHAT its value is with a `Mask`;
 * this module applies every edit (typing, deleting, paste, a replaced
 * selection, an edit the browser already made on its own) and says where the
 * caret goes. `aus-id-edit.ts` was the proven prototype; this generalises it
 * so no field hand-rolls caret maths again.
 *
 * THE CARET LIVES IN RAW SPACE. `raw` is the value without anything the mask
 * draws for structure (the spaces of an IBAN, the dots of a date). Separators
 * are display-only, so a backspace right after a group space deletes the raw
 * character before it and never gets stuck on the space (the classic bug of a
 * hand-written IBAN formatter). A display caret that sits on either side of a
 * separator maps to the same raw index.
 *
 * REFUSAL (doctrine 4). `accept` may refuse a character only when it can
 * NEVER be valid at that position by definition (a letter in a German IBAN's
 * digit body), never by heuristic or policy. A refusal is never silent: the
 * engine returns it, and the binding plays the gesture and shows the reason.
 */
import { baseNormalize, graphemeCount, graphemes } from "./normalize-text.js";

/** A message the line shows once (a paste was cut, a comma became a dot). */
export interface Note {
  /** Stable key, for tests and for deduplication. */
  key: string;
  /** What the person reads, already in their language. */
  text: string;
}

/** A character that could never be right where it was typed. */
export interface Refusal {
  key: string;
  /** Why, specific and positive ("Nach DE kommen nur Ziffern."), never "Ungültiges Zeichen". */
  text: string;
  /** The refused glyph, for the pop gesture. */
  glyph: string;
  /** Raw index where it would have gone (escalation memory keys on it). */
  at: number;
  /** A paste dropped this many MORE refused characters after the first one. */
  more?: number;
  /**
   * The same reason in fewer words, for a line too narrow for `text` (a
   * field in a phone card): the line shows it instead of cutting `text`
   * before its negation; the description and the spoken words keep `text`.
   */
  short?: string;
  /**
   * The refusal changed what the value means (a minus typed before an amount
   * that takes none: „-5" became 5,00 €): its sentence stays through the
   * keys that follow, until the person leaves or empties the field, instead
   * of fading after REFUSAL_LINE_MS.
   */
  hold?: boolean;
}

/** How a value is displayed, and how display and raw positions map onto each other. */
export interface Display {
  text: string;
  /** Raw caret -> display caret. After a separator when a character follows it. */
  toDisplay(rawIdx: number): number;
  /** Display caret -> raw caret: the number of raw characters before it. */
  toRaw(dispIdx: number): number;
}

export type EditKind = "type" | "paste" | "replace" | "native";

/** What `accept` decides for one insertion. */
export interface Acceptance {
  /** The characters that go in at `at` (possibly transformed: case, a comma made a dot). */
  insert: string;
  /** The first character that could not go in, if any. */
  refused: Refusal | null;
  notes?: Note[];
  /**
   * A whole-value rewrite instead of an insertion: a pasted IBAN replacing a
   * bare country code, a calculator operator replacing the last one. The
   * caret is in raw space.
   */
  replace?: { raw: string; caret: number };
  /**
   * A paste-like insert that cannot be placed whole changes NOTHING: with
   * `keep` (and a `refused`, no `insert`, no `replace`) the selection is not
   * deleted and the previous value stays, exactly as for a refused typed key.
   * For values where a partial paste would be a different value (an IBAN with
   * an OCR look-alike, an old Kontonummer/BLZ line).
   */
  keep?: boolean;
}

/** What a field IS, independent of how it is displayed. */
export interface Mask {
  /**
   * 'structural': the engine owns every edit (IBAN, postcode, date digits,
   * amount) because display differs from raw. 'light': native edits happen
   * and impossible characters are removed after the fact (email), which keeps
   * dictation, QuickType, text substitution and native undo intact.
   */
  mode: "structural" | "light";
  /**
   * Clean arbitrary text (paste, autofill, Live Text, dictation, a whole
   * composed word) into raw characters. Start from `baseNormalize`. Never throws.
   */
  normalize(text: string): { raw: string; notes: Note[] };
  /** Decide what an insertion of `chars` at raw index `at` of `raw` becomes. */
  accept(raw: string, at: number, chars: string, kind: EditKind): Acceptance;
  /** Raw -> display plus the position maps. Pure and total. */
  display(raw: string): Display;
  /** Hard ceiling, with the sentence that explains it (reported, never silent). */
  limit?(raw: string): { max: number; reason: string } | null;
  /**
   * Optional: may removing raw[from..to) happen? A refusal keeps the value as
   * it is and says why, with the gesture (a backspace over an operator that
   * would fuse „12,50 + 3,20" into the unreadable „12,503,20"). Consulted for
   * every delete, typed or native (an Android backspace), and for a select-
   * and-type or paste over a selection (then with `incoming`); never for an
   * insert that removes nothing.
   */
  acceptDelete?(
    raw: string,
    from: number,
    to: number,
    /**
     * Select-and-type or paste over a selection: the text that replaces the
     * range. A positional mask can tell "selected DE, typed AT" (a replacement)
     * from "deleted DE". Absent for a plain delete.
     */
    incoming?: string,
  ): Refusal | null;
  /**
   * Optional: what is left once raw[from..to) is gone, where taking those
   * characters out would change what the rest means (`1.234` without its 4 is
   * 123, not 1.23). Absent = the rest as it stands.
   */
  deleteFrom?(raw: string, from: number, to: number): { raw: string; caret: number };
  /**
   * Optional: the field's canonical value (what `bind:value` carries out:
   * cents, an ISO date) back to the TEXT a person would type („24,60",
   * „03.10.2026"). Every seed, remount and re-seed reads `value` through it,
   * so a remount never reads cents as euros. `value` may also hold the raw
   * text of an unfinished value (that is what the field emits then): return
   * anything that is not canonical unchanged. Absent = identity (IBAN, email).
   */
  fromCanonical?(value: string): string;
  /** Canonical settle on leave and before submit (pad, collapse an expression). */
  settle?(raw: string): string;
  /** Is the value somewhere a pause may reveal a problem? Drives the pause timer. */
  atRest(raw: string): boolean;
  /** 'closed' values bloom at once; 'open' values hold until a pause (doctrine 2). */
  closure(raw: string): "open" | "closed";
}

export interface EditResult {
  raw: string;
  display: string;
  /** Caret in raw space. */
  caret: number;
  refused: Refusal | null;
  notes: Note[];
  changed: boolean;
}

// ---------------------------------------------------------------------------
// Display builders
// ---------------------------------------------------------------------------

/** Display = raw. Email, free text, anything without drawn structure. */
export function identityDisplay(raw: string): Display {
  return {
    text: raw,
    toDisplay: (i) => clamp(i, 0, raw.length),
    toRaw: (d) => clamp(d, 0, raw.length),
  };
}

/**
 * Display with separators drawn BEFORE given raw indices.
 *
 * `separators(i)` returns the text drawn before raw index `i` (or "" for
 * none). A separator is drawn only when a raw character follows it, unless
 * `trailing` says the structure should already show ("2026-" once a year is
 * whole). Every character of the display that is not a raw character is a
 * separator, so `toRaw` counts raw characters before the display caret.
 */
export function separatedDisplay(
  raw: string,
  separators: (rawIdx: number) => string,
  trailing: (raw: string) => string = () => "",
): Display {
  let text = "";
  // dispStart[i] = display index of raw char i; dispStart[raw.length] = end.
  const dispStart: number[] = [];
  const isRaw: boolean[] = [];
  for (let i = 0; i < raw.length; i++) {
    const sep = i > 0 ? separators(i) : "";
    for (let k = 0; k < sep.length; k++) isRaw.push(false);
    text += sep;
    dispStart.push(text.length);
    text += raw[i];
    isRaw.push(true);
  }
  const tail = raw.length ? trailing(raw) : "";
  for (let k = 0; k < tail.length; k++) isRaw.push(false);
  text += tail;
  const end = text.length;
  return {
    text,
    toDisplay(i) {
      const r = clamp(i, 0, raw.length);
      if (r === raw.length) return end;
      return dispStart[r] ?? end;
    },
    toRaw(d) {
      const dd = clamp(d, 0, text.length);
      let n = 0;
      for (let k = 0; k < dd; k++) if (isRaw[k]) n++;
      return n;
    },
  };
}

/**
 * Groups of fixed size (IBAN: 4) or a list of sizes (a phone pattern: 3, 3,
 * 4 …; the last size repeats). The separator defaults to one space.
 */
export function groupedDisplay(
  raw: string,
  sizes: number | readonly number[],
  sep = " ",
): Display {
  const list = typeof sizes === "number" ? [sizes] : sizes;
  const starts = new Set<number>();
  let at = 0;
  let k = 0;
  while (at < raw.length && list.length) {
    const size = list[Math.min(k, list.length - 1)] ?? 4;
    if (size <= 0) break;
    at += size;
    starts.add(at);
    k++;
  }
  return separatedDisplay(raw, (i) => (starts.has(i) ? sep : ""));
}

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

/** Insert text at the raw selection a..b (typing, paste, a suggestion taking over a range). */
export function applyInsert(
  mask: Mask,
  raw: string,
  selA: number,
  selB: number,
  text: string,
  kind: EditKind,
): EditResult {
  const [a, b] = order(clamp(selA, 0, raw.length), clamp(selB, 0, raw.length));
  const notes: Note[] = [];
  // A multi-grapheme insert is a paste in disguise: dictation, a text
  // replacement shortcut, QuickType, swipe typing, a composed Android word.
  const pasteLike = kind !== "type" || graphemeCount(text) > 1;
  let chars = text;
  if (pasteLike) {
    const n = mask.normalize(text);
    chars = n.raw;
    notes.push(...n.notes);
  }
  // Typing or pasting over a selection removes it first: the mask may refuse
  // that removal (an operator whose loss would fuse two amounts), and then the
  // insert is refused with it (nothing changes, the reason is said).
  if (a !== b) {
    const no = mask.acceptDelete?.(raw, a, b, chars);
    if (no) return unchanged(mask, raw, b, { ...no, glyph: graphemes(text)[0] ?? no.glyph }, notes);
  }
  const left = without(mask, raw, a, b);
  const base = left.raw;
  const at = left.caret;
  let acc = mask.accept(
    base,
    at,
    chars,
    pasteLike && kind === "type" ? "paste" : kind,
  );
  // A composed word (an Android text keyboard, one long composition) with a
  // stray character in the middle loses only that character: the valid tail
  // is kept, the first reason and the count are reported. A real paste
  // keeps the mask's own rule (stop at the first refused one).
  if (kind === "native" && acc.refused && !acc.replace && !acc.keep) {
    let insertAll = acc.insert;
    let rest = chars.slice(acc.insert.length + (acc.refused.glyph.length || 1));
    let more = 0;
    for (let guard = 0; rest && guard < 64; guard++) {
      const at2 = at + insertAll.length;
      const next = mask.accept(
        base.slice(0, at) + insertAll + base.slice(at),
        at2,
        rest,
        "native",
      );
      insertAll += next.insert;
      if (!next.refused) break;
      more++;
      rest = rest.slice(next.insert.length + (next.refused.glyph.length || 1));
    }
    acc = {
      ...acc,
      insert: insertAll,
      refused: { ...acc.refused, more: more || undefined },
    };
  } else if (kind === "paste" && acc.refused && !acc.replace && !acc.keep) {
    // A real paste stops at its first refused character (the mask's rule),
    // and says how much of it was left out, never only the first glyph
    // („2026a0718" keeps „2026": five characters left out).
    const left =
      graphemeCount(chars) - graphemeCount(acc.insert) - 1;
    if (left > 0) acc = { ...acc, refused: { ...acc.refused, more: left } };
  }
  if (acc.notes) notes.push(...acc.notes);
  // A typed character that is refused changes nothing: not the value, not
  // the selection (doctrine: "the value does not change; the caret stays").
  if ((!pasteLike || acc.keep) && acc.refused && !acc.insert && !acc.replace) {
    // The edit never happened: the NORMALISATION notes of the value it would
    // have made („22 Zeichen übernommen") would be false about the field. The
    // notes the mask itself returns with the refusal (a question, a payload)
    // are deliberate and stay.
    return unchanged(mask, raw, a, acc.refused, acc.notes ?? []);
  }

  let next: string;
  let caret: number;
  if (acc.replace) {
    next = acc.replace.raw;
    caret = clamp(acc.replace.caret, 0, next.length);
  } else {
    next = base.slice(0, at) + acc.insert + base.slice(at);
    caret = at + acc.insert.length;
  }
  let refused = acc.refused;

  const lim = mask.limit?.(next);
  if (lim && next.length > lim.max) {
    const over = next.length - lim.max;
    if (acc.replace) {
      next = next.slice(0, lim.max);
      caret = Math.min(caret, next.length);
    } else {
      // Keep what fits of the insertion, never the text after the caret.
      const keep = Math.max(0, acc.insert.length - over);
      const cut = acc.insert.slice(keep);
      next = base.slice(0, at) + acc.insert.slice(0, keep) + base.slice(at);
      caret = at + keep;
      if (base.length > lim.max) next = next.slice(0, lim.max);
      // Typed: a refusal (gesture + reason). Pasted: only the note below, so
      // the line says it once instead of twice.
      if (!refused && !pasteLike)
        refused = {
          key: "limit",
          text: lim.reason,
          glyph: graphemes(cut)[0] ?? "",
          at: caret,
        };
    }
    if (!pasteLike) {
      // A typed character that did not fit changes nothing.
      if (next === raw) return unchanged(mask, raw, a, refused, notes);
    } else if (!notes.some((n) => n.key === "limit")) {
      notes.push({ key: "limit", text: lim.reason });
    }
  }

  return finish(mask, raw, next, caret, refused, notes);
}

export type DeleteDir = "back" | "fwd" | "wordBack" | "wordFwd";

/** Delete with the raw selection a..b in the given direction. */
export function applyDelete(
  mask: Mask,
  raw: string,
  selA: number,
  selB: number,
  dir: DeleteDir,
): EditResult {
  const [a, b] = order(clamp(selA, 0, raw.length), clamp(selB, 0, raw.length));
  // Remove raw[from..to), unless the mask refuses that removal.
  const cut = (from: number, to: number) => {
    const no = mask.acceptDelete?.(raw, from, to);
    if (no) return unchanged(mask, raw, b, no, []);
    const left = without(mask, raw, from, to);
    return finish(mask, raw, left.raw, left.caret, null, []);
  };
  if (a !== b) return cut(a, b);
  if (dir === "back") {
    if (a === 0) return unchanged(mask, raw, a, null, []);
    const g = lastGraphemeLength(raw.slice(0, a));
    return cut(a - g, a);
  }
  if (dir === "fwd") {
    if (a >= raw.length) return unchanged(mask, raw, a, null, []);
    const g = firstGraphemeLength(raw.slice(a));
    return cut(a, a + g);
  }
  // Word deletes follow the DISPLAY: a group of an IBAN is a word, so ⌥⌫
  // after "DE89 3704" removes "3704", not the whole value.
  const disp = mask.display(raw);
  const d = disp.toDisplay(a);
  if (dir === "wordBack") {
    const start = wordStartBefore(disp.text, d);
    const from = disp.toRaw(start);
    if (from === a) return unchanged(mask, raw, a, null, []);
    return cut(from, a);
  }
  const endD = wordEndAfter(disp.text, d);
  const to = disp.toRaw(endD);
  if (to === a) return unchanged(mask, raw, a, null, []);
  return cut(a, to);
}

/**
 * Reconcile an edit the browser already made and we did not intercept: the
 * end of an IME / Android composition, an Android backspace that cannot be
 * cancelled, autofill without beforeinput, a password manager, a restored
 * form. `prevRaw` is the value the field last wrote; `nextText` is what the
 * input holds now.
 *
 * The change is found by a common prefix/suffix diff against the previous
 * DISPLAY, mapped to raw space, and replayed through the engine: a removal
 * becomes a delete, an insertion runs through `accept` (so impossible
 * characters are refused with one reason, never dropped silently). A removal
 * that only took a separator (Android deleting "DE89 |" → "DE89") means
 * "delete the character before it", or the caret could never pass its own
 * separator.
 */
export function fromNative(
  mask: Mask,
  prevRaw: string,
  nextText: string,
): EditResult {
  const prev = mask.display(prevRaw);
  if (nextText === prev.text)
    return unchanged(mask, prevRaw, prevRaw.length, null, []);
  const p = commonPrefix(prev.text, nextText);
  const s = commonSuffix(prev.text, nextText, p);
  const removedEnd = prev.text.length - s;
  const inserted = nextText.slice(p, nextText.length - s);
  const a = prev.toRaw(p);
  const b = prev.toRaw(removedEnd);
  if (!inserted) {
    if (a === b && removedEnd > p) {
      // Only structure was removed: delete the raw character before it.
      return applyDelete(mask, prevRaw, a, a, "back");
    }
    return applyDelete(mask, prevRaw, a, b, "back");
  }
  // One grapheme typed natively (light mode, composition of one char) keeps
  // typing semantics; anything longer takes the paste path.
  return applyInsert(
    mask,
    prevRaw,
    a,
    b,
    inserted,
    graphemeCount(inserted) > 1 ? "native" : "type",
  );
}

/** Replace the whole value (autofill, prefill, restoring a draft). */
export function applyWhole(mask: Mask, raw: string, text: string): EditResult {
  return applyInsert(mask, raw, 0, raw.length, text, "replace");
}

// ---------------------------------------------------------------------------
// Undo history (option b, used in structural mode)
// ---------------------------------------------------------------------------

export interface HistoryEntry {
  raw: string;
  caret: number;
  /** The edit replaces a non-empty selection (never coalesced into the typing group). */
  selected?: boolean;
}

export type HistoryKind = "type" | "delete" | "paste" | "replace";

export interface EditHistory {
  /**
   * Record the state BEFORE an edit of `kind` at time `now` (ms). Typed
   * characters coalesce into one step; a new step starts on whitespace, a
   * pause longer than `pauseMs`, a change between typing and deleting, and
   * on every paste or replacement (accepting a suggestion is ONE step).
   */
  record(
    before: HistoryEntry,
    kind: HistoryKind,
    now: number,
    typed?: string,
  ): void;
  /**
   * Where the last recorded edit left the value and the caret. The next typed
   * or deleted character coalesces into the group only when it starts exactly
   * there: a caret move, a selection replace or an outside change breaks it,
   * as a native input does.
   */
  landed(after: { raw: string; caret: number }): void;
  undo(current: HistoryEntry): HistoryEntry | null;
  redo(current: HistoryEntry): HistoryEntry | null;
  canUndo(): boolean;
  canRedo(): boolean;
  clear(): void;
}

export function createHistory(
  opts: { pauseMs?: number; limit?: number } = {},
): EditHistory {
  const pauseMs = opts.pauseMs ?? 800;
  const limit = opts.limit ?? 100;
  let past: HistoryEntry[] = [];
  let future: HistoryEntry[] = [];
  let lastKind: HistoryKind | null = null;
  let lastAt = -Infinity;
  let lastTyped = "";
  let lastAfter: { raw: string; caret: number } | null = null;

  return {
    landed(after) {
      lastAfter = { ...after };
    },
    record(before, kind, now, typed = "") {
      const continues =
        !lastAfter ||
        (!before.selected &&
          lastAfter.raw === before.raw &&
          lastAfter.caret === before.caret);
      const coalesce =
        (kind === "type" || kind === "delete") &&
        kind === lastKind &&
        now - lastAt <= pauseMs &&
        continues &&
        !(kind === "type" && /\s/.test(typed) && !/\s/.test(lastTyped));
      if (!coalesce) {
        past.push({ raw: before.raw, caret: before.caret });
        if (past.length > limit) past = past.slice(past.length - limit);
      }
      future = [];
      lastKind = kind === "paste" || kind === "replace" ? null : kind;
      lastAt = now;
      lastTyped = typed;
    },
    undo(current) {
      const prev = past.pop();
      if (!prev) return null;
      future.push({ ...current });
      lastKind = null;
      return prev;
    },
    redo(current) {
      const next = future.pop();
      if (!next) return null;
      past.push({ ...current });
      lastKind = null;
      return next;
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    clear() {
      past = [];
      future = [];
      lastKind = null;
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Start a Mask from sensible defaults: identity display, baseNormalize, accept everything. */
export function defineMask(partial: Partial<Mask> & Pick<Mask, "mode">): Mask {
  return {
    normalize: (text) => ({ raw: baseNormalize(text).text, notes: [] }),
    accept: (_raw, _at, chars) => ({ insert: chars, refused: null }),
    display: identityDisplay,
    atRest: (raw) => raw.length > 0,
    closure: () => "open",
    ...partial,
  };
}

/** raw without [from..to), as the mask leaves it. */
function without(mask: Mask, raw: string, from: number, to: number) {
  return from === to || !mask.deleteFrom
    ? { raw: raw.slice(0, from) + raw.slice(to), caret: from }
    : mask.deleteFrom(raw, from, to);
}

function finish(
  mask: Mask,
  prevRaw: string,
  raw: string,
  caret: number,
  refused: Refusal | null,
  notes: Note[],
): EditResult {
  return {
    raw,
    display: mask.display(raw).text,
    caret: clamp(caret, 0, raw.length),
    refused,
    notes,
    changed: raw !== prevRaw,
  };
}

function unchanged(
  mask: Mask,
  raw: string,
  caret: number,
  refused: Refusal | null,
  notes: Note[],
): EditResult {
  return {
    raw,
    display: mask.display(raw).text,
    caret: clamp(caret, 0, raw.length),
    refused,
    notes,
    changed: false,
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : hi));
}

function order(a: number, b: number): [number, number] {
  return a <= b ? [a, b] : [b, a];
}

function commonPrefix(x: string, y: string): number {
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  return i;
}

function commonSuffix(x: string, y: string, prefix: number): number {
  let i = 0;
  while (
    i < x.length - prefix &&
    i < y.length - prefix &&
    x[x.length - 1 - i] === y[y.length - 1 - i]
  )
    i++;
  return i;
}

function lastGraphemeLength(s: string): number {
  const g = graphemes(s);
  return g.length ? (g[g.length - 1] ?? "").length || 1 : 1;
}

function firstGraphemeLength(s: string): number {
  const g = graphemes(s);
  return g.length ? (g[0] ?? "").length || 1 : 1;
}

/** Start of the word before display index d (skip spaces, then non-spaces). */
function wordStartBefore(text: string, d: number): number {
  let i = d;
  while (i > 0 && /\s/.test(text[i - 1] ?? "")) i--;
  while (i > 0 && !/\s/.test(text[i - 1] ?? "")) i--;
  return i;
}

/** End of the word after display index d. */
function wordEndAfter(text: string, d: number): number {
  let i = d;
  while (i < text.length && /\s/.test(text[i] ?? "")) i++;
  while (i < text.length && !/\s/.test(text[i] ?? "")) i++;
  return i;
}
