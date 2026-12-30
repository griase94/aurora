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
  applyWhole,
  type Mask,
} from "../smart-field/edit-model.js";
import {
  evaluateMoney,
  markCuts,
  moneyConfig,
  readCuts,
  settleMoney,
  type MoneyConfig,
} from "./money-expr.js";
import { createMoneyMask, validateMoney } from "./money-mask.js";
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

  it("a digit inside a whole grouped amount moves the groups", () => {
    expect(type("de", "9", "1.234", 3).raw).toBe("12.934");
    // Three decimals: `1277.567` would be 1.277,567 dinars, not 1.277.567.
    expect(type("tnd", "7", "127.567", 3).raw).toBe("1.277.567");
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

  /** The same key in the grouped text and in the plain one, compared. A mask remembers the last key, so each has its own. */
  const press = (c: Cfg, [mask, mask2]: [Mask, Mask], a: Held, b: Held, key: string, what: string) => {
    const at = { raw: a.raw, caret: a.caret };
    const g =
      key === "⌫"
        ? applyDelete(mask, a.raw, a.caret, a.caret, "back")
        : applyInsert(mask, a.raw, a.caret, a.caret, key, "type");
    // Taking out a mark takes out no digit.
    const markOnly = key === "⌫" && a.raw[a.caret - 1] === CFG[c].other;
    const p = markOnly
      ? { ...b, refused: null }
      : key === "⌫"
        ? applyDelete(mask2, b.raw, b.caret, b.caret, "back")
        : applyInsert(mask2, b.raw, b.caret, b.caret, key, "type");
    if (g.refused) {
      expect(g.raw, what).toBe(at.raw);
      // Refused here only: a digit more in a whole amount breaks its last group.
      if (!p.refused) {
        expect(g.refused.key, what).toBe("moneyGroupOfThree");
        expect(a.raw[a.caret] ?? "", what).not.toMatch(/\d/);
      }
      return null;
    }
    expect(p.refused, what).toBeNull();
    const [got, want] = [g, p].map((r) => evaluateMoney(r.raw, CFG[c]));
    expect([got!.verdict, got!.minor], `${what}: ${g.raw} for ${p.raw}`).toEqual([
      want!.verdict,
      want!.minor,
    ]);
    expect(plain(g.raw.slice(0, g.caret), c), what).toBe(plain(p.raw.slice(0, p.caret), c));
    return [
      { raw: g.raw, caret: g.caret },
      { raw: p.raw, caret: p.caret },
    ] as const;
  };
  interface Held {
    raw: string;
    caret: number;
  }

  it.each(settled)("%s %j: every key anywhere means what it means in the plain text", (c, raw) => {
    for (let at = 0; at <= raw.length; at++) {
      for (const keys of ["0", "9", "+", "-", ":", "321+", "1500+", `321${CFG[c].decimal}5`, `⌫${CFG[c].decimal}`]) {
        const masks: [Mask, Mask] = [maskOf(c), maskOf(c)];
        let held: readonly [Held, Held] | null = [
          { raw, caret: at },
          { raw: plain(raw, c), caret: plain(raw.slice(0, at), c).length },
        ];
        for (const k of keys)
          held = held && press(c, masks, held[0], held[1], k, `${raw} at ${at}: ${keys}`);
      }
    }
  });

  it("nor do many keys in a row lose or move a digit", () => {
    // A fixed walk (a linear congruential generator), so a failure repeats.
    let seed = 7;
    const next = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (const [c, raw] of settled) {
      for (let run = 0; run < 200; run++) {
        const masks: [Mask, Mask] = [maskOf(c), maskOf(c)];
        const caret = next(raw.length + 1);
        let held: readonly [Held, Held] = [
          { raw, caret },
          { raw: plain(raw, c), caret: plain(raw.slice(0, caret), c).length },
        ];
        for (let step = 0; step < 12; step++) {
          const key = ["1", "0", "7", "⌫", "⌫", "+", CFG[c].decimal][next(7)]!;
          const what = `${c} ${run}/${step}: ${held[0].raw} | ${held[1].raw} at ${held[0].caret}, ${key}`;
          held = press(c, masks, held[0], held[1], key, what) ?? held;
          if (evaluateMoney(held[0].raw, CFG[c]).issue?.key === "moneyUnreadable") break;
        }
      }
    }
  });

  it.each<[Cfg, string, number, string, string, string]>([
    ["de", "1.234,50", 0, "321+", "321+1.234,50", "1.555,50"],
    ["de", "1.234,50", 0, "1500+", "1.500+1.234,50", "2.734,50"],
    ["de", "1.234,50", 0, "321,50", "321,50+1.234,50", "1.556,00"],
    ["en", "1,234.50", 0, "321.50", "321.50+1,234.50", "1,556.00"],
    ["de", "12,50+1.234,50", 6, "321,50", "12,50+321,50+1.234,50", "1.568,50"],
    ["de", "1.234,50", 4, "+", "123+4,50", "127,50"],
  ])("%s %j, typed at %i: %j holds %j", (c, from, at, keys, raw, left) => {
    const r = type(c, keys, from, at);
    expect(r.refused).toEqual([]);
    expect(r.raw).toBe(raw);
    expect(r.left.raw).toBe(left);
  });

  it("a deleted comma can be typed again", () => {
    const cut = back("de", "1.234,50", 1, 6);
    expect(cut.raw).toBe("123.450");
    const again = type("de", ",", cut.raw, cut.caret);
    expect(again).toMatchObject({ raw: "1.234,50", caret: 6, refused: [] });
  });

  it("the caret stands behind a mark that was just typed", () => {
    const r = type("de", ".", "1234567,50", 1);
    expect(r).toMatchObject({ raw: "1.234.567,50", caret: 2 });
  });

  it("a broken text is left as it is, never tidied into an amount", () => {
    expect(type("de", "9", "1.2,3,4", 3).raw).toBe("1.29,3,4");
  });

  it("only the very last key is taken back, not one from before a paste or a cut", () => {
    const mask = maskOf("de");
    applyInsert(mask, "1.23", 4, 4, "4", "type");
    applyInsert(mask, "", 0, 0, "1.234", "paste");
    expect(applyDelete(mask, "1.234", 5, 5, "back").raw).toBe("123");
    applyInsert(mask, "1.23", 4, 4, "4", "type");
    applyDelete(mask, "7", 1, 1, "back");
    expect(applyDelete(mask, "1.234", 5, 5, "back").raw).toBe("123");
  });

  it("two amounts that would run together keep their operator, groups or not", () => {
    const mask = maskOf("de");
    expect(applyDelete(mask, "1.234,50+3,20", 9, 9, "back").refused?.key).toBe("moneyWouldFuse");
    // Without decimals they make one amount: 1.234 and 5 are 12.345.
    expect(applyDelete(mask, "1.234+5", 6, 6, "back")).toMatchObject({ raw: "12.345", refused: null });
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
    ["de", "+49 171 234 567"],
    ["de", "15/10/26 250"],
    ["en", "10/15 250"],
    ["de", "1,5 Mio. €"],
    ["de", "2,5 Tsd. €"],
    ["de", "12,50 k€"],
    ["de", "1,5 T€"],
    ["de", "1,5 TEUR"],
    ["en", "$1.5 M"],
    ["de", "7,5 % 250"],
    ["de", "2,5 h 250"],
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
    ["de", "10/2026"],
    ["de", "16.12.2026"],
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
    // Perhaps a sum after all: what it comes to is one of the answers.
    ["de", "4711 / 250,00", ["250,00", "18,84"]],
    ["de", "119 / 1,19", ["1,19", "100,00"]],
    ["de", "4711 -250,00", ["250,00", "4.461,00"]],
    ["deNeg", "4711 -250,00", ["-250,00", "4.461,00"]],
    ["de", "4711- 250,00", ["250,00", "4.461,00"]],
    // A colon after a number is punctuation; a day or a time is no part of a sum.
    ["de", "4711: 250,00 €", ["250,00"]],
    ["deNeg", "2026-10-15 250,00", ["250,00"]],
    ["deNeg", "15-10-26 250,00", ["250,00"]],
    ["de", "16.12.2026 - 250,00", ["250,00"]],
    ["de", "12:30 250,00", ["250,00"]],
    ["en", "10/15 250.00", ["15,250.00", "250.00"]],
    ["de", "2026-1234 – 250,00 €", ["250,00", "542,00"]],
    ["de", "100 - 20,50", ["20,50", "79,50"]],
    ["de", "2026-1234\n250,00 €", ["250,00", "792,00"]],
    ["de", "12,50 + 3,20\n5,00", ["5,00", "15,70"]],
    ["de", "250,00 € / 4711", ["250,00", "0,05"]],
    ["de", "10/2026\n250,00 €", ["250,00"]],
    ["de", "4711\nBäcker 250,00", ["250,00"]],
    ["de", "3x: 250,00", ["250,00"]],
    ["de", "3x:250,00", ["250,00"]],
    ["de", "4711 +250,00", ["250,00", "4.961,00"]],
    // `,-` says no cents, wherever the text goes on.
    ["de", "250,- 47", ["250,00"]],
    ["de", "250,- 15.10", ["250,00", "15,10"]],
    // An amount before a comma or at the end of a sentence is one of them.
    ["de", "Miete 250,00, Strom 80,00", ["250,00", "80,00"]],
    ["de", "Summe 250,00. Skonto 5,00", ["250,00", "5,00"]],
    ["de", "2,5 h à 12,00 €", ["12,00"]],
    ["de", "1. 250 €", ["1.250,00", "250,00"]],
    ["de", "2. 480", ["2.480,00", "480,00"]],
    // A list of amounts writes them alike.
    ["de", "15.10\t250 €", ["15,10", "250,00"]],
    ["de", "15.10 / 250,00", ["15,10", "250,00", "0,06"]],
    ["de", "15.10 250,00", ["15,10", "250,00"]],
    ["de", "1,5 250,00", ["1,50", "250,00"]],
    ["de", "12, 50", ["12,50", "62,00"]],
    ["de", "1.234, 50", ["1.234,50", "1.284,00"]],
    ["de", "1, 250", ["1.250,00", "1,25", "251,00"]],
    ["en", "1, 250", ["1,250.00", "251.00"]],
    ["en", "1, 250.00", ["1,250.00", "250.00"]],
    ["de", "Rechnung 4711 250,00 €", ["250,00"]],
    ["de", "Rechnung\t4711\t250,00", ["250,00"]],
    ["de", "1€ 250,00 €", ["1,00", "250,00"]],
    ["de", "1€250,00", ["1,00", "250,00"]],
    ["de", "12⁵⁰ €", ["12,50"]],
    ["de", "1.234⁵⁰ €", ["1.234,50"]],
    // A spaced thousand and a number beside an amount look the same: both.
    ["en", "Sep 1 250.00", ["1,250.00", "250.00"]],
    ["de", "Pos 3 250,00 €", ["3.250,00", "250,00"]],
    ["de", "Nr 123 456 250,00", ["123.456.250,00", "456.250,00", "250,00"]],
    // A currency on either side of one amount parts nothing.
    ["de", "€ 12 50 €", ["12,50"]],
    ["de", "12 € 13 €", ["12,00", "13,00"]],
    // A share is no amount, and takes the currency from none.
    ["de", "Betrag 250 €19% MwSt", ["250,00"]],
    ["de", "Rechnung 250 €19% MwSt", ["250,00"]],
    ["de", "4711 €19,00", ["19,00"]],
    ["de", "Rechnung (Summe 48,90), davon MwSt 7,81", ["48,90", "7,81"]],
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
    ["de", "+1 234,56", "1.234,56"],
    ["de", "+1 000 €", "1.000,00"],
    ["de", "12,⁵⁰ €", "12,50"],
    ["de", "12,50 T-Shirt", "12,50"],
    ["de", "12,50 Milch", "12,50"],
    ["de", "250,00 m. MwSt", "250,00"],
    ["de", "1 234,56 € TTC", "1.234,56"],
    ["de", "Summe 250,00.", "250,00"],
    ["en", "Total 12.50.", "12.50"],
  ])("%s %j still reads as %s", (c, text, raw) => {
    const cfg = text.includes("$")
      ? moneyConfig({ locale: "en-US", currency: "USD" })
      : CFG[c];
    const r = pasteInto("", 0, 0, text, cfg);
    expect(r.raw).toBe(raw);
    expect(r.notes.map((n) => n.key)).not.toContain("moneySignDropped");
    expect(parseMoneyText(text, cfg).raw).toBe(raw);
  });

  it.each([
    ["10 / 3", "10/3", 333],
    ["119/1,19", "119/1,19", 10000],
    ["119 : 1,19", "119:1,19", 10000],
    ["10 +5", "10+5", 1500],
    ["100 -20", "100-20", 8000],
    ["12,50 / 3", "12,50/3", 417],
    ["12,50 - 3", "12,50-3", 950],
    ["12,50 € / 3", "12,50/3", 417],
    ["12,50 + 3,20\nDanke", "12,50+3,20", 1570],
    ["2000/12", "2000/12", 16667],
    ["10,00 € +5", "10,00+5", 1500],
    ["2 x 250,-", "2x250,00", 50000],
    ["3 x\n250,00", "3x250,00", 75000],
    // No such day, no such minute.
    ["50 - 20 - 10", "50-20-10", 2000],
    ["50-20-10", "50-20-10", 2000],
    ["31-20-10", "31-20-10", 100],
    ["5000-10-5", "5000-10-5", 498500],
    ["1200 - 50 - 30", "1200-50-30", 112000],
    ["2:75", "2:75", 3],
    ["3x 4,50 €", "3x4,50", 1350],
    ["3 x 12 500", "3x12500", 3750000],
    ["1 234,56 + 2 000", "1234,56+2000", 323456],
  ])("a calculation stays one: %j", (text, raw, minor) => {
    expect(run("de", text).raw).toBe(raw);
    expect(run("de", text).posted.minor).toBe(minor);
  });

  it("an unreadable factor stays in the calculation and is marked, not worked out", () => {
    const r = run("de", "4,50 × 0.250");
    expect(r.raw).toBe("4,50×0.250");
    expect(evaluateMoney(r.raw, CFG.de).minor).toBeNull();
    expect(r.posted.minor).toBeNull();
  });

  it("an empty post is still empty", () => {
    for (const t of ["", "  ", "\n", "€", "-", ","])
      expect(parseMoneyText(t, CFG.de).eval.verdict, JSON.stringify(t)).toBe(
        "empty",
      );
  });
});

