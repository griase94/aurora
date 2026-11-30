import { describe, expect, it } from "vitest";
import {
  applyDelete,
  applyInsert,
  applyWhole,
  fromNative,
} from "../smart-field/edit-model.js";
import {
  postcodeMessagesEn,
} from "./messages.js";
import {
  isAdvanceKey,
  postcodeCountryOf,
  isCityFromPaste,
  hasImpossibleStart,
  isFullPostcode,
  lostLeadingZero,
  parsePostcode,
  postcodeLength,
  postcodeMask,
  postcodeProblem,
  postcodeProgress,
  postcodeVerdict,
  sameTown,
  splitPostcodeLine,
  townKeys,
  townStartsWith,
  type PostcodeCountry,
} from "./postcode.js";
import { postcodeMessagesDe } from "../../../locales/de/index.js";

const de = postcodeMask("DE", postcodeMessagesDe);
const at = postcodeMask("AT", postcodeMessagesDe);

describe("format per country", () => {
  it.each([
    ["DE", 5],
    ["AT", 4],
    ["CH", 4],
  ] as const)("%s postcodes have %i digits", (country, n) => {
    expect(postcodeLength(country)).toBe(n);
    expect(isFullPostcode("1".repeat(n), country)).toBe(true);
    expect(isFullPostcode("1".repeat(n - 1), country)).toBe(false);
    expect(isFullPostcode("1".repeat(n + 1), country)).toBe(false);
  });

  it("a postcode is text: the leading zero survives every step", () => {
    const r = applyInsert(de, "", 0, 0, "01067", "paste");
    expect(r.raw).toBe("01067");
    expect(r.display).toBe("01067");
    expect(de.settle?.("01067")).toBe("01067");
    expect(parsePostcode("01067", "DE")).toEqual({
      ok: true,
      code: "01067",
      town: null,
    });
  });

  it("is a closed, structural value, at rest only when complete", () => {
    expect(de.mode).toBe("structural");
    expect(de.closure("8")).toBe("closed");
    expect(de.atRest("8033")).toBe(false);
    expect(de.atRest("80331")).toBe(true);
    expect(at.atRest("1010")).toBe(true);
  });

  it("displays exactly the raw digits (no separators to map)", () => {
    const d = de.display("803");
    expect(d.text).toBe("803");
    for (let i = 0; i <= 3; i++) expect(d.toRaw(d.toDisplay(i))).toBe(i);
  });
});

