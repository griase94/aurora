// Demo masks for the smart-field foundation, for the Storybook stories. NOT
// product code and not exported from index.ts.
// Deliberately NOT one of the real fields (email, IBAN, amount, date,
// postcode belong to their own lanes): two small values that exercise every
// foundation path with the kit's own engine.
//
//  - memberNo: a CLOSED value — 8 digits in groups of four, the last digit a
//    check digit (sum of the first seven, mod 10). Structural mode, refusals,
//    ring -> check bloom, quiet "?" + drain when complete but wrong.
//  - colour: an OPEN value — a colour word. Light mode, ghost completion,
//    correction chip for a typo (confident -> soft stop), hold before bloom.
import {
  baseNormalize,
  defineMask,
  groupedDisplay,
  identityDisplay,
  type Mask,
  type Validation,
} from "./index.js";
import type { Acceptance } from "./edit-model.js";

export const memberNoMask: Mask = defineMask({
  mode: "structural",
  normalize(text) {
    // A pasted „M-2026 0718" carries the lead the field already shows.
    const t = baseNormalize(text)
      .text.replace(/^\s*(mitglieds?-?nr\.?|nr\.?)\s*:?\s*/i, "")
      .replace(/^\s*M\s*-\s*/i, "");
    return { raw: t.replace(/[\s-]/g, ""), notes: [] };
  },
  accept(raw, at, chars, kind) {
    // Typing stops at the refused key (it changes nothing). A paste, a drop or
    // dictation DROPS what does not fit and keeps every digit after it, since
    // the digits' order is the number's: „2026-07x18" is 2026 0718, said with
    // the first reason and the count (the Mask paste contract, Handbuch 03).
    const keepGoing = kind !== "type";
    let insert = "";
    let refused: Acceptance["refused"] = null;
    for (const c of chars) {
      let why: NonNullable<Acceptance["refused"]> | null = null;
      if (!/\d/.test(c)) {
        why = {
          key: "digit",
          text: /[a-z]/i.test(c) ? `Mitgliedsnummern haben nur Ziffern – ‚${c}‘ passt\u00a0nicht.` : "Hier gehen nur Ziffern.",
          // A Handbuch-only demo value: its copy (and this short form for a
          // narrow line) is the demo's own, not a product sentence to sign.
          short: /[a-z]/i.test(c) ? `‚${c}‘ passt\u00a0nicht – nur Ziffern.` : undefined,
          glyph: c,
          at: at + insert.length,
        };
      } else if (at + insert.length === 0 && c === "0") {
        why = { key: "zero", text: "Mitgliedsnummern fangen nie mit 0 an.", glyph: c, at };
      }
      if (why) {
        if (!keepGoing) return { insert, refused: why };
        refused ??= why;
        continue;
      }
      insert += c;
    }
    return { insert, refused };
  },
  display: (raw) => groupedDisplay(raw, 4),
  limit: () => ({ max: 8, reason: "Acht Ziffern – da passt nichts mehr hinein." }),
  atRest: (raw) => raw.length === 8,
  closure: () => "closed",
});

export function validateMemberNo(raw: string): Validation<string> {
  if (!raw) return { verdict: "empty", progress: 0 };
  const left = 8 - raw.length;
  if (left > 0) {
    return {
      verdict: "partial",
      progress: raw.length / 8,
      progressText: left === 1 ? "noch eine Ziffer" : `noch ${left} Ziffern`,
      problem: left === 1 ? "Da fehlt noch eine Ziffer." : `Da fehlen noch ${left} Ziffern.`,
    };
  }
  const sum = [...raw.slice(0, 7)].reduce((s, d) => s + Number(d), 0) % 10;
  if (sum !== Number(raw[7])) {
    return {
      verdict: "invalid",
      progress: 1,
      problem: "Prüfziffer passt\u00a0nicht – schau auf deinen Ausweis.",
    };
  }
  return { verdict: "valid", progress: 1, canonical: raw, parsed: raw, confirmation: "Gefunden: Marlene Haberl" };
}

// ── the open value ─────────────────────────────────────────────────────
export const COLOURS = ["Blau", "Grün", "Gelb", "Orange", "Rot", "Rosa", "Türkis", "Violett", "Weiß", "Schwarz"];

export const colourMask: Mask = defineMask({
  mode: "light",
  normalize: (text) => ({ raw: baseNormalize(text).text, notes: [] }),
  accept(_raw, at, chars) {
    const bad = [...chars].findIndex((c) => /\d/.test(c));
    if (bad < 0) return { insert: chars, refused: null };
    return {
      insert: chars.slice(0, bad),
      refused: { key: "digit", text: "Farben haben keine Ziffern.", glyph: chars[bad]!, at },
    };
  },
  display: identityDisplay,
  atRest: (raw) => raw.trim().length >= 3,
  closure: () => "open",
});

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  return d[a.length]![b.length]!;
}

export function colourGhost(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (t.length < 2) return "";
  const hits = COLOURS.filter((c) => c.toLowerCase().startsWith(t) && c.toLowerCase() !== t);
  return hits.length === 1 ? hits[0]!.slice(raw.trim().length) : "";
}

export function colourCorrection(raw: string): string | null {
  const t = raw.trim().toLowerCase();
  if (t.length < 3 || COLOURS.some((c) => c.toLowerCase() === t)) return null;
  const best = COLOURS.map((c) => ({ c, d: distance(t, c.toLowerCase()) })).sort((a, b) => a.d - b.d)[0];
  return best && best.d > 0 && best.d <= 2 ? best.c : null;
}

export function validateColour(raw: string, dismissed: string | null): Validation<string> {
  const t = raw.trim();
  if (!t) return { verdict: "empty", progress: 0 };
  const exact = COLOURS.find((c) => c.toLowerCase() === t.toLowerCase());
  if (exact) return { verdict: "valid", progress: 1, canonical: exact, confirmation: `${exact} – schöne Wahl.` };
  if (COLOURS.some((c) => c.toLowerCase().startsWith(t.toLowerCase()))) {
    return { verdict: "partial", progress: 0.5 };
  }
  const fix = dismissed === t ? null : colourCorrection(t);
  return {
    verdict: "unusual",
    progress: 1,
    canonical: t,
    confirmation: fix ? undefined : "Kennen wir nicht – nehmen wir trotzdem.",
    suggestion: fix ? { kind: "chip", value: fix, confident: true } : null,
  };
}

/** Mark the characters of `to` that differ from `from` (for the correction chip). */
export function diffParts(from: string, to: string): { t: string; changed: boolean }[] {
  const a = from.toLowerCase();
  return [...to].map((ch, i) => ({ t: ch, changed: a[i] !== ch.toLowerCase() }));
}

/** Type one character the way a keyboard does: beforeinput, then (if not taken) the native edit. */
export function typeKey(input: HTMLInputElement, ch: string) {
  if (document.activeElement !== input) {
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }
  const e = new InputEvent("beforeinput", { inputType: "insertText", data: ch, cancelable: true, bubbles: true });
  input.dispatchEvent(e);
  if (e.defaultPrevented) return;
  const a = input.selectionStart ?? input.value.length;
  const b = input.selectionEnd ?? a;
  input.setRangeText(ch, a, b, "end");
  input.dispatchEvent(new InputEvent("input", { inputType: "insertText", data: ch, bubbles: true }));
}
