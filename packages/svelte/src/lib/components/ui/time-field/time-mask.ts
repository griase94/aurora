/**
 * The time's mask for the smart-field edit engine. The text is its own
 * display: nothing is drawn into it while somebody types, and leaving writes
 * the whole time. Only what no time holds is refused, with its reason.
 */
import { defineMask, type Acceptance, type Mask } from "../smart-field/edit-model.js";
import { baseNormalize, collapseSpaces } from "../smart-field/normalize-text.js";
import type { TimeFieldMessages } from "./messages.js";
import { displayTime, halvesBegunBy, otherHalf, plainTimeOf, readTime, type TimeRules } from "./time-reading.js";

const NO_TIME_HAS = /[^\p{L}\p{M}\p{Nd}\s:.,'’-]/u;
const DATE_BEFORE = /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})?)(?:T|,?\s+)(?=\D*\d)/i;
const SECONDS_AFTER = /^(.*?\d{1,2}[:.]\d{2})([:.]\d{2}(?:\.\d+)?)(?!\d)(.*)$/u;
const ZONE_AFTER = /\s*(?:Z|[+-]\d{2}:?\d{2})$/;

export function createTimeMask(rules: TimeRules, t: TimeFieldMessages): Mask {
  const read = (raw: string) => readTime(raw, rules);
  /** A half of the day being typed over a whole time: the letters so far, and the text they left. */
  let word: { typed: string; text: string } | null = null;

  /**
   * On a whole 12-hour time the other half's word changes the half: its first
   * letter that tells the two apart switches, the rest of it goes nowhere.
   */
  function typeHalf(raw: string, chars: string): Acceptance | null {
    if (rules.hourCycle !== 12 || !/\p{Nd}/u.test(raw) || !/\p{L}/u.test(raw)) return null;
    const now = read(raw);
    if (!now.time || now.open || now.partial) return null;
    const before = word?.text === raw ? word.typed : "";
    if (!before) {
      const joined = read(raw + chars);
      // Still the word that stands there: "9 a" and "m", "vorm" and "ittags".
      if (joined.time !== null || (joined.partial && /\p{L}\.?$/u.test(raw))) return null;
    }
    let typed = before + chars;
    let begun = halvesBegunBy(typed, rules);
    if (!begun.am && !begun.pm) {
      typed = chars;
      begun = halvesBegunBy(typed, rules);
    }
    if (!begun.am && !begun.pm) {
      // Any other letter would only make the time unreadable.
      if (!/^\p{L}$/u.test(chars)) return null;
      return { insert: "", refused: { key: "whole", text: t.alreadyWhole, glyph: chars, at: raw.length } };
    }
    const isAm = now.time < "12:00";
    const time = begun.am === begun.pm || begun.am === isAm ? now.time : otherHalf(now.time);
    const text = displayTime(time, rules);
    word = { typed, text };
    return { insert: "", refused: null, replace: { raw: text, caret: text.length } };
  }

  return defineMask({
    mode: "structural",
    normalize(text) {
      let rest = collapseSpaces(baseNormalize(text).text);
      const left: string[] = [];
      const date = DATE_BEFORE.exec(rest);
      if (date) {
        left.push(date[1]!);
        rest = rest.slice(date[0].length).replace(ZONE_AFTER, "");
      }
      const seconds = SECONDS_AFTER.exec(rest);
      if (seconds) {
        left.push(seconds[2]!);
        rest = seconds[1]! + seconds[3]!;
      }
      return { raw: rest, notes: left.length ? [{ key: "left-out", text: t.leftOut(left.join(", ")) }] : [] };
    },
    accept(raw, at, chars, kind) {
      const bad = NO_TIME_HAS.exec(chars);
      if (bad) {
        return {
          insert: chars.slice(0, bad.index),
          refused: { key: "only-times", text: t.onlyTimes, glyph: bad[0], at: at + bad.index },
        };
      }
      const joined = raw.slice(0, at) + chars + raw.slice(at);
      if (at === raw.length && raw) {
        const half = typeHalf(raw, chars);
        if (half) return half;
      }
      if (kind === "type" && at === raw.length && raw) {
        const now = read(raw);
        if (/^\p{Nd}$/u.test(chars) && now.time && !now.partial && !now.growing && read(joined).time === null) {
          return { insert: "", refused: { key: "whole", text: t.alreadyWhole, glyph: chars, at } };
        }
      }
      // A whole time pasted into another one takes its place.
      if (kind === "paste" && raw && read(joined).time === null && read(chars).time !== null) {
        return { insert: "", refused: null, replace: { raw: chars, caret: chars.length } };
      }
      return { insert: chars, refused: null };
    },
    fromCanonical: (value) => {
      const time = plainTimeOf(value);
      return time ? displayTime(time, rules) : value;
    },
    settle(raw) {
      const { time } = read(raw);
      return time ? displayTime(time, rules) : raw.trim();
    },
    atRest: (raw) => {
      const r = read(raw);
      return raw.trim() !== "" && !r.growing;
    },
    closure: (raw) => {
      const r = read(raw);
      return r.time !== null && !r.growing && !r.open ? "closed" : "open";
    },
  });
}