describe("typing and refusals", () => {
  it("digits go in where the caret is", () => {
    let r = applyInsert(de, "", 0, 0, "8", "type");
    r = applyInsert(de, r.raw, 1, 1, "3", "type");
    expect(r.raw).toBe("83");
    r = applyInsert(de, r.raw, 1, 1, "0", "type");
    expect(r).toMatchObject({ raw: "803", caret: 2, refused: null });
  });

  it.each([
    ["DE", "In Deutschland hat die PLZ nur Ziffern."],
    ["AT", "In Österreich hat die PLZ nur Ziffern."],
    ["CH", "In der Schweiz hat die PLZ nur Ziffern."],
  ] as const)(
    "a letter is refused kindly in %s, value and caret untouched",
    (country, text) => {
      const mask = postcodeMask(country, postcodeMessagesDe);
      const r = applyInsert(mask, "80", 2, 2, "a", "type");
      expect(r.changed).toBe(false);
      expect(r.raw).toBe("80");
      expect(r.caret).toBe(2);
      expect(r.refused).toMatchObject({
        key: "plzDigits",
        glyph: "a",
        at: 2,
        text,
      });
    },
  );

  it("a space or a dash is refused too, never swallowed silently", () => {
    for (const ch of [" ", "-", ",", "."]) {
      const r = applyInsert(de, "803", 3, 3, ch, "type");
      expect(r.changed).toBe(false);
      expect(r.refused?.key).toBe("plzDigits");
    }
  });

  it("a sixth digit hits the limit with its own sentence", () => {
    const r = applyInsert(de, "80331", 5, 5, "7", "type");
    expect(r.changed).toBe(false);
    expect(r.raw).toBe("80331");
    expect(r.refused).toMatchObject({
      key: "limit",
      text: "5 Ziffern – mehr hat keine PLZ.",
    });
  });

  it("a fifth digit is the limit in Austria", () => {
    const r = applyInsert(at, "1010", 4, 4, "1", "type");
    expect(r.refused?.text).toBe("4 Ziffern – mehr hat keine PLZ.");
  });

  it("typing over a selection replaces it", () => {
    const r = applyInsert(de, "80331", 0, 5, "1", "type");
    expect(r).toMatchObject({ raw: "1", caret: 1 });
  });

  it("delete works both ways and never gets stuck", () => {
    expect(applyDelete(de, "80331", 5, 5, "back").raw).toBe("8033");
    expect(applyDelete(de, "80331", 0, 0, "fwd").raw).toBe("0331");
    expect(applyDelete(de, "80331", 0, 0, "back").changed).toBe(false);
    expect(applyDelete(de, "80331", 2, 4, "back")).toMatchObject({
      raw: "801",
      caret: 2,
    });
  });

  it("an Android backspace or a composed word is reconciled through the same rules", () => {
    expect(fromNative(de, "80331", "8033").raw).toBe("8033");
    // A whole code with a letter o can only have meant 0: read, and said.
    const composed = fromNative(de, "", "8o331");
    expect(composed.raw).toBe("80331");
    expect(composed.notes.map((n) => n.key)).toContain("plzConfusable");
  });

  it("the English pack speaks through the same mask", () => {
    const en = postcodeMask("CH", postcodeMessagesEn);
    expect(applyInsert(en, "", 0, 0, "x", "type").refused?.text).toBe(
      "Postcodes in Switzerland are digits only.",
    );
  });
});

