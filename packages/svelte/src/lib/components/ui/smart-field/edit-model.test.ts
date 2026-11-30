import { describe, expect, it } from "vitest";
import {
  applyDelete,
  applyInsert,
  applyWhole,
  createHistory,
  defineMask,
  fromNative,
  groupedDisplay,
  identityDisplay,
  separatedDisplay,
  type Mask,
} from "./edit-model.js";
import { baseNormalize } from "./normalize-text.js";

/**
 * A small IBAN-shaped test mask: two letters, then digits only, groups of
 * four, 22 characters. Not the IBAN field (that lives in its own module);
 * just enough structure to exercise every engine path.
 */
const ibanish: Mask = defineMask({
  mode: "structural",
  normalize(text) {
    const t = baseNormalize(text).text.replace(/^\s*iban\s*:?\s*/i, "");
    return { raw: t.replace(/[\s-]/g, "").toUpperCase(), notes: [] };
  },
  accept(raw, at, chars) {
    let insert = "";
    let pos = at;
    for (const c0 of chars) {
      const c = c0.toUpperCase();
      const ok = pos < 2 ? /[A-Z]/.test(c) : /\d/.test(c);
      if (!ok) {
        return {
          insert,
          refused: {
            key: pos < 2 ? "letter" : "digit",
            text: pos < 2 ? "Erst zwei Buchstaben." : "Hier nur Ziffern.",
            glyph: c0,
            at: pos,
          },
        };
      }
      insert += c;
      pos++;
    }
    return { insert, refused: null };
  },
  display: (raw) => groupedDisplay(raw, 4),
  limit: () => ({ max: 22, reason: "22 Stellen sind voll." }),
  atRest: (raw) => raw.length === 22,
  closure: () => "closed",
});

/** Light mode, email-ish: refuses spaces and a second @. */
const emailish: Mask = defineMask({
  mode: "light",
  accept(raw, at, chars) {
    let insert = "";
    let cur = raw.slice(0, at);
    for (const c of chars) {
      if (/\s/.test(c))
        return {
          insert,
          refused: { key: "space", text: "Kein Leerzeichen.", glyph: c, at },
        };
      if (c === "@" && (cur + raw.slice(at)).includes("@"))
        return {
          insert,
          refused: { key: "at", text: "Nur ein @.", glyph: c, at },
        };
      insert += c;
      cur += c;
    }
    return { insert, refused: null };
  },
});

const disp = (raw: string) => ibanish.display(raw).text;

describe("display maps", () => {
  it("groups in fours and draws a separator only before a following character", () => {
    expect(disp("DE89")).toBe("DE89");
    expect(disp("DE893")).toBe("DE89 3");
    expect(disp("DE89370400440532013000")).toBe("DE89 3704 0044 0532 0130 00");
  });

  it("maps raw -> display after the separator, and both sides of it back to one raw index", () => {
    const d = groupedDisplay("DE8937", 4);
    expect(d.toDisplay(4)).toBe(5); // before "3", after the space
    expect(d.toRaw(4)).toBe(4); // caret before the space
    expect(d.toRaw(5)).toBe(4); // caret after the space
    expect(d.toDisplay(6)).toBe(7);
  });

  it("round-trips every raw caret: toRaw(toDisplay(i)) === i (property)", () => {
    const samples = [
      "",
      "D",
      "DE",
      "DE89",
      "DE893",
      "DE89370400440532013000",
      "AB12345678",
    ];
    for (const raw of samples) {
      for (const sizes of [4, [3, 3, 4], [2, 5]] as const) {
        const d = groupedDisplay(raw, sizes);
        for (let i = 0; i <= raw.length; i++)
          expect(d.toRaw(d.toDisplay(i))).toBe(i);
      }
    }
  });

  it("separatedDisplay can show trailing structure (a hyphen once a year is whole)", () => {
    const d = separatedDisplay(
      "2026",
      (i) => (i === 4 ? "-" : ""),
      (raw) => (raw.length === 4 ? "-" : ""),
    );
    expect(d.text).toBe("2026-");
    expect(d.toDisplay(4)).toBe(5);
    expect(d.toRaw(5)).toBe(4);
  });

  it("identityDisplay clamps", () => {
    const d = identityDisplay("abc");
    expect(d.toDisplay(9)).toBe(3);
    expect(d.toRaw(-1)).toBe(0);
  });
});

