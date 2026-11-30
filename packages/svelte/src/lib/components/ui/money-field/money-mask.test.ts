// The MoneyField's mask through the foundation's edit engine (the same
// applyInsert / applyDelete / applyWhole the binding calls) and its validator.
// The arithmetic and the paste reading have their own suites; this one pins
// the glue: which path an edit takes, what the person reads, where the caret
// lands, and what the field emits.

import { describe, expect, it } from "vitest";
import {
  applyDelete,
  applyInsert,
  applyWhole,
  type Mask,
} from "../smart-field/edit-model.js";
import { HAIRLINE, joinMoneyParts, moneyParts } from "../../../engines/money/format.js";
import { moneyConfig, type MoneySettled } from "./money-expr.js";
import { createMoneyMask, validateMoney } from "./money-mask.js";
import {
  moneyMessagesEn,
} from "./money-messages.js";
import { moneyMessagesDe } from "../../../locales/de/index.js";

const cfg = moneyConfig();
const fmt = (minor: number) => joinMoneyParts(moneyParts(minor, {}));
const BIDI = "Unsichtbare Steuerzeichen entfernt.";

function setup(o: { glyphs?: "typed" | "math"; calculate?: boolean } = {}) {
  const settled: MoneySettled[] = [];
  const c = moneyConfig({ calculate: o.calculate ?? true });
  const mask = createMoneyMask({
    config: () => c,
    messages: () => moneyMessagesDe,
    bidiRemoved: () => BIDI,
    onsettle: (s) => settled.push(s),
    glyphs: () => o.glyphs ?? "typed",
  });
  return { mask, settled };
}

/** Type key by key at the end, like the binding does for insertText. */
function typeAll(mask: Mask, keys: string, from = "") {
  let raw = from;
  const steps: string[] = [];
  for (const k of keys) {
    const r = applyInsert(mask, raw, raw.length, raw.length, k, "type");
    raw = r.raw;
    steps.push(raw);
  }
  return { raw, steps };
}

describe("typing through the engine", () => {
  it("3x4,50 key by key: partial, partial, valid, partial, valid, valid = 1350", () => {
    const { mask } = setup();
    const { steps } = typeAll(mask, "3x4,50");
    const verdicts = steps.map(
      (r) => validateMoney(r, cfg, moneyMessagesDe, fmt).verdict,
    );
    // A lone `3` is a whole amount (handoff open question 1).
    expect(verdicts).toEqual([
      "valid",
      "partial",
      "valid",
      "partial",
      "valid",
      "valid",
    ]);
    expect(
      validateMoney(steps.at(-1)!, cfg, moneyMessagesDe, fmt).canonical,
    ).toBe("1350");
  });

  it("an operator after an operator replaces it (calculator rule), caret after it", () => {
    const { mask } = setup();
    const r1 = applyInsert(mask, "12+", 3, 3, "-", "type");
    expect(r1.raw).toBe("12-");
    expect(r1.caret).toBe(3);
    expect(r1.refused).toBeNull();
    expect(r1.display).toBe("12 - ");
  });

  it("a typed third decimal is refused with the German reason and the glyph", () => {
    const { mask } = setup();
    const r = applyInsert(mask, "12,34", 5, 5, "5", "type");
    expect(r.raw).toBe("12,34");
    expect(r.changed).toBe(false);
    expect(r.refused).toMatchObject({
      key: "moneyThirdDecimal",
      text: "Nur zwei Nachkommastellen – Cent ist Cent.",
      glyph: "5",
      at: 5,
    });
  });

  it("a letter, a leading minus and the € are refused, each with its own reason", () => {
    const { mask } = setup();
    expect(applyInsert(mask, "12", 2, 2, "k", "type").refused?.text).toBe(
      moneyMessagesDe.moneyLetters,
    );
    expect(applyInsert(mask, "", 0, 0, "-", "type").refused?.text).toBe(
      moneyMessagesDe.moneyNoMinus,
    );
    expect(applyInsert(mask, "12", 2, 2, "€", "type").refused?.text).toBe(
      "Das €-Zeichen steht schon da.",
    );
  });

  it("a typed space outside a number is a no-op: no change, no refusal", () => {
    const { mask } = setup();
    const r = applyInsert(mask, "12+", 3, 3, " ", "type");
    expect(r.raw).toBe("12+");
    expect(r.refused).toBeNull();
  });

  it("a typed space inside a number is refused with a line, never dropped", () => {
    const { mask } = setup();
    const r = applyInsert(mask, "12", 2, 2, " ", "type");
    expect(r.raw).toBe("12");
    expect(r.refused?.text).toBe("Ohne Leerzeichen – Komma für die Cent.");
  });

  it("the second point names the point", () => {
    const { mask } = setup();
    expect(applyInsert(mask, "1.", 2, 2, ".", "type").refused?.text).toBe(
      "Ein Punkt pro Betrag reicht.",
    );
  });

  it("calculate=false refuses operators as „Hier gehen nur Ziffern.“", () => {
    const { mask } = setup({ calculate: false });
    expect(applyInsert(mask, "12", 2, 2, "+", "type").refused?.text).toBe(
      "Hier gehen nur Ziffern.",
    );
  });

  it("a delete that would glue two amounts into one unreadable number is refused", () => {
    const { mask } = setup();
    const r = applyDelete(mask, "12,50+3,20", 6, 6, "back");
    expect(r.raw).toBe("12,50+3,20");
    expect(r.refused).toMatchObject({
      key: "moneyWouldFuse",
      glyph: "+",
      text: "Erst eine löschen – sonst kleben sie zusammen.",
    });
    // A selection over the operator too; `12+3` may still become 123.
    expect(applyDelete(mask, "12,50+3,20", 4, 7, "back").refused?.key).toBe(
      "moneyWouldFuse",
    );
    expect(applyDelete(mask, "12+3", 3, 3, "back").raw).toBe("123");
  });

  it("typing over a selection that holds the operator never glues the amounts", () => {
    const { mask } = setup();
    const r = applyInsert(mask, "12,50+3,20", 5, 6, "9", "type");
    expect(r.raw).toBe("12,50+3,20");
    expect(r.refused).toMatchObject({ key: "moneyWouldFuse", glyph: "9" });
    // Over a selection without an operator, typing replaces as usual.
    expect(applyInsert(mask, "12,50+3,20", 6, 7, "9", "type").raw).toBe(
      "12,50+9,20",
    );
  });

  it("backspace right after the display space before an operator deletes the operator", () => {
    const { mask } = setup();
    // Display `12 + ` — the caret after the space is raw index 3.
    const r = applyDelete(mask, "12+", 3, 3, "back");
    expect(r.raw).toBe("12");
  });
});

