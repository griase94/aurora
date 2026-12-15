/**
 * @vitest-environment node
 *
 * The smart DateField's Mask driven through the foundation edit engine, key
 * by key, as the binding will drive it.
 */
import { describe, it, expect } from "vitest";
import {
  applyDelete,
  applyInsert,
  applyWhole,
  fromNative,
  type EditResult,
} from "../smart-field/edit-model.js";
import { createDateMask as createDateMaskCore } from "./date-mask.js";
import { dateMessagesDe } from "../../../locales/de/index.js";

// These tests pin the German pack of the reference configuration.
const createDateMask = (o: Parameters<typeof createDateMaskCore>[0] = {}) =>
  createDateMaskCore({ messages: dateMessagesDe, ...o });

const TODAY = "2026-09-29";
const mask = createDateMask({ today: TODAY, max: TODAY });

/** Type keys one at a time at the caret; returns every intermediate text. */
function type(keys: string, start: EditResult | null = null, m = mask) {
  let state = start ?? { raw: "", caret: 0 };
  const texts: string[] = [];
  const refused: string[] = [];
  for (const key of keys) {
    const r = applyInsert(m, state.raw, state.caret, state.caret, key, "type");
    state = r;
    texts.push(r.raw);
    if (r.refused) refused.push(r.refused.text);
  }
  return { state, texts, refused };
}

describe("typing digits — the mask, unchanged", () => {
  it("auto-dots eight digits", () => {
    expect(type("15092026").texts).toEqual([
      "1",
      "15.",
      "15.0",
      "15.09.",
      "15.09.2",
      "15.09.20",
      "15.09.202",
      "15.09.2026",
    ]);
  });

  it("pads on the comma keyboard, caret after what was typed", () => {
    const { state } = type("1,5,2026");
    expect(state.raw).toBe("01.05.2026");
    expect(state.caret).toBe(10);
  });

  it("edits mid-string with the caret kept", () => {
    const start = { raw: "15.12.2026", caret: 4 } as EditResult;
    const del = applyDelete(mask, start.raw, 4, 4, "back"); // removes the 1
    expect(del.raw).toBe("15.2.2026");
    const ins = applyInsert(mask, del.raw, del.caret, del.caret, "1", "type");
    expect(ins.raw).toBe("15.12.2026");
    expect(ins.caret).toBe(4); // right after the typed 1
  });
});

describe("backspace after an auto-dot is never stuck", () => {
  it("removes the dot, then the digit", () => {
    const one = applyDelete(mask, "15.", 3, 3, "back");
    expect(one).toMatchObject({ raw: "15", caret: 2 });
    const two = applyDelete(mask, one.raw, one.caret, one.caret, "back");
    expect(two).toMatchObject({ raw: "1", caret: 1 });
  });

  it("the next digit masks again", () => {
    const one = applyDelete(mask, "15.", 3, 3, "back");
    expect(applyInsert(mask, one.raw, 2, 2, "0", "type").raw).toBe("15.0");
  });

  it("an Android backspace that removed only the dot reconciles the same way", () => {
    expect(fromNative(mask, "15.", "15").raw).toBe("15");
  });
});

describe("typing words — letters no longer vanish", () => {
  it("keeps a phrase as typed", () => {
    expect(type("gestern").state.raw).toBe("gestern");
    expect(type("letzten Fr").state.raw).toBe("letzten Fr");
    expect(type("vor 3 Tagen").state.raw).toBe("vor 3 Tagen");
  });

  it("gives the dotted day its space back before the month", () => {
    const { texts } = type("15 März");
    expect(texts.slice(0, 4)).toEqual(["1", "15.", "15.", "15. M"]);
    expect(texts.at(-1)).toBe("15. März");
  });

  it("returns to numeric when the words are deleted again", () => {
    let r = type("15 m").state;
    r = applyDelete(mask, r.raw, r.caret, r.caret, "back");
    expect(r.raw).toBe("15. ");
    const next = applyInsert(mask, r.raw, r.caret, r.caret, "3", "type");
    expect(next.raw).toBe("15.03.");
  });
});

