// @vitest-environment node
//
// What the field must never do: read an amount nobody typed. Each line here is
// a text that was once read as another amount, or its nearest neighbour that
// has to go on reading. The rule behind them: a text with one reading is read,
// a text with two is asked about or refused, and what the field holds is what
// it shows.
import { describe, expect, it } from "vitest";
import {
  applyDelete,
  applyInsert,
  type Mask,
} from "../smart-field/edit-model.js";
import {
  evaluateMoney,
  moneyConfig,
  settleMoney,
  type MoneyConfig,
} from "./money-expr.js";
import { createMoneyMask } from "./money-mask.js";
import { moneyMessagesEn } from "./money-messages.js";
import { parseMoneyText, pasteInto } from "./money-paste.js";

const CFG = {
  de: moneyConfig(),
  deNeg: moneyConfig({ allowNegative: true }),
  en: moneyConfig({ locale: "en-US" }),
  enNeg: moneyConfig({ locale: "en-US", allowNegative: true }),
  tnd: moneyConfig({ currency: "TND" }),
  jpy: moneyConfig({ currency: "JPY" }),
  inr: moneyConfig({ locale: "en-IN", currency: "INR" }),
} satisfies Record<string, MoneyConfig>;
type Cfg = keyof typeof CFG;

const maskOf = (c: Cfg): Mask =>
  createMoneyMask({
    config: () => CFG[c],
    messages: () => moneyMessagesEn,
    bidiRemoved: () => "",
  });

/** Type `keys` one after the other into a field that holds `from`. */
function type(c: Cfg, keys: string, from = "", at = from.length) {
  const mask = maskOf(c);
  let raw = from;
  let caret = at;
  const refused: string[] = [];
  for (const k of keys) {
    const r = applyInsert(mask, raw, caret, caret, k, "type");
    raw = r.raw;
    caret = r.caret;
    if (r.refused) refused.push(r.refused.key);
  }
  return { raw, caret, refused, left: settleMoney(raw, CFG[c]) };
}

/** Backspace `n` times from `at`. */
function back(c: Cfg, from: string, n: number, at = from.length) {
  const mask = maskOf(c);
  let raw = from;
  let caret = at;
  for (let i = 0; i < n; i++)
    ({ raw, caret } = applyDelete(mask, raw, caret, caret, "back"));
  return { raw, caret, left: settleMoney(raw, CFG[c]) };
}

describe("a held text with two readings has none", () => {
  it.each<[Cfg, string]>([
    ["de", "0.250"],
    ["de", "0.005"],
    ["de", "00.500"],
    ["de", "01.234"],
    ["de", "0.123.456"],
    ["de", "0.250,00"],
    ["de", "0,250.00"],
    ["de", ".234"],
    ["de", "01.50"],
    ["de", "01.09"],
    ["de", "1.2,50"],
    ["de", "1.24,50"],
    ["de", "1.2.3,50"],
    ["de", "12.50,13"],
    ["de", "1,.23"],
    ["de", "4,50×0.250"],
    ["en", "0,250"],
    ["en", "0,250.00"],
    ["en", "0,123,456"],
    ["en", "1,2.50"],
    ["tnd", "0.250"],
    ["jpy", "0.250"],
  ])("%s %j is refused", (c, text) => {
    expect(evaluateMoney(text, CFG[c])).toMatchObject({
      verdict: "invalid",
      minor: null,
      issue: { key: "moneyUnreadable" },
    });
  });

  it.each<[Cfg, string, number]>([
    ["de", "0,25", 25],
    ["de", "0.25", 25],
    ["de", "0,250", 25],
    ["de", "12.50", 1250],
    ["de", "1.234", 123400],
    ["de", "1.234,5", 123450],
    ["de", "1,234.50", 123450],
    ["de", "01,50", 150],
    ["de", "007", 700],
    ["en", "0.25", 25],
    ["en", "01.50", 150],
    ["en", "1,234.50", 123450],
    ["en", "1.234,50", 123450],
    ["tnd", "0,250", 250],
    ["tnd", "1.250", 1250000],
    ["jpy", "1.234", 1234],
    ["inr", "12,34,567.50", 123456750],
    ["inr", "1,234,567.50", 123456750],
  ])("%s %j still reads as %i", (c, text, minor) => {
    expect(evaluateMoney(text, CFG[c])).toMatchObject({
      verdict: "valid",
      minor,
    });
  });

  it("lakhs are groups only where the locale writes them", () => {
    expect(evaluateMoney("12,34,567.50", CFG.en).verdict).toBe("invalid");
  });
});