describe("display", () => {
  it("spaces binary operators, keeps typed glyphs by default", () => {
    const { mask } = setup();
    expect(mask.display("12,50+3x2").text).toBe("12,50 + 3 x 2");
  });

  it("math glyphs on request", () => {
    const { mask } = setup({ glyphs: "math" });
    expect(mask.display("12,50-3*2/4").text).toBe("12,50 − 3 × 2 : 4");
  });

  it("caret maps round-trip over every raw index", () => {
    const { mask } = setup();
    const raw = "12,50+3,20x2";
    const d = mask.display(raw);
    for (let i = 0; i <= raw.length; i++)
      expect(d.toRaw(d.toDisplay(i))).toBe(i);
  });
});

describe("paste, drop and suggestions (the paste path)", () => {
  it("a column becomes a sum with the sentence that says so", () => {
    const { mask } = setup();
    const r = applyInsert(mask, "", 0, 0, "12,50\n3,20\n8,90", "paste");
    expect(r.raw).toBe("12,50+3,20+8,90");
    expect(r.notes.map((n) => n.text)).toEqual([
      "3 Beträge eingefügt und zusammengerechnet.",
    ]);
  });

  it("a summed column says its total when the field can format it", () => {
    const c = moneyConfig({ calculate: true });
    const mask = createMoneyMask({
      config: () => c,
      messages: () => moneyMessagesDe,
      bidiRemoved: () => BIDI,
      onsettle: () => {},
      glyphs: () => "typed",
      format: (minor) => `${(minor / 100).toFixed(2).replace(".", ",")} €`,
    });
    const r = applyInsert(mask, "", 0, 0, "12,50\n3,20\n8,90", "paste");
    expect(r.notes.map((n) => n.text)).toEqual(["3 Beträge eingefügt – zusammen 24,60 €."]);
  });

  it("an amount pasted after a number joins it with +", () => {
    const { mask } = setup();
    const r = applyInsert(mask, "12,50", 5, 5, "8,90 €", "paste");
    expect(r.raw).toBe("12,50+8,90");
    expect(r.caret).toBe(r.raw.length);
  });

  it("a multi-grapheme typed insert (dictation, QuickType) takes the paste path", () => {
    const { mask } = setup();
    expect(applyInsert(mask, "", 0, 0, "EUR 1.234,56", "type").raw).toBe(
      "1.234,56",
    );
  });

  it("removed bidi controls are said with the foundation's sentence", () => {
    const { mask } = setup();
    const r = applyInsert(
      mask,
      "",
      0,
      0,
      String.fromCharCode(0x202e) + "12,50",
      "paste",
    );
    expect(r.raw).toBe("12,50");
    expect(r.notes[0]).toMatchObject({ key: "bidiRemoved", text: BIDI });
  });

  it("a paste with nothing usable is refused and changes nothing", () => {
    const { mask } = setup();
    const r = applyInsert(mask, "12", 2, 2, "Hallo Welt", "paste");
    expect(r.raw).toBe("12");
    expect(r.refused?.text).toMatch(/\S/);
  });

  it("a prefill (applyWhole) reads a display text and a working alike", () => {
    const { mask } = setup();
    expect(applyWhole(mask, "", "24,60").raw).toBe("24,60");
    expect(applyWhole(mask, "", "12,50+3,20+8,90").raw).toBe("12,50+3,20+8,90");
  });

  it("an ambiguous operand can be answered by replacing its range", () => {
    const { mask } = setup();
    const v = validateMoney("2+1,234", cfg, moneyMessagesDe, fmt);
    expect(v.verdict).toBe("partial");
    expect(v.suggestion).toMatchObject({ kind: "chip", confident: false });
    // The chip's raw is the canonical reading (`1.234,00`).
    const r = applyInsert(mask, "2+1,234", 2, 7, "1.234,00", "replace");
    expect(r.raw).toBe("2+1.234,00");
    expect(validateMoney(r.raw, cfg, moneyMessagesDe, fmt).canonical).toBe(
      "123600",
    );
  });
});