describe("refusal is never silent", () => {
  it("a symbol no date has is refused with its reason; the text stays", () => {
    const r = applyInsert(mask, "15.", 3, 3, "#", "type");
    expect(r).toMatchObject({ raw: "15.", changed: false });
    expect(r.refused).toMatchObject({ key: "date-refused-chars", glyph: "#", text: "‚#‘ gehört nicht in ein Datum." });
  });

  it("a digit after a complete year is kept, so the slip is seen and blamed", () => {
    // Refusing it kept the FIRST four digits: `02.10.20026` posted 2002-10-02.
    const r = applyInsert(mask, "15.09.2026", 10, 10, "1", "type");
    expect(r).toMatchObject({ raw: "15.09.20261", refused: null });
  });

  it("with phrases off, a letter is refused and said", () => {
    const digitsOnly = createDateMask({ today: TODAY, phrases: false });
    const { state, refused } = type("1g", null, digitsOnly);
    expect(state.raw).toBe("1");
    expect(refused).toEqual(["Hier gehen nur Ziffern – die Punkte setzt das Feld."]);
  });
});

describe("paste", () => {
  it.each([
    ["2026-03-15", "15.03.2026"],
    ["15/03/2026", "15.03.2026"],
    ["  15.03.2026 ", "15.03.2026"],
    ["Rechnungsdatum: 15.03.2026", "15.03.2026"],
    ["Datum 15.3.26", "15.03.26"],
    // A no-break space is a space; the paste reads as the same keys typed
    // whatever the space, and typing `15 März` dots the day like any other day.
    ["15\u00a0März", "15. März"],
    ["15.09.2026, 10:30", "15.09.2026"], // a banking time is cut and said, never a fifth year digit
    ["\u200b15.03.2026", "15.03.2026"],
    ["gestern", "gestern"],
  ])("%s → %s", (pasted, raw) => {
    expect(applyInsert(mask, "", 0, 0, pasted, "paste").raw).toBe(raw);
  });

  it.each([
    ["Sa, 03.10.2026", "Sa, 03.10.2026"],
    ["Sa. 3. Okt. 2026", "Sa. 3. Okt. 2026"],
  ])("a weekday before the date is kept for the field to check: %s", (pasted, raw) => {
    expect(applyInsert(mask, "", 0, 0, pasted, "paste").raw).toBe(raw);
  });

  it("an ISO date TYPED key by key reads the same as the pasted one", () => {
    expect(type("2026-10-03").texts).toEqual([
      "2",
      "20.",
      "20.02.",
      "20.02.6",
      "2026-",
      "2026-1",
      "2026-10-",
      "2026-10-",
      "2026-10-0",
      "03.10.2026",
    ]);
    expect(type("20261003").state.raw).toBe("03.10.2026");
    expect(type("20301003").state.raw).toBe("03.10.2030");
  });

  it("a typed zero is never dropped to make a compact date: 20.0220729 keeps its long year", () => {
    // The day-first year 2072 is one a person types, so the ninth digit is a
    // year too long, not the compact 2022-07-29 with the typed „0" thrown away.
    expect(type("20.0220729").state.raw).toBe("20.02.20729");
  });

  it("a real day-month made of four digits stays one; a dash after it says it was a year", () => {
    expect(type("2012").state.raw).toBe("20.12.");
    expect(type("2012-").state.raw).toBe("2012-");
    expect(type("2012-1003").state.raw).toBe("03.10.2012");
  });

  it("a whole replacement (prefill, a step) goes the same way", () => {
    expect(applyWhole(mask, "gestern", "28.09.2026").raw).toBe("28.09.2026");
  });
});