describe("applyInsert", () => {
  it("types at the end and forms structure by itself", () => {
    const r = applyInsert(ibanish, "DE89", 4, 4, "3", "type");
    expect(r.raw).toBe("DE893");
    expect(r.display).toBe("DE89 3");
    expect(r.caret).toBe(5);
    expect(r.changed).toBe(true);
  });

  it("inserts mid-group and keeps the caret right after the new character", () => {
    const r = applyInsert(ibanish, "DE8937040044", 6, 6, "9", "type");
    expect(r.raw).toBe("DE89379040044");
    expect(r.caret).toBe(7);
    expect(ibanish.display(r.raw).toDisplay(r.caret)).toBe(8);
  });

  it("upper-cases structure without asking", () => {
    expect(applyInsert(ibanish, "", 0, 0, "d", "type").raw).toBe("D");
  });

  it("refuses an impossible character: value and caret unchanged, reason and glyph reported", () => {
    const r = applyInsert(ibanish, "DE8937", 6, 6, "O", "type");
    expect(r.changed).toBe(false);
    expect(r.raw).toBe("DE8937");
    expect(r.caret).toBe(6);
    expect(r.refused).toMatchObject({ key: "digit", glyph: "O", at: 6 });
  });

  it("a paste refused as a whole reports no note of the edit that never happened", () => {
    const noting: Mask = defineMask({
      mode: "structural",
      normalize: (t) => ({ raw: t, notes: [{ key: "cut", text: "22 Zeichen übernommen – der Rest war zu viel." }] }),
      accept: (_raw, at, chars) => ({
        insert: "",
        keep: true,
        refused: { key: "digit", text: "Hier nur Ziffern.", glyph: chars[0] ?? "", at },
      }),
    });
    const r = applyInsert(noting, "", 0, 0, "DE89370x0400440532013000", "paste");
    expect(r.changed).toBe(false);
    expect(r.refused?.key).toBe("digit");
    expect(r.notes).toEqual([]);
  });

  it("the notes a mask returns WITH a refusal stay: only normalisation notes of the unmade edit go", () => {
    const asking: Mask = defineMask({
      mode: "structural",
      normalize: (t) => ({ raw: t, notes: [{ key: "cut", text: "norm note" }] }),
      accept: (_raw, at) => ({
        insert: "",
        keep: true,
        refused: { key: "ask", text: "Meintest du 12,50?", glyph: "", at },
        notes: [{ key: "pick", text: "payload" }],
      }),
    });
    const r = applyInsert(asking, "", 0, 0, "12.50 oder 1.250", "paste");
    expect(r.changed).toBe(false);
    expect(r.notes.map((n) => n.key)).toEqual(["pick"]);
  });

  it("acceptDelete is told the replacing text on a select-and-type", () => {
    const seen: (string | undefined)[] = [];
    const positional: Mask = defineMask({
      mode: "structural",
      acceptDelete: (_raw, _from, _to, incoming) => {
        seen.push(incoming);
        // overtyping the country is a replacement, deleting it is not allowed
        return incoming ? null : { key: "head", text: "Das Länderkürzel bleibt.", glyph: "", at: 0 };
      },
    });
    const typed = applyInsert(positional, "DE89", 0, 2, "A", "type");
    expect(typed.refused).toBe(null);
    expect(seen).toEqual(["A"]);
    const deleted = applyDelete(positional, "DE89", 0, 2, "back");
    expect(deleted.refused?.key).toBe("head");
    expect(seen).toEqual(["A", undefined]);
  });

  it("a refused typed character over a selection leaves the selection's text alone", () => {
    const r = applyInsert(ibanish, "DE8937", 2, 6, "x", "type");
    expect(r.raw).toBe("DE8937");
    expect(r.refused?.key).toBe("digit");
  });

  it("replaces a selection that spans a separator", () => {
    // "DE89 3704" with "89 37" selected (raw 2..6) replaced by typing "1"? refused (letter slot) —
    // select raw 4..6 ("37") and type "5".
    const r = applyInsert(ibanish, "DE893704", 4, 6, "5", "type");
    expect(r.raw).toBe("DE89504");
    expect(r.caret).toBe(5);
  });

  it("pastes over a selection through normalize (spaces, label, full-width digits)", () => {
    const fullWidth = String.fromCharCode(0xff13, 0xff17); // "３７"
    const r = applyInsert(
      ibanish,
      "DE89",
      4,
      4,
      ` ${fullWidth}04 0044 `,
      "paste",
    );
    expect(r.raw).toBe("DE8937040044");
    expect(r.caret).toBe(12);
  });

  it("a paste keeps what fits before an impossible character and reports it", () => {
    const r = applyInsert(ibanish, "DE89", 4, 4, "3704X12", "paste");
    expect(r.raw).toBe("DE893704");
    expect(r.refused?.glyph).toBe("X");
  });

  it("treats a multi-grapheme 'type' (dictation, text replacement) as a paste", () => {
    const r = applyInsert(ibanish, "", 0, 0, "IBAN: DE89 3704", "type");
    expect(r.raw).toBe("DE893704");
  });

  it("reports the limit, never silently: a typed character past it changes nothing", () => {
    const full = "DE89370400440532013000";
    const r = applyInsert(ibanish, full, 22, 22, "1", "type");
    expect(r.changed).toBe(false);
    expect(r.refused).toMatchObject({
      key: "limit",
      text: "22 Stellen sind voll.",
      glyph: "1",
    });
  });

  it("a paste past the limit is cut and says so once", () => {
    const r = applyInsert(
      ibanish,
      "",
      0,
      0,
      "DE8937040044053201300099",
      "paste",
    );
    expect(r.raw).toBe("DE89370400440532013000");
    expect(r.notes.map((n) => n.key)).toContain("limit");
    expect(r.refused).toBe(null); // said once, as a note
  });

  it("uses a mask's whole-value replace (caret in raw space)", () => {
    const m = defineMask({
      mode: "structural",
      accept: (raw, at, chars) =>
        chars === "!"
          ? {
              insert: "",
              refused: null,
              replace: { raw: raw.toUpperCase(), caret: 1 },
            }
          : { insert: chars, refused: null },
    });
    const r = applyInsert(m, "abc", 3, 3, "!", "type");
    expect(r.raw).toBe("ABC");
    expect(r.caret).toBe(1);
  });

  it("applyWhole replaces everything (autofill, prefill)", () => {
    const r = applyWhole(ibanish, "DE12", "de89 3704");
    expect(r.raw).toBe("DE893704");
    expect(r.caret).toBe(8);
  });
});