describe("settle", () => {
  it("collapses a valid expression to its result and hands the working on", () => {
    const { mask, settled } = setup();
    expect(mask.settle!("12,50+3,20+8,90")).toBe("24,60");
    expect(settled.at(-1)).toMatchObject({
      expression: "12,50 + 3,20 + 8,90",
      expressionRaw: "12,50+3,20+8,90",
      minor: 2460,
      terms: 3,
    });
  });

  it("drops a trailing operator; a plain amount gets its canonical form", () => {
    const { mask } = setup();
    expect(mask.settle!("12,50+")).toBe("12,50");
    expect(mask.settle!("1234,5")).toBe("1.234,50");
  });

  it("a single amount that lost a digit hands on what it was", () => {
    const { mask, settled } = setup();
    expect(mask.settle!("1.234,567")).toBe("1.234,57");
    expect(settled.at(-1)).toMatchObject({
      roundedFrom: "1.234,567",
      rounded: true,
      expression: null,
    });
    mask.settle!("12,50");
    expect(settled.at(-1)?.roundedFrom).toBeNull();
  });

  it("an amount is never closed: it holds until a pause", () => {
    const { mask } = setup();
    expect(mask.closure("12,50")).toBe("open");
    expect(mask.atRest("12+")).toBe(false);
    expect(mask.atRest("12+3")).toBe(true);
  });
});

describe("validateMoney", () => {
  const v = (raw: string) => validateMoney(raw, cfg, moneyMessagesDe, fmt);

  it("progress is NaN (nothing honest to count) and cents are the canonical", () => {
    const r = v("12,50");
    expect(Number.isNaN(r.progress)).toBe(true);
    expect(r.canonical).toBe("1250");
    expect(r.parsed).toEqual({
      cents: 1250,
      expression: null,
      rounded: false,
      terms: 1,
    });
  });

  it("the live sum is the progress voice, with the hairline before €", () => {
    expect(v("12,50+3,20").progressText).toBe(`= 15,70${HAIRLINE}€`);
    expect(v("12,50+").progressText).toBeUndefined();
    expect(v("12,50").progressText).toBeUndefined();
  });

  it("division by zero and a negative result say why; no canonical", () => {
    expect(v("5/0")).toMatchObject({
      verdict: "invalid",
      problem: "Durch null teilen klappt leider nicht.",
      canonical: undefined,
    });
    expect(v("100-150").problem).toBe(moneyMessagesDe.moneyNegative);
  });

  it("bounds are formatted as money in the sentence", () => {
    const c = moneyConfig({ max: 10000 });
    expect(validateMoney("200", c, moneyMessagesDe, fmt).problem).toBe(
      `Höchstens 100,00${HAIRLINE}€.`,
    );
  });

  it("the English pack speaks English", () => {
    expect(validateMoney("5/0", cfg, moneyMessagesEn, fmt).problem).toBe(
      "Can't divide by zero.",
    );
  });
});