describe("settle, rest and closure", () => {
  it("settles words and year-less dates to TT.MM.JJJJ, leaves the rest standing", () => {
    expect(mask.settle?.("gestern")).toBe("28.09.2026");
    expect(mask.settle?.("15.3.")).toBe("15.03.2026");
    expect(mask.settle?.("31.02.")).toBe("31.02.");
    expect(mask.settle?.("bald")).toBe("bald");
    expect(mask.settle?.("ges")).toBe("ges"); // the ghost is not taken on leave
  });

  it("is at rest on a complete pattern or a resolved phrase, closed only with a four-digit year", () => {
    expect(mask.atRest("15.03.")).toBe(true);
    expect(mask.atRest("15.03.2")).toBe(false);
    expect(mask.atRest("letzten ")).toBe(false);
    expect(mask.atRest("letzten Fr")).toBe(true);
    expect(mask.closure("15.03.2026")).toBe("closed");
    expect(mask.closure("15.03.")).toBe("open");
    expect(mask.closure("gestern")).toBe("open");
  });
});

describe("fromCanonical (seed, remount, re-seed)", () => {
  it("shows an ISO canonical as TT.MM.JJJJ and leaves any other text alone", () => {
    expect(mask.fromCanonical?.("2026-10-03")).toBe("03.10.2026");
    expect(mask.fromCanonical?.("gestern")).toBe("gestern");
    expect(mask.fromCanonical?.("")).toBe("");
  });
});

describe("overtyping a group keeps the other groups", () => {
  const full = "15.03.2026";
  /** Select raw a..b, then type `keys` one by one. */
  function overtype(a: number, b: number, keys: string, start = full) {
    let state = applyInsert(mask, start, a, b, keys[0]!, "type");
    for (const k of keys.slice(1)) state = applyInsert(mask, state.raw, state.caret, state.caret, k, "type");
    return state;
  }

  it("select the day, type 07 → 07.03.2026, caret after the day's dot", () => {
    const r = overtype(0, 2, "07");
    expect(r.raw).toBe("07.03.2026");
    expect(r.caret).toBe(3);
    expect(r.refused).toBeNull();
  });

  it("select the month, type 04 → 15.04.2026", () => {
    const r = overtype(3, 5, "04");
    expect(r.raw).toBe("15.04.2026");
    expect(r.caret).toBe(6);
  });

  it("select the year, type 2025 → 15.03.2025", () => {
    expect(overtype(6, 10, "2025").raw).toBe("15.03.2025");
  });

  it("caret after the day, Backspace twice, 07 → 07.03.2026 with the caret at 3", () => {
    let s = applyDelete(mask, full, 2, 2, "back");
    s = applyDelete(mask, s.raw, s.caret, s.caret, "back");
    expect(s.raw).toBe(".03.2026");
    s = applyInsert(mask, s.raw, s.caret, s.caret, "0", "type");
    s = applyInsert(mask, s.raw, s.caret, s.caret, "7", "type");
    expect(s.raw).toBe("07.03.2026");
    expect(s.caret).toBe(3);
  });

  it("a digit in a full group overwrites the next one; at a full group's end it goes on into the next group", () => {
    expect(applyInsert(mask, full, 0, 0, "2", "type")).toMatchObject({ raw: "25.03.2026", caret: 1 });
    // 13 is no month: kept and named by the reader, never refused.
    expect(applyInsert(mask, full, 2, 2, "1", "type")).toMatchObject({ raw: "15.13.2026", refused: null });
    expect(applyInsert(mask, full, 8, 8, "1", "type")).toMatchObject({ raw: "15.03.2016", caret: 9 });
  });

  it("a separator pads its group and moves on; a digit typed at the end is a fifth year digit", () => {
    expect(applyInsert(mask, "1..2026", 1, 1, ",", "type")).toMatchObject({ raw: "01..2026", caret: 3 });
    expect(applyInsert(mask, full, 10, 10, "7", "type").raw).toBe("15.03.20267");
  });
});


