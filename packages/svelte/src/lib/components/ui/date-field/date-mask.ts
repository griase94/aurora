/**
 * date-mask — the smart DateField's `Mask` for the foundation edit engine.
 *
 * The date's raw value IS its text. Unlike an IBAN, the dots are not pure
 * decoration: a typed comma or dot ends a group and pads it (`1,` → `01.`,
 * the de-DE decimal keyboard), so the person's separators carry
 * meaning and have to live in raw space. The display is therefore the
 * identity, and every insertion is a whole-value rewrite through
 * `formatDateTyping` (`Acceptance.replace`): numeric text is masked exactly
 * as the date mask ratified, a letter switches to phrase mode and is kept as typed.
 *
 * Deleting is plain: the engine removes the character before the caret and
 * does NOT re-mask, so a backspace after an auto-dot (`15.|`) removes the dot
 * and the caret is never stuck behind it — the bug DateFieldCore used to
 * patch with a "delete the digit instead" branch. The next keystroke masks
 * again.
 *
 * Refusal (doctrine 4): with phrases on, only a symbol no date has and a digit
 * after a complete year are refused; with phrases off, letters are too. Each
 * refusal carries its reason — nothing is dropped in silence.
 */
import {
  baseNormalize,
  collapseSpaces,
  stripLabel,
} from "../smart-field/normalize-text.js";
import {
  defineMask,
  type Acceptance,
  type Mask,
} from "../smart-field/edit-model.js";
import { formatDateTyping, isoToDisplay, type DateTypingRefusal } from "../../../engines/date/input.js";
import { DMY_DOT, type DateDisplayOrder } from "../../../engines/date/order.js";
import { TIME_TAIL } from "../../../engines/date/phrases.js";
import {
  dateMessagesEn,
  readDate,
  type SmartDateOptions,
} from "./smart-date.js";

/** Width of the day, month and year groups of `TT.MM.JJJJ`. */
const GROUP_WIDTH = [2, 2, 4] as const;
const SEPARATOR = /^[.,/\- ]$/;

/**
 * One typed key inside a date whose structure already stands (its dots are
 * there, after the caret or as two dots): edit only the group the caret is
 * in. A digit fills the group or, when the group is full, overwrites the
 * digit after the caret (segment overtype); at the end of a full group it
 * goes on into the next one. A group that becomes full moves the caret past
 * its dot. A separator pads its group and moves on. `null` when this is not
 * such an edit: the whole-text formatter takes over (typing at the end,
 * letters, a date without its dots yet).
 */
export function editGroup(
  raw: string,
  at: number,
  chars: string,
  order: DateDisplayOrder = DMY_DOT,
): { raw: string; caret: number } | null {
  // The groups are 2, 2, 4 wide day first and month first alike; only the
  // separator between them is the locale's.
  const sep = order.order === "ymd" ? "." : order.separator;
  if (chars.length !== 1 || at >= raw.length || ![...raw].every((c) => c === sep || (c >= "0" && c <= "9"))) return null;
  const dots = raw.split(sep).length - 1;
  if (dots > 2 || (dots < 2 && !raw.slice(at).includes(sep))) return null;
  const parts = raw.split(sep);
  const starts: number[] = [];
  let pos = 0;
  for (const part of parts) {
    starts.push(pos);
    pos += part.length + 1;
  }
  const g = raw.slice(0, at).split(sep).length - 1;
  const width = GROUP_WIDTH[g];
  if (width === undefined) return null;
  const part = parts[g]!;
  const offset = at - starts[g]!;
  const hasNext = g < parts.length - 1;

  if (SEPARATOR.test(chars)) {
    if (!hasNext || part === "" || offset !== part.length) return { raw, caret: at };
    parts[g] = part.padStart(2, "0");
    const next = parts.join(sep);
    return { raw: next, caret: starts[g]! + parts[g]!.length + 1 };
  }
  if (!/^\d$/.test(chars)) return null;

  let edited: string;
  if (part.length < width) {
    edited = part.slice(0, offset) + chars + part.slice(offset);
  } else if (offset < part.length) {
    edited = part.slice(0, offset) + chars + part.slice(offset + 1);
  } else {
    // At the end of a full group: the digit belongs to the next one.
    return hasNext ? editGroup(raw, starts[g + 1]!, chars, order) : null;
  }
  parts[g] = edited;
  const next = parts.join(sep);
  let caret = starts[g]! + offset + 1;
  if (caret - starts[g]! >= width && hasNext) caret = starts[g]! + edited.length + 1;
  return { raw: next, caret };
}