describe("paste corpus", () => {
  it.each([
    ["80331 München", "80331", "München"],
    ["D-80331 München", "80331", "München"],
    ["DE-80331 München", "80331", "München"],
    ["D - 80331 München", "80331", "München"],
    ["80331, München", "80331", "München"],
    ["80331München", "80331", "München"],
    ["  80331   München  ", "80331", "München"],
    ["80331 München, Deutschland", "80331", "München"],
    ["60311 Frankfurt am Main", "60311", "Frankfurt am Main"],
    ["06108 Halle (Saale)", "06108", "Halle (Saale)"],
    ["92637 Weiden i.d.OPf.", "92637", "Weiden i.d.OPf."],
    ["PLZ: 80331", "80331", null],
    ["01067", "01067", null],
    ["1067", "1067", null],
    ["80 331", "80331", null],
    ["\u200B80331 München", "80331", "München"],
    ["８０３３１", "80331", null],
    ["Musterstraße 12\n80331 München", "80331", "München"],
    [
      "Max Muster\nHauptstr. 123\n80331 München\nDeutschland",
      "80331",
      "München",
    ],
  ])("%j → PLZ %s, Ort %s", (text, code, town) => {
    const line = splitPostcodeLine(text, "DE");
    expect(line.code).toBe(code);
    expect(line.town).toBe(town);
  });

  it("strips a country prefix and says which country it named", () => {
    expect(splitPostcodeLine("A-1010 Wien", "AT")).toMatchObject({
      code: "1010",
      town: "Wien",
      prefix: "A",
      prefixCountry: "AT",
    });
    expect(splitPostcodeLine("CH-8001", "CH")).toMatchObject({
      code: "8001",
      prefixCountry: "CH",
    });
    expect(splitPostcodeLine("d-80331", "DE").prefixCountry).toBe("DE");
  });

  it("a pasted whole line fills the PLZ and hands the town over in a note", () => {
    const r = applyInsert(de, "", 0, 0, "D-80331 München", "paste");
    expect(r.raw).toBe("80331");
    const town = r.notes.find(isCityFromPaste);
    expect(town).toMatchObject({
      town: "München",
      text: "Ort ergänzt: München.",
    });
    expect(r.notes.filter((n) => n.key !== "cityFromPaste")).toEqual([]);
  });

  it("a pasted whole code replaces what was there, wherever the caret was", () => {
    expect(applyInsert(de, "803", 3, 3, "80331 München", "paste").raw).toBe(
      "80331",
    );
    expect(applyInsert(de, "12", 0, 0, "10115", "paste")).toMatchObject({
      raw: "10115",
      caret: 5,
    });
  });

  it("a short paste inserts at the caret", () => {
    expect(applyInsert(de, "80", 2, 2, "33", "paste").raw).toBe("8033");
  });

  // A paste goes in whole or not at all (Acceptance.keep): the person's value
  // and selection stay, the line says why. Each case over a selected 80331.
  const over = (text: string) => applyInsert(de, "80331", 0, 5, text, "paste");

  it("too many digits are not cut into a code nobody pasted: refused whole", () => {
    for (const r of [over("803319"), applyInsert(de, "", 0, 0, "803317", "paste")]) {
      expect(r.refused).toMatchObject({ key: "limit", text: "5 Ziffern – mehr hat keine PLZ." });
      expect(r.changed).toBe(false);
    }
    // changed: false is what tells the binding to leave value AND selection alone.
    expect(over("803319")).toMatchObject({ raw: "80331", changed: false });
    // Two digits pasted into a full code: it would not fit either.
    expect(applyInsert(de, "80331", 5, 5, "12", "paste")).toMatchObject({ raw: "80331" });
  });

  it("a letter anywhere refuses the whole paste; the digits never shift", () => {
    for (const text of ["80x331", "8X331", "PLZ", "Hauptstr. 12"]) {
      const r = over(text);
      expect(r.raw, text).toBe("80331");
      expect(r.refused?.key, text).toBe("plzDigits");
    }
    expect(applyInsert(de, "", 0, 0, "80x331", "paste").raw).toBe("");
  });

  it("O for 0 and l or I for 1 in a whole code are read as digits, and said", () => {
    for (const [text, raw, letter] of [
      ["8O331", "80331", "O"],
      ["8033l", "80331", "l"],
      ["1O115", "10115", "O"],
    ] as const) {
      const r = applyInsert(de, "", 0, 0, text, "paste");
      expect(r.raw).toBe(raw);
      expect(r.notes.find((n) => n.key === "plzConfusable")?.text).toBe(
        `Aus „${letter}“ haben wir eine ${letter === "O" ? 0 : 1} gemacht.`,
      );
    }
    // With its town: the same repair, and the town goes with it.
    const withTown = applyInsert(de, "", 0, 0, "8O331 München", "paste");
    expect(withTown.raw).toBe("80331");
    expect(withTown.notes.find((n) => n.key === "plzConfusable")).toBeDefined();
    // Not a whole code: nothing is guessed, the paste is refused whole.
    expect(applyInsert(de, "", 0, 0, "8O3", "paste")).toMatchObject({ raw: "" });
    expect(over("8O3")).toMatchObject({ raw: "80331" });
  });

  it("another country's code is not repaired into ours: refused whole, no town, the PLZ stays", () => {
    for (const text of ["A-1010", "A-1010 Wien"]) {
      for (const r of [applyInsert(de, "", 0, 0, text, "paste"), over(text)]) {
        expect(r.refused).toMatchObject({
          key: "plzOtherCountry",
          text: "Das ist eine PLZ aus Österreich.",
        });
        expect(r.notes.some((n) => n.key === "cityFromPaste")).toBe(false);
      }
      expect(over(text).raw).toBe("80331");
    }
  });

  it("Liechtenstein's FL-/LI- belongs in a Swiss field; elsewhere it is named", () => {
    const ch = postcodeMask("CH", postcodeMessagesDe);
    for (const text of ["FL-9490 Vaduz", "LI-9490", "fl-9490"]) {
      const r = applyInsert(ch, "", 0, 0, text, "paste");
      expect(r.raw, text).toBe("9490");
      expect(r.refused, text).toBeNull();
    }
    expect(applyInsert(ch, "", 0, 0, "FL-9490 Vaduz", "paste").notes.map((n) => n.key)).toContain(
      "cityFromPaste",
    );
    expect(applyInsert(de, "", 0, 0, "FL-9490 Vaduz", "paste").refused?.text).toBe(
      "Das ist eine PLZ aus Liechtenstein.",
    );
    expect(parsePostcode("FL-9490 Vaduz", "CH")).toEqual({ ok: true, code: "9490", town: "Vaduz" });
  });

  it("the own country's prefix is dropped without a word", () => {
    expect(applyInsert(de, "", 0, 0, "D-80331", "paste").notes).toEqual([]);
  });

  it("bidi controls are removed and said, never silently", () => {
    const r = applyInsert(de, "", 0, 0, "\u202E80331", "paste");
    expect(r.raw).toBe("80331");
    expect(r.notes.map((n) => n.key)).toEqual(["bidi"]);
    expect(splitPostcodeLine("80331 \u202EMünchen", "DE")).toMatchObject({
      town: "München",
      bidi: true,
    });
  });

  it("a street number is never taken for the postcode", () => {
    expect(splitPostcodeLine("Hauptstr. 12 80331 München", "DE").code).toBe(
      "80331",
    );
    // A street alone is not a postcode: refused, not mined for digits.
    expect(applyInsert(de, "", 0, 0, "Hauptstr. 12", "paste")).toMatchObject({
      raw: "",
      refused: { key: "plzDigits" },
    });
  });

  it("autofill of the whole value goes the paste path", () => {
    expect(applyWhole(de, "123", "80331").raw).toBe("80331");
  });
});