describe("typed key by key", () => {
  it.each<[Cfg, string, string, string]>([
    // The third key is refused on the spot, so the field shows what it has.
    ["de", "0.250", "0.25", "0,25"],
    ["de", "0.005", "0.00", "0,00"],
    ["de", "0.123.456", "0.12", "0,12"],
    ["de", "0.250,00", "0.25", "0,25"],
    ["en", "0,250", "0,25", "0.25"],
    ["de", "4,50x0.250", "4,50x0.25", "1,13"],
  ])("%s %j holds %j and leaves as %s", (c, keys, raw, left) => {
    const r = type(c, keys);
    expect(r.raw).toBe(raw);
    expect(r.refused).toContain("moneyThirdDecimal");
    expect(r.left.raw).toBe(left);
  });

  it.each<[Cfg, string]>([
    ["de", "00.500"],
    ["de", "01.234"],
    ["tnd", "0.250"],
  ])("%s %j stays as typed, marked unreadable, and is no amount", (c, keys) => {
    const r = type(c, keys);
    expect(r.left.minor).toBeNull();
    expect(r.left.raw).toBe(r.raw);
    expect(r.left.eval.issue?.key).toBe("moneyUnreadable");
  });

  it("what is typed in the usual ways reads as before", () => {
    for (const [c, keys, left] of [
      ["de", "1234,50", "1.234,50"],
      ["de", "1.234,50", "1.234,50"],
      ["de", "1.234.567,89", "1.234.567,89"],
      ["de", "12.50", "12,50"],
      ["de", "0.99", "0,99"],
      ["en", "1,234.50", "1,234.50"],
      ["en", "12,50", "12.50"],
      ["jpy", "1234", "1.234"],
    ] as const) {
      const r = type(c, keys);
      expect(r.refused, keys).toEqual([]);
      expect(r.left.raw, keys).toBe(left);
    }
  });

  it("the field holds the digits it took, in their order, whatever is typed", () => {
    const mask = maskOf("de");
    const walk = (raw: string, took: string, left: number) => {
      const digits = (t: string) => t.replace(/\D/g, "");
      expect(digits(raw), raw).toBe(took);
      const s = settleMoney(raw, CFG.de);
      // Left with an amount, it shows the same digits; without one, the text stays.
      if (s.minor === null) expect(s.raw === raw || s.raw === "", raw).toBe(true);
      else expect(Number(digits(s.raw)), raw).toBe(s.minor);
      if (left === 0) return;
      for (const k of "015,.") {
        const r = applyInsert(mask, raw, raw.length, raw.length, k, "type");
        if (r.refused) expect(r.raw, `${raw} + ${k}`).toBe(raw);
        // A separator typed first brings its own zero (`0,`).
        else walk(r.raw, took === "" && !/\d/.test(k) ? digits(r.raw) : took + digits(k), left - 1);
      }
    };
    walk("", "", 6);
  });

  it("only the ten digits are digits: a raised 2 does not make 12 a 122", () => {
    for (const ch of ["²", "⁵", "①", "½"]) {
      const r = type("de", `12${ch}`);
      expect(r.raw, ch).toBe("12");
      expect(r.refused, ch).toEqual(["moneyLetters"]);
    }
  });
});