describe("applyDelete", () => {
  it("backspace right after a group space deletes the digit before the space", () => {
    // display "DE89 |3704": display caret 5 -> raw 4
    const d = groupedDisplay("DE893704", 4);
    const a = d.toRaw(5);
    const r = applyDelete(ibanish, "DE893704", a, a, "back");
    expect(r.raw).toBe("DE83704");
    expect(r.caret).toBe(3);
    expect(r.display).toBe("DE83 704");
  });

  it("forward delete right before a group space deletes the digit after it", () => {
    const d = groupedDisplay("DE893704", 4);
    const a = d.toRaw(4); // "DE89| 3704"
    const r = applyDelete(ibanish, "DE893704", a, a, "fwd");
    expect(r.raw).toBe("DE89704");
    expect(r.caret).toBe(4);
  });

  it("deletes a selection across a separator", () => {
    const r = applyDelete(ibanish, "DE893704", 3, 6, "back");
    expect(r.raw).toBe("DE804");
    expect(r.caret).toBe(3);
  });

  it("does nothing at the edges", () => {
    expect(applyDelete(ibanish, "DE", 0, 0, "back").changed).toBe(false);
    expect(applyDelete(ibanish, "DE", 2, 2, "fwd").changed).toBe(false);
  });

  it("word-deletes one display group backwards and forwards", () => {
    expect(applyDelete(ibanish, "DE893704", 8, 8, "wordBack").raw).toBe("DE89");
    expect(applyDelete(ibanish, "DE8937040044", 4, 4, "wordFwd").raw).toBe(
      "DE890044",
    );
  });

  it("deletes a whole grapheme (an emoji with a modifier) in one backspace", () => {
    const thumbs = String.fromCodePoint(0x1f44d, 0x1f3fd);
    const r = applyDelete(
      emailish,
      `a${thumbs}`,
      1 + thumbs.length,
      1 + thumbs.length,
      "back",
    );
    expect(r.raw).toBe("a");
  });
});