describe("verdict, problem, progress", () => {
  it.each([
    ["", "unchecked", "empty"],
    ["8", "unchecked", "partial"],
    ["8033", "unchecked", "partial"],
    ["80331", "unchecked", "valid"],
    ["80331", "known", "valid"],
    ["99999", "unknown", "unusual"],
  ] as const)("%j (%s) is %s", (raw, known, verdict) => {
    expect(postcodeVerdict(raw, "DE", known)).toBe(verdict);
  });

  it("data never makes a postcode invalid, only unusual", () => {
    const all = ["", "1", "12345"].flatMap((r) =>
      (["known", "unknown", "unchecked"] as const).map((k) =>
        postcodeVerdict(r, "DE", k),
      ),
    );
    expect(all).not.toContain("invalid");
  });

  it("a short PLZ on leave counts what is missing (plural rules)", () => {
    expect(postcodeProblem("8033", "DE", postcodeMessagesDe)).toEqual({
      key: "plzShort",
      text: "Noch eine Ziffer – eine PLZ hat 5.",
    });
    expect(postcodeProblem("1067", "DE", postcodeMessagesDe)?.text).toBe(
      "Noch eine Ziffer – eine PLZ hat 5.",
    );
    expect(postcodeProblem("80", "DE", postcodeMessagesDe)?.text).toBe(
      "Noch 3 Ziffern – eine PLZ hat 5.",
    );
    expect(postcodeProblem("10", "AT", postcodeMessagesEn)?.text).toBe(
      "2 more digits; postcodes have 4.",
    );
    expect(postcodeProblem("", "DE", postcodeMessagesDe)).toBeNull();
    expect(postcodeProblem("80331", "DE", postcodeMessagesDe)).toBeNull();
  });

  it("progress is digits over length", () => {
    expect(postcodeProgress("", "DE")).toBe(0);
    expect(postcodeProgress("803", "DE")).toBeCloseTo(0.6);
    expect(postcodeProgress("1010", "AT")).toBe(1);
  });

  it("a German 4-digit value may have lost its zero to a spreadsheet", () => {
    expect(lostLeadingZero("1067", "DE")).toBe("01067");
    expect(lostLeadingZero("0106", "DE")).toBeNull();
    expect(lostLeadingZero("1010", "AT")).toBeNull();
    expect(lostLeadingZero("80331", "DE")).toBeNull();
  });

  it("space or comma after a complete PLZ signals 'on to the town'", () => {
    expect(isAdvanceKey("80331", " ", "DE")).toBe(true);
    expect(isAdvanceKey("80331", ",", "DE")).toBe(true);
    expect(isAdvanceKey("8033", " ", "DE")).toBe(false);
    expect(isAdvanceKey("80331", "m", "DE")).toBe(false);
  });
});