describe("an edit inside a grouped amount", () => {
  it.each<[Cfg, string, number, string, string]>([
    ["de", "1.234,00", 4, "123", "123,00"],
    ["de", "1.234,00", 5, "12", "12,00"],
    ["de", "1.234.567,00", 4, "123.456", "123.456,00"],
    ["en", "1,234.00", 4, "123", "123.00"],
    ["jpy", "1.234", 1, "123", "123"],
    ["tnd", "1.234,500", 5, "123", "123,000"],
    // Lakhs are read; the field itself writes groups of three.
    ["inr", "12,34,567.00", 4, "123,456", "123,456.00"],
  ])("%s %j, %i times backspace, holds %j", (c, from, n, raw, left) => {
    const r = back(c, from, n);
    expect(r.raw).toBe(raw);
    expect(r.left.raw).toBe(left);
  });

  it("goes on typing where it was cut", () => {
    const cut = back("de", "1.234,00", 4);
    expect(type("de", "5", cut.raw, cut.caret).left.raw).toBe("1.235,00");
  });

  it("takes back the last key to the text before it", () => {
    const mask = maskOf("de");
    const typed = applyInsert(mask, "1.23", 4, 4, "4", "type");
    expect(typed.raw).toBe("1.234");
    expect(applyDelete(mask, typed.raw, 5, 5, "back").raw).toBe("1.23");
  });

  it("typing over a selection keeps the digits that stay", () => {
    const mask = maskOf("de");
    expect(applyInsert(mask, "1.234", 2, 5, "5", "type").raw).toBe("15");
  });

  it("a point that would leave two readings is refused at the key", () => {
    const mask = maskOf("de");
    const r = applyInsert(mask, "12,50", 1, 1, ".", "type");
    expect(r.raw).toBe("12,50");
    expect(r.refused?.key).toBe("moneyGroupOfThree");
    // One that marks a whole group sets them all.
    expect(applyInsert(mask, "1234567,50", 1, 1, ".", "type").raw).toBe(
      "1.234.567,50",
    );
  });

  // The claim behind every line above, over every edit: a grouping mark is
  // punctuation, so an edit reads the same with and without it.
  const plain = (s: string, c: Cfg) => s.replaceAll(CFG[c].other, "");
  const settled: [Cfg, string][] = [
    ["de", "1.234,50"],
    ["de", "1.000,05"],
    ["de", "12.345.678,90"],
    ["de", "100.000"],
    ["en", "1,234,567.89"],
    ["tnd", "1.234,567"],
    ["jpy", "1.234.567"],
    ["inr", "12,34,567.50"],
  ];

  it.each(settled)("%s %j: every deletion reads as in the plain text", (c, raw) => {
    const mask = maskOf(c);
    for (let a = 0; a < raw.length; a++) {
      for (let b = a + 1; b <= raw.length; b++) {
        const r = applyDelete(mask, raw, a, b, "back");
        const want = evaluateMoney(
          plain(raw.slice(0, a), c) + plain(raw.slice(b), c),
          CFG[c],
        );
        const got = evaluateMoney(r.raw, CFG[c]);
        const what = `${raw} without ${a}–${b} holds ${r.raw}`;
        expect(got.minor, what).toBe(want.minor);
        expect(got.verdict, what).toBe(want.verdict);
        // The caret stands where the text was cut.
        expect(plain(r.raw.slice(0, r.caret), c), what).toBe(
          plain(raw.slice(0, a), c),
        );
      }
    }
  });

  it.each(settled)("%s %j: every digit put in reads as in the plain text", (c, raw) => {
    const mask = maskOf(c);
    for (let at = 0; at <= raw.length; at++) {
      for (const d of "09") {
        const r = applyInsert(mask, raw, at, at, d, "type");
        const what = `${raw} with ${d} at ${at} holds ${r.raw}`;
        if (r.refused) {
          expect(r.raw, what).toBe(raw);
          continue;
        }
        const want = plain(raw.slice(0, at), c) + d + plain(raw.slice(at), c);
        expect(evaluateMoney(r.raw, CFG[c]).minor, what).toBe(
          evaluateMoney(want, CFG[c]).minor,
        );
        expect(plain(r.raw.slice(0, r.caret), c), what).toBe(
          plain(raw.slice(0, at), c) + d,
        );
      }
    }
  });
});