describe("fromNative", () => {
  it("replays a Gboard-style composed word through the engine and refuses once, naming the first", () => {
    // The whole IBAN arrived as one composition: "DE89370O" (letter O in the body).
    const r = fromNative(ibanish, "", "DE89370O");
    expect(r.raw).toBe("DE89370");
    expect(r.refused).toMatchObject({ glyph: "O" });
  });

  it("an Android backspace that only removed a separator deletes the character before it", () => {
    // before: "DE89 3", native backspace removes "3" normally...
    expect(fromNative(ibanish, "DE893", "DE89 ").raw).toBe("DE89");
    // ...and one that removed only the space ("DE89 3704" -> "DE893704") deletes the 9.
    expect(fromNative(ibanish, "DE893704", "DE893704").raw).toBe("DE83704");
  });

  it("maps a native mid-value insert to raw space", () => {
    const r = fromNative(ibanish, "DE893704", "DE89 37104");
    expect(r.raw).toBe("DE8937104");
    expect(r.caret).toBe(7);
  });

  it("an unchanged value is a no-op", () => {
    expect(fromNative(ibanish, "DE893704", "DE89 3704").changed).toBe(false);
  });

  it("light mode: a natively typed impossible character is removed again, with the refusal", () => {
    const r = fromNative(emailish, "max@web.de", "max@@web.de");
    expect(r.raw).toBe("max@web.de");
    expect(r.refused?.key).toBe("at");
  });

  it("light mode: a QuickType insertion with a trailing space is one paste-path insert", () => {
    const m = defineMask({ mode: "light" });
    const r = fromNative(m, "max@", "max@gmail.com ");
    expect(r.raw).toBe("max@gmail.com");
  });

  it("autofill replacing the whole value", () => {
    const r = fromNative(ibanish, "", "DE89 3704 0044 0532 0130 00");
    expect(r.raw).toBe("DE89370400440532013000");
  });
});

describe("createHistory", () => {
  it("coalesces typing into one step and undoes/redoes it", () => {
    const h = createHistory();
    h.record({ raw: "", caret: 0 }, "type", 0, "D");
    h.record({ raw: "D", caret: 1 }, "type", 100, "E");
    h.record({ raw: "DE", caret: 2 }, "type", 200, "8");
    const undone = h.undo({ raw: "DE8", caret: 3 });
    expect(undone).toEqual({ raw: "", caret: 0 });
    expect(h.redo({ raw: "", caret: 0 })).toEqual({ raw: "DE8", caret: 3 });
  });

  it("breaks the typing group on a caret move or a selection replace", () => {
    const h = createHistory();
    h.record({ raw: "DE8", caret: 3 }, "type", 0, "9");
    h.landed({ raw: "DE89", caret: 4 });
    // the caret moved elsewhere before the next character
    h.record({ raw: "DE89", caret: 1 }, "type", 100, "5");
    h.landed({ raw: "D5E89", caret: 2 });
    // a selection replaced by a typed character
    h.record({ raw: "D5E89", caret: 4, selected: true }, "type", 200, "7");
    h.landed({ raw: "D5E87", caret: 5 });
    expect(h.undo({ raw: "D5E87", caret: 5 })).toEqual({ raw: "D5E89", caret: 4 });
    expect(h.undo({ raw: "D5E89", caret: 4 })).toEqual({ raw: "DE89", caret: 1 });
    expect(h.undo({ raw: "DE89", caret: 1 })).toEqual({ raw: "DE8", caret: 3 });
  });

  it("a composed word with a stray character keeps its valid tail and counts the dropped ones", () => {
    const r = fromNative(ibanish, "DE89", "DE89 37O4");
    expect(r.raw).toBe("DE89374");
    expect(r.refused).toMatchObject({ glyph: "O", more: undefined });
  });

  it("breaks a step on a pause, on whitespace, on typing -> deleting, and on every paste", () => {
    const h = createHistory({ pauseMs: 800 });
    h.record({ raw: "", caret: 0 }, "type", 0, "a");
    h.record({ raw: "a", caret: 1 }, "type", 1000, "b"); // pause
    h.record({ raw: "ab", caret: 2 }, "type", 1100, " "); // whitespace
    h.record({ raw: "ab ", caret: 3 }, "delete", 1200); // kind change
    h.record({ raw: "ab", caret: 2 }, "paste", 1300);
    h.record({ raw: "abX", caret: 3 }, "paste", 1301);
    const steps: string[] = [];
    let cur = { raw: "abXY", caret: 4 };
    for (let s = h.undo(cur); s; s = h.undo(cur)) {
      steps.push(s.raw);
      cur = s;
    }
    expect(steps).toEqual(["abX", "ab", "ab ", "ab", "a", ""]);
  });

  it("a new edit after undo clears the redo stack", () => {
    const h = createHistory();
    h.record({ raw: "", caret: 0 }, "paste", 0);
    h.undo({ raw: "x", caret: 1 });
    expect(h.canRedo()).toBe(true);
    h.record({ raw: "", caret: 0 }, "type", 10, "y");
    expect(h.canRedo()).toBe(false);
  });
});

