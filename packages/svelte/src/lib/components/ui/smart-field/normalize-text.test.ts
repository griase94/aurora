import { describe, expect, it } from "vitest";
import {
  baseNormalize,
  collapseSpaces,
  firstOfList,
  graphemeCount,
  graphemes,
  hasBidiControl,
  stripLabel,
  stripSpaces,
} from "./normalize-text.js";

const ch = (...codes: number[]) => String.fromCharCode(...codes);

describe("baseNormalize", () => {
  it("maps full-width digits and letters (PDF copies) through NFKC", () => {
    expect(baseNormalize(ch(0xff24, 0xff25, 0xff18, 0xff19)).text).toBe("DE89");
  });

  it("drops zero-width characters", () => {
    const zw = `DE${ch(0x200b)}89${ch(0xfeff)}37${ch(0x2060)}04${ch(0x200d)}`;
    const r = baseNormalize(zw);
    expect(r.text).toBe("DE893704");
    expect(r.changed).toBe(true);
  });

  it("maps every Unicode space to a plain one and trims", () => {
    const r = baseNormalize(`${ch(0x00a0)}12${ch(0x202f)}345${ch(0x2009)}678 `);
    expect(r.text).toBe("12 345 678");
  });

  it("maps Unicode dashes to a hyphen", () => {
    expect(
      baseNormalize(`a${ch(0x2013)}b${ch(0x2014)}c${ch(0x2212)}d${ch(0x2011)}e`)
        .text,
    ).toBe("a-b-c-d-e");
  });

  it("removes bidi controls and SAYS so (refused, never silent)", () => {
    const spoof = `max${ch(0x202e)}@web.de`;
    expect(hasBidiControl(spoof)).toBe(true);
    const r = baseNormalize(spoof);
    expect(r.bidi).toBe(true);
    expect(r.text).toBe("max@web.de");
  });

  it("reports nothing for clean text", () => {
    expect(baseNormalize("max@web.de")).toEqual({
      text: "max@web.de",
      bidi: false,
      changed: false,
    });
    expect(baseNormalize("  padded  ").changed).toBe(false);
  });

  it("never throws on empty or odd input", () => {
    expect(baseNormalize("").text).toBe("");
    expect(baseNormalize(ch(0x200b, 0x200b)).text).toBe("");
  });
});

describe("helpers", () => {
  it("stripLabel removes a copied label only as a whole leading word", () => {
    expect(stripLabel("IBAN: DE89 3704", ["IBAN", "Konto-Nr."])).toBe(
      "DE89 3704",
    );
    expect(stripLabel("iban DE89", ["IBAN"])).toBe("DE89");
    expect(stripLabel("Konto-Nr. - 1234", ["IBAN", "Konto-Nr."])).toBe("1234");
    expect(stripLabel("IBANXYZ", ["IBAN"])).toBe("IBANXYZ"); // not a whole word
    expect(stripLabel("IBAN", ["IBAN"])).toBe("IBAN"); // nothing would be left: keep it
  });

  it("firstOfList cuts a pasted list and counts it", () => {
    expect(firstOfList("a@x.de, b@y.de;\nc@z.de")).toEqual({
      first: "a@x.de",
      count: 3,
    });
    expect(firstOfList("  ")).toEqual({ first: "", count: 0 });
  });

  it("collapseSpaces / stripSpaces", () => {
    expect(collapseSpaces("a \t\n b")).toBe("a b");
    expect(stripSpaces(" a b\tc ")).toBe("abc");
  });

  it("counts graphemes, not UTF-16 units", () => {
    const family = String.fromCodePoint(
      0x1f468,
      0x200d,
      0x1f469,
      0x200d,
      0x1f467,
    );
    expect(graphemeCount(`a${family}b`)).toBe(3);
    expect(graphemes("")).toEqual([]);
  });
});