describe("digits only, as the iPhone number pad types", () => {
  // The number pad has no dot key: the structure must form itself, and a digit
  // that can only make an impossible day is refused where it is typed.
  it.each([
    ["9102026", "09.10.2026"],
    ["4102026", "04.10.2026"],
    ["1532026", "15.03.2026"],
    ["3092026", "30.09.2026"],
    ["31122026", "31.12.2026"],
  ])("%s reads %s", (keys, want) => {
    expect(type(keys).state.raw).toBe(want);
  });

  it("a first digit that can only be a whole day or month forms its group at once", () => {
    expect(type("9").texts).toEqual(["09."]);
    expect(type("15.3").texts.at(-1)).toBe("15.03.");
    expect(type("153").texts).toEqual(["1", "15.", "15.03."]);
  });

  it("15.3 then 2026 types the year after the month, never into it", () => {
    const { state } = type("2026", { raw: "15.03.", caret: 6 } as EditResult);
    expect(state.raw).toBe("15.03.2026");
  });

  it.each([
    ["32", "32."],
    ["39", "39."],
    ["00", "00."],
    ["1513", "15.13."],
    ["1519", "15.19."],
    ["1500", "15.00."],
    ["3002", "30.02."],
    ["3104", "31.04."],
    ["2902", "29.02."],
    ["3112", "31.12."],
  ])("%s is kept as typed (%s): no refusal, no carry, the reader names it", (keys, want) => {
    const r = type(keys);
    expect(r.state.raw).toBe(want);
    expect(r.refused).toEqual([]);
  });

  it("a month typed before the day is settled: 3 waits for the second digit, 31 stays a day", () => {
    expect(type("3").texts).toEqual(["3"]);
    expect(type("31").texts).toEqual(["3", "31."]);
    expect(type("30").texts).toEqual(["3", "30."]);
  });

  it("year first still works: 2026-10-03 and 20261003", () => {
    expect(type("2026-").state.raw).toBe("2026-");
    expect(type("2026-10-03").state.raw).toBe("03.10.2026");
    expect(type("2026.10.03").state.raw).toBe("03.10.2026");
    expect(type("2026/10/03").state.raw).toBe("03.10.2026");
  });

  it("a compact 19th or 20th is the day first, never a year", () => {
    expect(type("2032026").state.raw).toBe("20.03.2026");
    expect(type("1932026").state.raw).toBe("19.03.2026");
    expect(type("2052026").state.raw).toBe("20.05.2026");
    expect(type("2022026").state.raw).toBe("20.02.2026");
    expect(type("2026").state.raw).toBe("20.02.6");
  });

  it("a year-first date with dots or slashes reads the same pasted as typed", () => {
    for (const text of ["2026.10.03", "2026/10/03", "2026-10-03", "20261003", "2032026"])
      expect(applyWhole(mask, "", text).raw).toBe(type(text).state.raw);
  });

  it("a paste reads exactly as the same keys typed", () => {
    for (const text of ["99.99.9999", "9102026", "12.31.2025", "3/15/2026", "121.0.2026"])
      expect(applyWhole(mask, "", text).raw).toBe(type(text).state.raw);
  });

  it("a letter after a complete date is refused; a glued tail on a paste is cut and said", () => {
    const stray = type("x", { raw: "01.01.2026", caret: 10 } as EditResult);
    expect(stray.state.raw).toBe("01.01.2026");
    expect(stray.refused).toEqual(["Das Datum ist schon komplett."]);
    const pasted = applyWhole(mask, "", "15.03.2026abc");
    expect(pasted.raw).toBe("15.03.2026");
  });
});

describe("month first (en-US)", () => {
  const us = createDateMaskCore({ today: TODAY, order: { order: "mdy", separator: "/" } });

  it("types month, day, year with slashes", () => {
    expect(type("03152026", null, us).state.raw).toBe("03/15/2026");
    expect(type("3152026", null, us).state.raw).toBe("03/15/2026");
  });

  it("reads a pasted short date and ISO alike", () => {
    expect(applyWhole(us, "", "3/15/26").raw).toBe("03/15/26");
    expect(applyWhole(us, "", "2026-03-15").raw).toBe("03/15/2026");
  });

  it("edits one group in place", () => {
    const r = applyInsert(us, "03/15/2026", 3, 5, "07", "type");
    expect(r.raw).toBe("03/07/2026");
  });

  it("shows a seeded ISO value month first and settles it", () => {
    expect(us.fromCanonical!("2026-03-15")).toBe("03/15/2026");
    expect(us.settle!("3/15/26")).toBe("03/15/2026");
  });
});