describe("pasteBeside take", () => {
  const TAKE = {
    de: moneyConfig({ pasteBeside: "take" }),
    en: moneyConfig({ locale: "en-US", pasteBeside: "take" }),
    usd: moneyConfig({ locale: "en-US", currency: "USD", pasteBeside: "take" }),
    usdNeg: moneyConfig({
      locale: "en-US",
      currency: "USD",
      allowNegative: true,
      pasteBeside: "take",
    }),
    plain: moneyConfig({ pasteBeside: "take", calculate: false }),
  };

  it.each<[keyof typeof TAKE, string, string, string]>([
    ["de", "Rechnung 4711 250,00 €", "250,00", "Rechnung 4711"],
    ["de", "01.09.2026 Bäcker 12,50", "12,50", "01.09.2026 Bäcker"],
    ["de", "Rechnung 4711\n250,00 €", "250,00", "Rechnung 4711"],
    ["en", "Invoice 4711 250.00", "250.00", "Invoice 4711"],
    ["en", "Invoice 4711 €250.00", "250.00", "Invoice 4711"],
    ["plain", "Rechnung 4711\n250,00 €", "250,00", "Rechnung 4711"],
    ["de", "250,00€ Rechnung 4711", "250,00", "Rechnung 4711"],
    ["de", "RE-2026-1234 250,00 €", "250,00", "RE-2026-1234"],
    ["de", "Rechnungs-Nr. 12: 250,00 €", "250,00", "Rechnungs-Nr. 12"],
    ["en", "Invoice #4711 250.00", "250.00", "Invoice #4711"],
    ["en", "09/01/2026 12.50", "12.50", "09/01/2026"],
    ["de", "Rechnung 4711 250 €", "250,00", "Rechnung 4711"],
    ["de", "Rechnung 4711 (250,00 €", "250,00", "Rechnung 4711 ("],
    ["usdNeg", "Invoice 4711 -$250.00", "-250.00", "Invoice 4711"],
    ["usdNeg", "Invoice 4711 −$250.00 paid", "-250.00", "Invoice 4711 paid"],
    ["usdNeg", "Refund -$250.00", "-250.00", "Refund"],
    ["usd", "Invoice 4711 US$250.00", "250.00", "Invoice 4711"],
    ["en", "09/01/2026 Internet 250.00", "250.00", "09/01/2026 Internet"],
    ["de", "Rechnung 4711 250,00 € inkl. MwSt.", "250,00", "Rechnung 4711 inkl.…"],
    ["usdNeg", "Refund invoice 4711 ($250.00)", "-250.00", "Refund invoice 4711"],
    ["usdNeg", "Refund (-$250.00)", "-250.00", "Refund"],
    // The words give way in the note, never a number.
    ["de", "Rechnung Nr. 4711 vom 01.09.2026: 250,00 €", "250,00", "4711 … 01.09.2026"],
  ])("%s %j holds %s and names %j", (c, text, raw, left) => {
    const r = pasteInto("", 0, 0, text, TAKE[c]);
    expect(r.refused).toBeNull();
    expect(r.raw).toBe(raw);
    expect(r.notes).toEqual([{ key: "moneyPasteLeftOut", text: left }]);
    // The same text posted without JavaScript, with the same option.
    expect(parseMoneyText(text, TAKE[c]).raw).toBe(raw);
  });

  it.each<[keyof typeof TAKE, string]>([
    ["de", "48,90 davon 7,81"],
    ["de", "12 € 13 €"],
    ["de", "Pos 3 250,00 €"],
    ["de", "4711 -250,00"],
    ["de", "4711\n250,00"],
    ["de", "Rechnung 4711 1,234 €"],
    ["de", "12, 50"],
    ["en", "10/15 250.00"],
    // One amount is left, and another number may be meant.
    ["de", "Rechnung (Summe 48,90), davon MwSt 7,81"],
    ["de", "Rechnung vom 15.10 über 800"],
    ["de", "Pos. 1.2 Montage 800"],
    ["de", "Summe 3 Positionen 250"],
    ["en", "Total 3 items 250"],
    ["de", "netto 100 MwSt 19,00"],
    ["de", "netto 100, 19,00 MwSt"],
    ["de", "3 x 12,50 € Kaffee"],
    ["de", "12,50 € x 3 Kaffee"],
    ["de", "3 Brezen à 1,50 €"],
    ["de", "2,5 h à 12,00 €"],
    ["en", "Invoice 4,711 250"],
    ["de", "Rechnung 4711 0.250 € 12,50"],
    ["de", "USD48,90 Nr. 3 12,50"],
    ["de", "Betrag 250 €19% MwSt"],
    // `12 250` may be one number.
    ["en", "Invoice #12 250.00"],
    // Nothing says that the other number is no amount.
    ["de", "4711\t250,00"],
    ["de", "4711\nBäcker 250,00"],
    ["plain", "4711\n250,00 €"],
    ["de", "250,00€ 4711"],
    ["de", "Menge 5 Einzelpreis 12,50 €"],
    ["de", "5 T-Shirts je 19,90 €"],
    ["de", "Verbrauch 250 kWh 0,32 €"],
    ["de", "Rechnung 2000 kWh 0,32 €"],
    ["de", "1,50 €/Stück 200"],
    ["usd", "2 nights $80.00 each"],
    ["de", "Rechnung 4711 Mahngebühr 5,00 € offen 250"],
    ["de", "statt 89,90 € nur 69"],
    ["de", "Miete 1200 Nebenkosten 150,00 €"],
    ["de", "Rechnung 3 Karten 12,50 €"],
    ["de", "Pos 1 Kabel\n12,50\nPos 2 Stecker\n8"],
    // The amount is in another currency.
    ["de", "Rechnung 4711 250,00 USD"],
    ["de", "Rechnung 4711 CHF 250,00"],
    ["usd", "Invoice 4711 £250.00"],
    ["en", "Invoice 4711 US$250.00"],
    ["usd", "Invoice 4711 A$250.00"],
    ["usd", "Invoice 4711 250.00 C$"],
    ["de", "Rechnung 4711 Fr. 250,00"],
    ["de", "Rechnung 4711 250,00 Fr."],
    ["de", "Rechnung 4711 kr. 250,00"],
    ["en", "Invoice 4711 250.00 usd"],
    ["en", "Invoice 4711 250.00 dollars"],
    // Not the whole amount: the tax is still to come.
    ["en", "Invoice 4711 net 250.00"],
    ["en", "Invoice 4711 250.00 net"],
    ["en", "Invoice 4711 250.00 excl. VAT"],
    ["en", "Invoice 4711 250.00 before tax"],
    ["de", "Rechnung 4711 250,00 € zzgl. MwSt."],
    ["de", "Rechnung 4711 250,00 € zuzüglich MwSt."],
    ["de", "Rechnung 4711 250,00 € zuzueglich MwSt."],
    ["de", "Rechnung 4711 250,00 € ohne MwSt"],
    // The note has no room to name every number it would leave out.
    ["de", "Rechnung 4711 vom 01.09.2026 Kunde 123456 250,00 €"],
  ])("%s %j has two readings: asked all the same", (c, text) => {
    const r = pasteInto("", 0, 0, text, TAKE[c]);
    expect(r.raw).toBe("");
    expect(r.notes.map((n) => n.key)).toEqual(["moneyPastePick"]);
    expect(r).toEqual(pasteInto("", 0, 0, text, { ...TAKE[c], pasteBeside: "ask" }));
  });

  it("a number nobody explains in a later line is a question, not left out", () => {
    const r = pasteInto("", 0, 0, "Invoice 4711 250.00\nTip 10", TAKE["en"]);
    expect(r.raw).toBe("");
    expect(r.notes.map((n) => n.key)).toEqual(["moneyPastePick"]);
  });

  it("a negative amount where none is taken goes in without its sign, and says so", () => {
    for (const text of ["Invoice 4711 -$250.00", "-$250.00", "Refund ($250.00)", "Refund $250.00 -"]) {
      const r = pasteInto("", 0, 0, text, TAKE.usd);
      expect(r.raw, text).toBe("250.00");
      expect(r.notes, text).toContainEqual({ key: "moneySignDropped" });
    }
  });

  it.each<[string, string[]]>([
    [
      "Rechnung 4711 netto 100,00\nMwSt 19,00\nGesamt 119,00",
      ["119,00", "100,00", "19,00"],
    ],
    ["Rechnung 4711 250,00\nVersand 4,90", ["250,00", "4,90"]],
    ["12,50\nKaffee\n8,90", ["12,50", "8,90"]],
  ])("an amount in a later line is offered beside the first: %j", (text, picks) => {
    const r = pasteInto("", 0, 0, text, TAKE.de);
    expect(r.raw).toBe("");
    expect(r.notes).toMatchObject([
      { key: "moneyPastePick", choices: picks.map((raw) => ({ raw })) },
    ]);
  });
});