describe("a pasted text, and the same text posted without JavaScript", () => {
  const run = (c: Cfg, text: string) => {
    const r = pasteInto("", 0, 0, text, CFG[c]);
    const pick = r.notes.find((n) => n.key === "moneyPastePick");
    return {
      raw: r.raw,
      refused: r.refused?.key,
      picks:
        pick?.key === "moneyPastePick" ? pick.choices.map((q) => q.raw) : null,
      posted: parseMoneyText(text, CFG[c]),
    };
  };
  /** Neither the field nor the server has an amount, and the post says so. */
  const noAmount = (r: ReturnType<typeof run>, text: string) => {
    expect(r.raw).toBe("");
    expect(r.posted.minor).toBeNull();
    expect(r.posted.eval.verdict).not.toBe("empty");
    expect(r.posted.eval.issue).toBeTruthy();
    expect(r.posted.raw).toBe(text.trim());
  };

  it.each<[Cfg, string]>([
    ["de", "0.250"],
    ["de", "0.005"],
    ["de", "00.500"],
    ["de", "01.234"],
    ["de", "0.123.456"],
    ["de", "0.250,00"],
    ["de", "0,250.00"],
    ["de", "0,123,456"],
    ["en", "0,250"],
    ["de", "1.2,50"],
    ["en", "1.2,50"],
    ["de", "1,2.50"],
    ["en", "1,2.50"],
    ["de", "1.25,00"],
    ["en", "1.25,00"],
    ["de", "1.2.3,50"],
    ["en", "1.2.3,50"],
    ["de", "12.50,13"],
    ["en", "12.50,13"],
    ["de", "01.09"],
    ["de", "0 250"],
    ["de", "1250 000"],
    ["de", "0.25O"],
    ["de", "1250²"],
    ["de", "12½ €"],
    ["de", "3 x 12 50"],
    ["de", "089/123456"],
    ["deNeg", "089-123456"],
  ])("%s %j is refused", (c, text) => {
    const r = run(c, text);
    expect(r.refused).toBe("moneyUnreadablePaste");
    expect(r.picks).toBeNull();
    noAmount(r, text);
  });

  it.each<[Cfg, string]>([
    ["en", "09/01/2026"],
    ["de", "01-09-2026"],
    ["deNeg", "01-09-2026"],
    ["de", "2026-09-01"],
    ["de", "12:30"],
  ])("%s %j is a day or a time, not a calculation", (c, text) => {
    const r = run(c, text);
    expect(r.refused).toBe("moneyNoAmount");
    noAmount(r, text);
  });

  it.each<[Cfg, string, string[]]>([
    ["de", "01.09.2026 250,00", ["250,00"]],
    ["de", "01.09.2026\t250,00", ["250,00"]],
    ["de", "2026-09-01 12,50", ["12,50"]],
    ["en", "09/01/2026 12.50", ["12.50"]],
    ["de", "4711 250,00", ["250,00"]],
    ["de", "4711\t250,00", ["250,00"]],
    ["de", "4711, 250,00", ["250,00"]],
    ["de", "4711 / 250,00", ["250,00"]],
    ["de", "4711 -250,00", ["250,00"]],
    ["deNeg", "4711 -250,00", ["-250,00"]],
    ["de", "Rechnung 4711 250,00 €", ["250,00"]],
    ["de", "Rechnung\t4711\t250,00", ["250,00"]],
    ["de", "4711\t250,00\n4712\t13,00", ["250,00"]],
    ["de", "1€ 250,00 €", ["1,00", "250,00"]],
    ["de", "12⁵⁰ €", ["12,50"]],
    // A spaced thousand and a number beside an amount look the same: both.
    ["en", "Sep 1 250.00", ["1,250.00", "250.00"]],
    ["de", "Pos 3 250,00 €", ["3.250,00", "250,00"]],
  ])("%s %j is never glued: it asks with %j", (c, text, picks) => {
    const r = run(c, text);
    expect(r.refused).toBeUndefined();
    expect(r.picks).toEqual(picks);
    noAmount(r, text);
  });

  it.each<[Cfg, string, string]>([
    ["de", "12,-", "12,00"],
    ["deNeg", "12,-", "12,00"],
    ["de", "12,-- €", "12,00"],
    ["de", "1.234,-", "1.234,00"],
    ["de", "1 234,56", "1.234,56"],
    ["de", "Summe: 1 234,56 EUR", "1.234,56"],
    ["de", "€ 0,25", "0,25"],
    ["en", "$0.25", "0.25"],
    ["de", "12 500", "12.500,00"],
  ])("%s %j still reads as %s", (c, text, raw) => {
    const cfg = text.includes("$")
      ? moneyConfig({ locale: "en-US", currency: "USD" })
      : CFG[c];
    const r = pasteInto("", 0, 0, text, cfg);
    expect(r.raw).toBe(raw);
    expect(r.notes.map((n) => n.key)).not.toContain("moneySignDropped");
    expect(parseMoneyText(text, cfg).raw).toBe(raw);
  });

  it("a fraction stays a calculation and is not summed", () => {
    expect(run("de", "10 / 3").raw).toBe("10/3");
    expect(run("de", "10 / 3").posted.minor).toBe(333);
  });

  it("an unreadable factor stays in the calculation and is marked, not worked out", () => {
    const r = run("de", "4,50 × 0.250");
    expect(r.raw).toBe("4,50×0.250");
    expect(evaluateMoney(r.raw, CFG.de).minor).toBeNull();
    expect(r.posted.minor).toBeNull();
  });

  it("an empty post is still empty", () => {
    for (const t of ["", "  ", "\n"])
      expect(parseMoneyText(t, CFG.de).eval.verdict, JSON.stringify(t)).toBe(
        "empty",
      );
  });
});