describe("Acceptance.keep", () => {
  const strict = defineMask({
    mode: "structural",
    accept: (_raw, at, chars, kind) =>
      /^\d+$/.test(chars)
        ? { insert: chars, refused: null }
        : {
            insert: "",
            refused: { key: "whole", text: "Das passt nicht ganz hinein.", glyph: chars[0] ?? "", at },
            keep: kind !== "type",
          },
  });

  it("a refused paste over a selection keeps the value and the selection's text", () => {
    const r = applyInsert(strict, "123456", 0, 6, "12O4", "paste");
    expect(r.changed).toBe(false);
    expect(r.raw).toBe("123456");
    expect(r.refused?.key).toBe("whole");
  });

  it("without keep, the same paste empties the selection (the default stays)", () => {
    const loose = defineMask({
      mode: "structural",
      accept: (_raw, at, chars) => ({ insert: "", refused: { key: "x", text: "Nein.", glyph: chars[0] ?? "", at } }),
    });
    expect(applyInsert(loose, "123456", 0, 6, "12O4", "paste").raw).toBe("");
  });
});

describe("Mask.acceptDelete", () => {
  const ops = defineMask({
    mode: "structural",
    accept: (_raw, _at, chars) => ({ insert: chars, refused: null }),
    acceptDelete: (raw, from, to) =>
      /[+]/.test(raw.slice(from, to)) && /,\d*$/.test(raw.slice(0, from)) && /^\d*,/.test(raw.slice(to))
        ? { key: "fuse", text: "Ein Komma pro Betrag reicht.", glyph: "+", at: from }
        : null,
  });

  it("a delete the mask refuses changes nothing and reports why", () => {
    const r = applyDelete(ops, "12,50+3,20", 6, 6, "back");
    expect(r.raw).toBe("12,50+3,20");
    expect(r.changed).toBe(false);
    expect(r.refused?.key).toBe("fuse");
  });

  it("an allowed delete goes through, and a mask without the hook is unchanged", () => {
    expect(applyDelete(ops, "12,50+3,20", 10, 10, "back").raw).toBe("12,50+3,2");
    const plain = defineMask({ mode: "structural", accept: (_r, _a, c) => ({ insert: c, refused: null }) });
    expect(applyDelete(plain, "12,50+3,20", 6, 6, "back").raw).toBe("12,503,20");
  });

  it("typing over a selection asks for that removal first: refused, nothing changes", () => {
    const r = applyInsert(ops, "12,50+3,20", 5, 6, "9", "type");
    expect(r.raw).toBe("12,50+3,20");
    expect(r.refused?.key).toBe("fuse");
    expect(r.refused?.glyph).toBe("9");
    expect(applyInsert(ops, "12,50+3,20", 8, 10, "5", "type").raw).toBe("12,50+3,5");
  });

  it("a native removal (Android backspace) is asked too", () => {
    const r = fromNative(ops, "12,50+3,20", "12,503,20");
    expect(r.raw).toBe("12,50+3,20");
    expect(r.refused?.key).toBe("fuse");
  });
});