describe("brackets around an amount are a minus", () => {
  const de = moneyConfig({ allowNegative: true });
  const usd = moneyConfig({ locale: "en-US", currency: "USD", allowNegative: true });
  it.each([
    [usd, "($250.00)", "-250.00"],
    [usd, "Refund ($250.00)", "-250.00"],
    [usd, "Refund (250.00)", "-250.00"],
    [usd, "Refund (250.00 $)", "-250.00"],
    [de, "Gutschrift (250,00 €)", "-250,00"],
    [de, "Gutschrift ( € 250,00 ) erhalten", "-250,00"],
    [de, "Gutschrift 250,00 € -", "-250,00"],
    // Words in the brackets: an aside.
    [de, "Bäcker (Summe 48,90 €)", "48,90"],
    [de, "Bäcker (48,90 € bar)", "48,90"],
    [de, "Bäcker 48,90 € - bar", "48,90"],
  ] as const)("case %#", (cfg, text, raw) => {
    expect(pasteInto("", 0, 0, text, cfg).raw).toBe(raw);
    expect(parseMoneyText(text, cfg).raw).toBe(raw);
  });
});

describe("groupCut ask", () => {
  const asking = (c: Cfg) => {
    const cfg: MoneyConfig = { ...CFG[c], groupCut: "ask", cuts: new Set() };
    const mask = createMoneyMask({
      config: () => cfg,
      messages: () => moneyMessagesEn,
      bidiRemoved: () => "",
    });
    const readings = (raw: string) => {
      const a = evaluateMoney(raw, cfg).ambiguous;
      return a && [a.thousands.raw, a.decimal.raw];
    };
    const backspace = (raw: string, n: number, at = raw.length) => {
      let caret = at;
      for (let i = 0; i < n; i++)
        ({ raw, caret } = applyDelete(mask, raw, caret, caret, "back"));
      return { raw, caret };
    };
    return { mask, readings, backspace, cfg };
  };

  it.each<[Cfg, string, number, string, string[] | null]>([
    ["de", "1.234,00", 3, "1.234", null],
    ["de", "1.234,00", 4, "1.23", ["123,00", "1,23"]],
    ["de", "1.234,00", 5, "1.2", ["12,00", "1,20"]],
    // The mark goes with the last digit behind it.
    ["de", "1.234,00", 6, "1", null],
    ["de", "1.234,00", 7, "", null],
    ["en", "1,234.00", 4, "1,23", ["123.00", "1.23"]],
    ["de", "5,00+1.234", 1, "5,00+1.23", ["123,00", "1,23"]],
    // One reading only: the digits, set anew.
    ["de", "1.234.567,00", 4, "123.456", null],
    ["jpy", "1.234", 1, "123", null],
    ["de", "12.50", 1, "12.5", null],
  ])("%s %j, %i times backspace, holds %j", (c, from, n, raw, picks) => {
    const a = asking(c);
    const r = a.backspace(from, n);
    expect(r.raw).toBe(raw);
    expect(a.readings(r.raw)).toEqual(picks);
    // A question has no amount until it is answered.
    if (picks) expect(evaluateMoney(r.raw, a.cfg).minor).toBeNull();
  });

  it("a digit before the comma cannot be read two ways: the groups are set anew", () => {
    const a = asking("de");
    expect(a.backspace("1.234,50", 1, 5).raw).toBe("123,50");
  });

  it("typing on makes the group whole, or leaves the question", () => {
    const a = asking("de");
    const cut = a.backspace("1.234,00", 5);
    const one = applyInsert(a.mask, cut.raw, cut.caret, cut.caret, "9", "type");
    expect(one.raw).toBe("1.29");
    expect(a.readings(one.raw)).toEqual(["129,00", "1,29"]);
    const two = applyInsert(a.mask, one.raw, one.caret, one.caret, "9", "type");
    expect(two.raw).toBe("1.299");
    expect(a.readings(two.raw)).toBeNull();
    expect(settleMoney(two.raw, a.cfg).raw).toBe("1.299,00");
  });

  it("a point typed as a decimal one is no cut group", () => {
    const a = asking("de");
    let raw = "";
    for (const k of "1.23") raw = applyInsert(a.mask, raw, raw.length, raw.length, k, "type").raw;
    expect(raw).toBe("1.23");
    expect(a.readings(raw)).toBeNull();
    expect(evaluateMoney(raw, a.cfg).minor).toBe(123);
  });

  it("a leave keeps the text", () => {
    const a = asking("de");
    const cut = a.backspace("1.234,00", 4);
    expect(settleMoney(cut.raw, a.cfg)).toMatchObject({ raw: "1.23", minor: null });
  });

  const keys = (a: ReturnType<typeof asking>, from: { raw: string; caret: number }, text: string) => {
    let { raw, caret } = from;
    for (const k of text) {
      const r = applyInsert(a.mask, raw, caret, caret, k, "type");
      expect(r.refused, `${raw} + ${k}`).toBeNull();
      ({ raw, caret } = r);
    }
    return { raw, caret };
  };

  it.each<[Cfg, string, number, number, string, string]>([
    // Cut to its first digit, the next key goes on from there.
    ["de", "1.234,00", 2, 8, "5", "15"],
    ["de", "1.234,00", 2, 8, ",5", "1,5"],
    ["jpy", "1.234", 2, 5, "5", "15"],
    // A comma says that the point parted thousands.
    ["de", "1.234,00", 3, 8, ",5", "12,5"],
    ["de", "1.234,00", 4, 8, ",50", "123,50"],
    ["en", "1,234.00", 3, 8, ".5", "12.5"],
  ])("%s %j without %i to %i takes %j and holds %j", (c, from, start, end, text, raw) => {
    const a = asking(c);
    const cut = applyDelete(a.mask, from, start, end, "back");
    const r = keys(a, cut, text);
    expect(r.raw).toBe(raw);
    expect(r.caret).toBe(raw.length);
    expect(a.readings(r.raw)).toBeNull();
  });

  it("another amount typed or pasted behind the cut one is not cut", () => {
    const a = asking("de");
    const cut = a.backspace("1.234,00", 4);
    expect(keys(a, cut, "+5.5").raw).toBe("1.23+5.5");
    expect(a.cfg.cuts).toEqual(new Set(["1.23"]));
    applyInsert(a.mask, cut.raw, cut.caret, cut.caret, "+6.5", "paste");
    expect(a.cfg.cuts).toEqual(new Set(["1.23"]));
    // Before it, digits belong to it until an operator parts them.
    const front = keys(a, { raw: cut.raw, caret: 0 }, "4+");
    expect(front.raw).toBe("4+1.23");
    expect(a.readings(front.raw)).toEqual(["123,00", "1,23"]);
  });

  it("stays a question once the field no longer asks about new cuts", () => {
    const a = asking("de");
    const cut = a.backspace("1.234,00", 4);
    a.cfg.groupCut = "digits";
    expect(a.readings(cut.raw)).toEqual(["123,00", "1,23"]);
    const less = a.backspace(cut.raw, 1);
    expect(a.readings(less.raw)).toEqual(["12,00", "1,20"]);
    // A new cut keeps its digits.
    expect(a.backspace("5.678,00", 4).raw).toBe("567");
  });

  it.each<[Cfg, string, number, string]>([
    ["de", "1.234,00", 4, "1.23?"],
    ["en", "1,234.00", 4, "1,23?"],
    ["de", "5,00+1.234", 1, "5,00+1.23?"],
  ])("%s %j: the question leaves with the text, and comes back with it", (c, from, n, text) => {
    const a = asking(c);
    const { raw } = a.backspace(from, n);
    expect(markCuts(raw, a.cfg)).toBe(text);
    expect(validateMoney(raw, a.cfg, moneyMessagesEn, String).draft).toBe(text);
    // A server reads it as it reads `1,234`: a question, and no amount.
    const posted = parseMoneyText(text, CFG[c]);
    expect(posted).toMatchObject({ minor: null, raw: text, eval: { verdict: "partial" } });
    expect(posted.eval.ambiguous).toEqual(evaluateMoney(raw, a.cfg).ambiguous);
    // Nor does one post leave a doubt about the next.
    expect(parseMoneyText("1.23", CFG.de).minor).toBe(123);
    // A new field seeded with it, in either mode.
    const b = asking(c);
    b.cfg.groupCut = "digits";
    expect(applyWhole(b.mask, "", text).raw).toBe(raw);
    expect(b.readings(raw)).toEqual(a.readings(raw));
  });

  it("a mark behind anything else is no question of a field", () => {
    for (const text of ["12,50?", "1.234?", "?", "1.23?5"])
      expect(readCuts(text, { ...CFG.de, cuts: new Set() }), text).toBeNull();
    expect(parseMoneyText("12,50?", CFG.de).minor).toBe(1250);
  });
});