describe("a start no postcode has (Round 9)", () => {
  const ch = postcodeMask("CH", postcodeMessagesDe);

  it.each([
    ["AT", "Österreichische PLZ fangen nicht mit 0 an."],
    ["CH", "Schweizer PLZ fangen nicht mit 0 an."],
  ] as const)("a first 0 is refused at the keystroke in %s", (country, text) => {
    const r = applyInsert(country === "AT" ? at : ch, "", 0, 0, "0", "type");
    expect(r.changed).toBe(false);
    expect(r.raw).toBe("");
    expect(r.refused).toMatchObject({ key: "plzLeadingZero", glyph: "0", at: 0, text });
  });

  it("DE: a second 0 is refused, a single 0 (Dresden 01067) is not", () => {
    const one = applyInsert(de, "", 0, 0, "0", "type");
    expect(one.raw).toBe("0");
    expect(one.refused).toBeNull();
    const two = applyInsert(de, "0", 1, 1, "0", "type");
    expect(two.changed).toBe(false);
    expect(two.raw).toBe("0");
    expect(two.refused).toMatchObject({
      key: "plzLeadingZero",
      text: "Deutsche PLZ fangen nicht mit 00 an.",
    });
    expect(applyWhole(de, "", "01067").raw).toBe("01067");
  });

  it("a 0 later in the code is untouched", () => {
    expect(applyInsert(at, "1", 1, 1, "0", "type").raw).toBe("10");
    expect(applyInsert(de, "8", 1, 1, "0", "type").raw).toBe("80");
  });

  it.each<[string, PostcodeCountry]>([
    ["0123", "AT"],
    ["0999", "CH"],
    ["00123", "DE"],
    ["0", "AT"],
    ["00", "DE"],
  ])("a pasted %s (%s) is a problem, never a valid or full code", (raw, country) => {
    expect(hasImpossibleStart(raw, country)).toBe(true);
    expect(isFullPostcode(raw, country)).toBe(false);
    expect(postcodeVerdict(raw, country, "unchecked")).toBe("partial");
    expect(postcodeProblem(raw, country, postcodeMessagesDe)?.key).toBe(
      "plzLeadingZero",
    );
  });

  it.each<[string, PostcodeCountry]>([
    ["01067", "DE"],
    ["09999", "DE"],
    ["0", "DE"],
    ["1000", "AT"],
    ["8001", "CH"],
  ])("%s (%s) has a possible start", (raw, country) => {
    expect(hasImpossibleStart(raw, country)).toBe(false);
  });

  it("the server refuses the same shapes", () => {
    expect(parsePostcode("0123", "AT")).toEqual({ ok: false, issue: "plzLeadingZero" });
    expect(parsePostcode("0999", "CH")).toEqual({ ok: false, issue: "plzLeadingZero" });
    expect(parsePostcode("00123", "DE")).toEqual({ ok: false, issue: "plzLeadingZero" });
    expect(parsePostcode("01067", "DE")).toEqual({ ok: true, code: "01067", town: null });
  });
});