export function createDateMask(options: SmartDateOptions = {}): Mask {
  const messages = options.messages ?? dateMessagesEn;
  const phrases = options.phrases !== false;
  const order = options.order ?? DMY_DOT;
  const shown = isoToDisplay("2026-03-15", order);
  const sep = shown[2]!;

  /**
   * A paste, a replace, dictation: the characters go in as if typed one key
   * at a time, so the same characters typed or pasted give the same text and
   * the same reading (rule d: `3/15/2026` once read 03.01.2026
   * typed and offered 15.03.2026 pasted). What a key would refuse is dropped
   * and reported once, with the count of the rest.
   */
  function foldKeys(raw: string, at: number, chars: string): Acceptance {
    let text = raw.slice(0, at);
    let refusal: { reason: DateTypingRefusal; at: number } | null = null;
    let more = 0;
    const step = (key: string) => {
      const r = formatDateTyping(text + key, text.length + key.length, { phrases, order });
      if (r.refused) {
        if (refusal) more++;
        else refusal = { reason: r.refused, at: text.length };
      }
      if (!(r.refused && r.display === text)) text = r.display;
    };
    for (const key of chars) step(key);
    const caret = text.length;
    for (const key of raw.slice(at)) step(key);
    const first = refusal as { reason: DateTypingRefusal; at: number } | null;
    return {
      insert: "",
      refused: first
        ? {
            key: `date-refused-${first.reason.reason}`,
            text: messages.refused(first.reason),
            glyph: [...first.reason.chars][0] ?? "",
            at: first.at,
            more: more || undefined,
          }
        : null,
      replace: { raw: text, caret: Math.min(caret, text.length) },
    };
  }

  return defineMask({
    mode: "structural",
    normalize(text) {
      // Paste, autofill, dictation: unify spaces and dashes, drop invisible
      // characters and a label copied along ("Rechnungsdatum: 15.03.2026").
      // What remains is read like typing.
      const clean = collapseSpaces(baseNormalize(text).text);
      const labelled = stripLabel(clean, [...messages.pasteLabels]).trim();
      // A banking or booking time after the date (`15.03.2026, 10:30`) is not
      // part of the day: cut and said, so its digits never reach the year.
      const time = TIME_TAIL.exec(labelled);
      const stripped = time && /\d$/.test(labelled.slice(0, time.index)) ? labelled.slice(0, time.index) : labelled;
      const timeNotes = stripped === labelled ? [] : [{ key: "date-cut-time", text: messages.cutTail(time![0].replace(/^[\s,]+/, "")) }];
      // A date with words glued on (`15.03.2026abc`): the date stands and the
      // field says what it cut, instead of turning the whole text into a
      // phrase nobody can read.
      const glued = /^(\d{1,2}[./,-]\d{1,2}[./,-]\d{4})(\p{L}[\p{L}\d]*)$/u.exec(stripped);
      if (glued) {
        return {
          raw: glued[1]!,
          notes: [...timeNotes, { key: "date-cut-tail", text: messages.cutTail(glued[2]!) }]
        };
      }
      return { raw: stripped, notes: timeNotes };
    },
    accept(raw, at, chars, kind): Acceptance {
      // A key typed into a date that already has its dots edits ONE group
      // and keeps the others: select the day, type 07, and the
      // month and year stay where they are.
      // A letter after a complete date is a stray key, not the start of a phrase.
      if (kind === "type" && /^\p{L}$/u.test(chars) && at >= raw.length && /^\d{2}\D\d{2}\D\d{4}$/.test(raw) && raw[2] === sep && raw[5] === sep) {
        return {
          insert: "",
          refused: {
            key: "date-refused-full",
            text: messages.refused({ chars, reason: "full" }),
            glyph: chars,
            at
          }
        };
      }
      const edit = kind === "type" ? editGroup(raw, at, chars, order) : null;
      if (!edit && [...chars].length > 1) return foldKeys(raw, at, chars);
      const next = raw.slice(0, at) + chars + raw.slice(at);
      // A group that cannot be (32, month 31, a fifth year digit) is kept and
      // named by the reader, never refused here: a refused key left a stuck
      // group that the next separator padded into a different, valid date.
      const r = edit ? null : formatDateTyping(next, at + chars.length, { phrases, order });
      if (edit) return { insert: "", refused: null, replace: edit };
      const refused = r!.refused
        ? {
            key: `date-refused-${r!.refused.reason}`,
            text: messages.refused(r!.refused),
            glyph: [...r!.refused.chars][0] ?? "",
            at,
          }
        : null;
      if (refused && r!.display === raw) return { insert: "", refused };
      return {
        insert: "",
        refused,
        replace: { raw: r!.display, caret: r!.caret },
      };
    },
    // The canonical value is ISO; seeds, remounts and re-seeds show it as
    // the person would have typed it.
    fromCanonical: (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? isoToDisplay(value, order) : value),
    settle(raw) {
      return readDate(raw, options).settled ?? raw;
    },
    atRest(raw) {
      return readDate(raw, options).atRest;
    },
    closure(raw) {
      return readDate(raw, options).closure;
    },
  });
}