describe("server parse (no-JS posts)", () => {
  it.each<[string, PostcodeCountry, ReturnType<typeof parsePostcode>]>([
    ["80331", "DE", { ok: true, code: "80331", town: null }],
    [" D-80331 München ", "DE", { ok: true, code: "80331", town: "München" }],
    ["1010", "AT", { ok: true, code: "1010", town: null }],
    ["", "DE", { ok: false, issue: "empty" }],
    ["   ", "DE", { ok: false, issue: "empty" }],
    ["1067", "DE", { ok: false, issue: "plzShort" }],
    ["803317", "DE", { ok: false, issue: "plzTooLong" }],
    ["80x31", "DE", { ok: false, issue: "plzDigits" }],
    ["abc", "DE", { ok: false, issue: "plzDigits" }],
    ["A-1010 Wien", "DE", { ok: false, issue: "plzOtherCountry" }],
    ["8O331", "DE", { ok: true, code: "80331", town: null }],
  ])("%j (%s)", (text, country, expected) => {
    expect(parsePostcode(text, country)).toEqual(expected);
  });
});

describe("towns compare without pedantry", () => {
  it.each([
    ["München", "München"],
    ["münchen", "München"],
    ["Muenchen", "München"],
    ["Munchen", "München"],
    ["MÜNCHEN", "München"],
    ["Frankfurt", "Frankfurt am Main"],
    ["Frankfurt a.M.", "Frankfurt a. M."],
    ["Halle", "Halle (Saale)"],
    ["Gießen", "Giessen"],
    [" Köln ", "Köln"],
  ])("%j agrees with %j", (a, b) => {
    expect(sameTown(a, b)).toBe(true);
    expect(sameTown(b, a)).toBe(true);
  });

  it.each([
    ["Berlin", "München"],
    ["Frank", "Frankfurt am Main"],
    ["", "München"],
    ["Neustadt", "Altenkrempe"],
  ])("%j does not agree with %j", (a, b) => {
    expect(sameTown(a, b)).toBe(false);
  });

  it("keys hold both umlaut spellings", () => {
    expect(townKeys("Mörel")).toEqual(["moerel", "morel"]);
    expect(townKeys("Berlin")).toEqual(["berlin"]);
  });

  it("the start of a town or of a later word narrows the chips", () => {
    expect(townStartsWith("Grauel", "gra")).toBe(true);
    expect(townStartsWith("Frankfurt am Main", "main")).toBe(true);
    expect(townStartsWith("Frankfurt am Main", "m")).toBe(false);
    expect(townStartsWith("Mörel", "moe")).toBe(true);
    expect(townStartsWith("Mörel", "mo")).toBe(true);
    expect(townStartsWith("Grauel", "rau")).toBe(false);
    expect(townStartsWith("Grauel", "")).toBe(false);
  });
});

describe("postcodeCountryOf", () => {
  it("reads the Land as people write it", () => {
    expect(postcodeCountryOf("Deutschland")).toBe("DE");
    expect(postcodeCountryOf("  deutschland ")).toBe("DE");
    expect(postcodeCountryOf("Österreich")).toBe("AT");
    expect(postcodeCountryOf("Oesterreich")).toBe("AT");
    expect(postcodeCountryOf("Schweiz")).toBe("CH");
    expect(postcodeCountryOf("CH")).toBe("CH");
  });

  it("an empty Land is the form's default, Germany", () => {
    expect(postcodeCountryOf("")).toBe("DE");
    expect(postcodeCountryOf(null)).toBe("DE");
  });

  it("a country without a postcode grammar keeps plain inputs", () => {
    expect(postcodeCountryOf("Frankreich")).toBeNull();
    expect(postcodeCountryOf("Niederlande")).toBeNull();
  });

  it("Liechtenstein reads its codes from the Swiss table", () => {
    expect(postcodeCountryOf("Liechtenstein")).toBe("CH");
  });
});
