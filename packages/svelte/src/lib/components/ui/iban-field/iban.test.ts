/**
 * IBAN logic: registry, mod-97, position refusals, grouping
 * with the caret in raw space (through the real smart-field engine), paste
 * normalisation, adoption and restart, verdicts, progress, charge, copy.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  applyDelete,
  applyInsert,
  fromNative,
  type EditResult,
  type Mask,
} from "../smart-field/edit-model.js";
import {
  ibanMessagesEn,
} from "./iban-messages.js";
import {
  IBAN_KEYS,
  SEPA_COUNTRIES,
  ibanPendingMask,
  ibanRegistry,
  ibanRegistryRelease,
  ibanStartLetters,
  loadIbanRegistry,
  formatIban,
  ibanBankCode,
  ibanBankGroups,
  ibanCharge,
  IBAN_DOUBT_CHARGE,
  ibanDisplay,
  ibanGhostRest,
  ibanLine,
  ibanMask as ibanMaskCore,
  ibanSlots,
  ibanTemplate,
  ibanVerdict,
  maskIbanDisplay,
  mod97,
  nearestCountries,
  normalizeIban,
  parseIbanText,
  reasonText,
  validateIban,
} from "./iban.js";

const DE = "DE89370400440532013000";

/** Type `text` one character at a time at the caret, like a keyboard. */
function type(mask: Mask, start: { raw: string; caret: number }, text: string) {
  let raw = start.raw;
  let caret = start.caret;
  const steps: EditResult[] = [];
  for (const ch of text) {
    const r = applyInsert(mask, raw, caret, caret, ch, "type");
    steps.push(r);
    raw = r.raw;
    caret = r.caret;
  }
  return { raw, caret, steps, last: steps[steps.length - 1] };
}

const plain = ibanMask({ defaultCountry: null });
const ghostDE = ibanMask({ defaultCountry: "DE", countryMode: "ghost" });
const prefillDE = ibanMask({ defaultCountry: "DE", countryMode: "prefill" });

// The data module itself, for the registry's own facts; the functions read
// the same table once loadIbanRegistry() has resolved.
import { IBAN_REGISTRY, IBAN_REGISTRY_RELEASE } from "./iban-registry.js";
import { ibanMessagesDe } from "../../../locales/de/index.js";

// These tests pin the German pack of the reference configuration.
function ibanMask(o: Parameters<typeof ibanMaskCore>[0] = {}) {
  return ibanMaskCore({ messages: ibanMessagesDe, ...o });
}


describe("the registry is a lazy chunk", () => {
  it("the stand-in mask (before the table is there) refuses nothing a registry could allow", () => {
    const m = ibanPendingMask();
    expect(m.accept("", 0, "de89 3704", "paste")).toEqual({ insert: "DE893704", refused: null });
    expect(m.display("DE8937040044").text).toBe("DE89 3704 0044");
    expect(m.accept("X".repeat(33), 33, "12", "paste").insert).toBe("1");
  });

  it("answers from the table once loaded, and loads once", async () => {
    await loadIbanRegistry();
    expect(loadIbanRegistry()).toBe(loadIbanRegistry());
    expect(ibanRegistryRelease()).toBe(IBAN_REGISTRY_RELEASE);
    expect(Object.keys(ibanRegistry())).toEqual(Object.keys(IBAN_REGISTRY));
  });
});

beforeAll(() => loadIbanRegistry());

describe("registry", () => {
  it("is release 103 with the 89 registry countries and no territories", () => {
    expect(IBAN_REGISTRY_RELEASE).toBe(103);
    expect(Object.keys(IBAN_REGISTRY)).toHaveLength(89);
    for (const t of [
      "GF",
      "GP",
      "JE",
      "GG",
      "IM",
      "AX",
      "YT",
      "PM",
      "AO",
      "DZ",
    ])
      expect(IBAN_REGISTRY[t], t).toBeUndefined();
  });

  it.each([
    ["DE", 22],
    ["AT", 20],
    ["CH", 21],
    ["NL", 18],
    ["BE", 16],
    ["GB", 22],
    ["FR", 27],
    ["IT", 27],
    ["MT", 31],
    ["NO", 15],
    ["YE", 30],
    ["OM", 23],
    ["HN", 28],
    ["RU", 33],
    ["LC", 32],
    ["AL", 28],
    ["MD", 24],
    ["ME", 22],
    ["MK", 19],
    ["RS", 22],
  ])("%s has %i places", (cc, n) => {
    expect(IBAN_REGISTRY[cc]?.length).toBe(n);
  });

  it.each([
    ["DE", "8!n10!n"],
    ["AT", "5!n11!n"],
    ["CH", "5!n12!c"],
    ["NL", "4!a10!n"],
    ["BE", "3!n7!n2!n"],
    ["FR", "5!n5!n11!c2!n"],
    ["IT", "1!a5!n5!n12!c"],
    ["ES", "4!n4!n1!n1!n10!n"],
    ["GB", "4!a6!n8!n"],
    ["IE", "4!a6!n8!n"],
    ["LU", "3!n13!c"],
    ["PL", "8!n16!n"],
    ["DK", "4!n9!n1!n"],
    // Registry release 103: the Brazilian bank code became alphanumeric.
    ["BR", "8!c5!n10!n1!c1!c"],
  ])("%s BBAN is %s", (cc, bban) => {
    expect(IBAN_REGISTRY[cc]?.bban).toBe(bban);
  });

  it("every registry example is a valid IBAN of its country's shape", () => {
    for (const spec of Object.values(IBAN_REGISTRY)) {
      expect(spec.example.length, spec.code).toBe(spec.length);
      expect(spec.example.slice(0, 2)).toBe(spec.code);
      expect(ibanSlots(spec.code)?.length, spec.code).toBe(spec.length);
      expect(mod97(spec.example), spec.code).toBe(1);
      expect(validateIban(spec.example), spec.code).toBe(true);
    }
  });

  it("pins the bank-code ranges in raw positions", () => {
    expect(IBAN_REGISTRY.DE?.bankCode).toEqual([4, 12]);
    expect(IBAN_REGISTRY.AT?.bankCode).toEqual([4, 9]);
    expect(IBAN_REGISTRY.GB?.bankCode).toEqual([4, 8]);
    expect(IBAN_REGISTRY.IT?.bankCode).toEqual([5, 10]);
  });

  it("every letter but W and Z starts a registry country", () => {
    const expected = "ABCDEFGHIJKLMNOPQRSTUVXY".split("");
    expect([...ibanStartLetters()].sort()).toEqual(expected);
  });

  it("SEPA_COUNTRIES is the IBAN column of EPC409-09 v8.0 §5", () => {
    expect([...SEPA_COUNTRIES].sort()).toEqual(
      (
        "AD AL AT BE BG CH CY CZ DE DK EE ES FI FR GB GI GR HR HU IE IS IT LI LT LU LV " +
        "MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM VA"
      ).split(" "),
    );
    expect(SEPA_COUNTRIES).toContain("GI");
    expect(SEPA_COUNTRIES).not.toContain("FO");
    expect(SEPA_COUNTRIES).not.toContain("GL");
    for (const cc of SEPA_COUNTRIES)
      expect(IBAN_REGISTRY[cc], cc).toBeDefined();
  });
});

describe("mod-97", () => {
  it("accepts the German example", () => {
    expect(mod97(DE)).toBe(1);
  });

  it("catches every single-character substitution of the German example", () => {
    for (let i = 0; i < DE.length; i++) {
      const alphabet = i < 2 ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ" : "0123456789";
      for (const c of alphabet) {
        if (c === DE[i]) continue;
        const t = DE.slice(0, i) + c + DE.slice(i + 1);
        expect(mod97(t), t).not.toBe(1);
      }
    }
  });

  it("catches every adjacent transposition of the German example", () => {
    for (let i = 0; i < DE.length - 1; i++) {
      if (DE[i] === DE[i + 1]) continue;
      const t = DE.slice(0, i) + DE[i + 1] + DE[i] + DE.slice(i + 2);
      expect(mod97(t), t).not.toBe(1);
    }
  });

  it("returns -1 for a character outside A-Z0-9", () => {
    expect(mod97("DE89 3704")).toBe(-1);
  });
});

describe("position rules", () => {
  const refusedKey = (mask: Mask, raw: string, ch: string) => {
    const r = applyInsert(mask, raw, raw.length, raw.length, ch, "type");
    return r.changed ? null : (r.refused?.key ?? "unchanged");
  };

  it("index 0: letters that start a country; no W, no Z; no digit without an assumed country", () => {
    expect(refusedKey(plain, "", "D")).toBeNull();
    expect(refusedKey(plain, "", "W")).toBe("iban.noCountryLetter");
    expect(refusedKey(plain, "", "Z")).toBe("iban.noCountryLetter");
    expect(refusedKey(plain, "", "8")).toBe("iban.startLetters");
    const r = applyInsert(plain, "", 0, 0, "w", "type");
    expect(r.refused?.text).toBe("Mit ‚W‘ fängt kein Länderkürzel an.");
    expect(r.refused?.glyph).toBe("w");
  });

  it("index 1: only a letter completing a registry code, with the nearest codes as the hint", () => {
    expect(refusedKey(plain, "D", "E")).toBeNull();
    const r = applyInsert(plain, "D", 1, 1, "X", "type");
    expect(r.changed).toBe(false);
    expect(r.refused?.key).toBe("iban.noCountry");
    expect(r.refused?.text).toMatch(
      /^‚DX‘ ist kein Länderkürzel – DE/,
    );
    expect(nearestCountries("DX")[0]).toBe("DE");
    expect(refusedKey(plain, "D", "8")).toBe("iban.countryTwoLetters");
  });

  it("indices 2-3: check digits 02-98", () => {
    expect(refusedKey(plain, "DE8", "A")).toBe("iban.checkDigits");
    expect(applyInsert(plain, "DE89", 2, 2, "A", "type").refused?.key).toBe(
      "iban.checkDigits",
    );
    expect(refusedKey(plain, "DE0", "0")).toBe("iban.checkDigitsRange");
    expect(refusedKey(plain, "DE0", "1")).toBe("iban.checkDigitsRange");
    expect(refusedKey(plain, "DE9", "9")).toBe("iban.checkDigitsRange");
    expect(refusedKey(plain, "DE0", "2")).toBeNull();
    expect(refusedKey(plain, "DE9", "8")).toBeNull();
  });

  it("DE: digits only in the body", () => {
    expect(refusedKey(plain, "DE89", "3")).toBeNull();
    expect(refusedKey(plain, "DE893704", "A")).toBe("iban.digitHere");
    const r = applyInsert(plain, "DE893704", 8, 8, "a", "type");
    expect(r.refused?.text).toBe("Bei DE-IBANs kommen hier nur Ziffern.");
  });

  it("GB: four letters, then digits", () => {
    expect(refusedKey(plain, "GB29", "1")).toBe("iban.letterHere");
    expect(refusedKey(plain, "GB29NWB", "K")).toBeNull();
    expect(refusedKey(plain, "GB29NWBK", "A")).toBe("iban.digitHere");
  });

  it("NL: four letters, then digits", () => {
    expect(refusedKey(plain, "NL91", "1")).toBe("iban.letterHere");
    expect(refusedKey(plain, "NL91ABNA", "X")).toBe("iban.digitHere");
    expect(refusedKey(plain, "NL91ABNA", "0")).toBeNull();
  });

  it("IT: one letter, ten digits, then letters or digits", () => {
    expect(refusedKey(plain, "IT60", "0")).toBe("iban.letterHere");
    expect(refusedKey(plain, "IT60X", "A")).toBe("iban.digitHere");
    expect(refusedKey(plain, "IT60X0542811101", "A")).toBeNull();
    expect(refusedKey(plain, "IT60X0542811101", "7")).toBeNull();
  });

  it("CH: five digits, then letters or digits", () => {
    expect(refusedKey(plain, "CH93", "A")).toBe("iban.digitHere");
    expect(refusedKey(plain, "CH9300762", "Z")).toBeNull();
  });

  it("refuses characters that belong in no IBAN, and swallows typed group spaces", () => {
    expect(refusedKey(plain, "DE89", "*")).toBe("iban.notIbanChar");
    const space = applyInsert(plain, "DE89", 4, 4, " ", "type");
    expect(space.changed).toBe(false);
    expect(space.refused).toBeNull();
  });

  it("policy never refuses a key: TR and UA type through under SEPA, and the verdict says no", () => {
    const tr = type(plain, { raw: "", caret: 0 }, "TR");
    expect(tr.raw).toBe("TR");
    const ua = type(plain, { raw: "", caret: 0 }, "UA");
    expect(ua.raw).toBe("UA");
    const s = ibanVerdict("TR", { countries: SEPA_COUNTRIES });
    expect(s.verdict).toBe("invalid");
    expect(s.reason).toEqual({ key: "countryNotAllowed", cc: "TR" });
    expect(reasonText(ibanMessagesDe, s.reason!)).toBe(
      "TR-IBANs gehen hier leider nicht.",
    );
    expect(ibanVerdict("TR", {}).verdict).toBe("partial");
  });
});

describe("the end of the value", () => {
  it("a full valid value takes nothing more: the last place", () => {
    const r = applyInsert(plain, DE, 22, 22, "1", "type");
    expect(r.changed).toBe(false);
    expect(r.refused?.key).toBe("iban.tooLong");
    expect(r.refused?.text).toBe(
      "DE-IBANs haben 22 Stellen – das war die letzte.",
    );
  });

  it("one past the end with a failing checksum names a doubled character instead", () => {
    const bad = "DE89370400440532013001";
    expect(mod97(bad)).not.toBe(1);
    const r = applyInsert(plain, bad, 22, 22, "0", "type");
    expect(r.changed).toBe(false);
    expect(r.refused?.key).toBe(IBAN_KEYS.extraChar);
    expect(r.refused?.text).toBe(
      "Eine zu viel – vorne steckt wohl eine doppelt.",
    );
    // …and the checksum problem is there to show at once.
    expect(ibanVerdict(bad).reason).toEqual({ key: "checksum" });
  });

  it("a full value also refuses an insertion in the middle", () => {
    const r = applyInsert(plain, DE, 6, 6, "5", "type");
    expect(r.changed).toBe(false);
    expect(r.refused?.key).toBe("iban.tooLong");
  });
});

describe("grouping and the caret (through the edit engine)", () => {
  it("typing a whole IBAN forms the groups and keeps the caret at the end", () => {
    const t = type(plain, { raw: "", caret: 0 }, DE);
    expect(t.raw).toBe(DE);
    expect(t.last?.display).toBe("DE89 3704 0044 0532 0130 00");
    expect(ibanDisplay(t.raw).toDisplay(t.caret)).toBe(27);
    expect(t.steps.every((s) => s.changed && !s.refused)).toBe(true);
  });

  it("backspace right after a group space deletes the digit before it (today's bug)", () => {
    const raw = "DE8937040044";
    const disp = ibanDisplay(raw);
    expect(disp.text).toBe("DE89 3704 0044");
    // The caret sits after "DE89 3704 " (display 10); that is raw 8.
    const at = disp.toRaw(10);
    expect(at).toBe(8);
    const r = applyDelete(plain, raw, at, at, "back");
    expect(r.raw).toBe("DE893700044");
    expect(r.display).toBe("DE89 3700 044");
    expect(r.caret).toBe(7);
    // The same from the caret just before the space.
    expect(disp.toRaw(9)).toBe(8);
  });

  it("forward delete at a group boundary deletes the digit after the space", () => {
    const raw = "DE8937040044";
    const r = applyDelete(plain, raw, 8, 8, "fwd");
    expect(r.raw).toBe("DE893704044");
    expect(r.display).toBe("DE89 3704 044");
    expect(r.caret).toBe(8);
  });

  it("typing in the middle of a group regroups and the caret follows the digit", () => {
    const raw = "DE89370400";
    const r = applyInsert(plain, raw, 6, 6, "5", "type");
    expect(r.raw).toBe("DE893750400");
    expect(r.display).toBe("DE89 3750 400");
    expect(r.caret).toBe(7);
    expect(ibanDisplay(r.raw).toDisplay(r.caret)).toBe(8);
  });

  it("typing at a group end moves the caret past the new space", () => {
    const r = applyInsert(plain, "DE8", 3, 3, "9", "type");
    expect(r.display).toBe("DE89");
    const r2 = applyInsert(plain, r.raw, r.caret, r.caret, "3", "type");
    expect(r2.display).toBe("DE89 3");
    expect(ibanDisplay(r2.raw).toDisplay(r2.caret)).toBe(6);
  });

  it("a selection across a group space is replaced as raw characters", () => {
    const raw = "DE8937040044";
    const disp = ibanDisplay(raw);
    // Select "4 00" (display 8..12) and type "1".
    const a = disp.toRaw(8);
    const b = disp.toRaw(12);
    expect([a, b]).toEqual([7, 10]);
    const r = applyInsert(plain, raw, a, b, "1", "type");
    expect(r.raw).toBe("DE89370144");
    expect(r.caret).toBe(8);
  });

  it("word-delete removes one group", () => {
    const r = applyDelete(plain, "DE893704", 8, 8, "wordBack");
    expect(r.raw).toBe("DE89");
  });

  it("the caret map round-trips for every registry example", () => {
    for (const spec of Object.values(IBAN_REGISTRY)) {
      const d = ibanDisplay(spec.example);
      for (let i = 0; i <= spec.example.length; i++)
        expect(d.toRaw(d.toDisplay(i))).toBe(i);
    }
  });
});

describe("paste normalisation", () => {
  const paste = (mask: Mask, raw: string, a: number, b: number, text: string) =>
    applyInsert(mask, raw, a, b, text, "paste");

  it.each([
    ["label", "IBAN: DE89 3704 0044 0532 0130 00"],
    ["IBAN-Nr.", "IBAN-Nr. DE89 3704 0044 0532 0130 00"],
    ["dashes", "DE89-3704-0044-0532-0130-00"],
    ["lower case", "de89 3704 0044 0532 0130 00"],
    ["NBSP and thin spaces", "DE89\u00a03704\u20090044\u202f0532 0130\u00a000"],
    ["full-width", "ＤＥ８９３７０４００４４０５３２０１３０００"],
    ["text around it", "Meine IBAN ist DE89 3704 0044 0532 0130 00, danke!"],
    ["zero-width", "DE89\u200b3704 0044\ufeff0532 0130 00"],
    ["dictation", "DE 89 3704 0044 0532 0130 00"],
    ["dots", "DE89.3704.0044.0532.0130.00"],
  ])("%s → the IBAN", (_n, text) => {
    expect(normalizeIban(text)).toBe(DE);
    const r = paste(plain, "", 0, 0, text);
    expect(r.raw).toBe(DE);
    expect(r.refused).toBeNull();
    expect(r.caret).toBe(22);
  });

  it("a trailing BIC is recognised and dropped", () => {
    const p = parseIbanText("DE89 3704 0044 0532 0130 00 COBADEFFXXX");
    expect(p.raw).toBe(DE);
    expect(p.pastedBic).toBe("COBADEFFXXX");
    expect(
      parseIbanText("IBAN DE89370400440532013000\nBIC: cobadeffxxx").pastedBic,
    ).toBe("COBADEFFXXX");
    // An ordinary word is no BIC.
    expect(
      parseIbanText("DE89 3704 0044 0532 0130 00 Herzlich").pastedBic,
    ).toBeUndefined();
  });

  it("characters glued past the country's length are cut, and the line says so", () => {
    const p = parseIbanText("DE89 3704 0044 0532 0130 0099");
    expect(p.raw).toBe(DE);
    expect(p.notes).toContainEqual({ key: "pasteCut", n: 22 });
    const r = paste(plain, "", 0, 0, "DE89370400440532013000999");
    expect(r.raw).toBe(DE);
    expect(r.notes.map((n) => n.text)).toContain(
      "22 Stellen übernommen – der Rest war zu viel.",
    );
  });

  it("digit groups spaced after a complete IBAN are a cut too, and said", () => {
    for (const text of ["DE89 3704 0044 0532 0130 00 123", "DE89 3704 0044 0532 0130 00 1 23"]) {
      const p = parseIbanText(text);
      expect(p.raw).toBe(DE);
      expect(p.notes).toContainEqual({ key: "pasteCut", n: 22 });
    }
    const r = paste(plain, "", 0, 0, "DE89 3704 0044 0532 0130 00 123");
    expect(r.raw).toBe(DE);
    expect(r.notes.map((n) => n.text)).toContain(
      "22 Stellen übernommen – der Rest war zu viel.",
    );
    // A reference text after it is not part of the number.
    expect(parseIbanText("DE89 3704 0044 0532 0130 00 Verwendungszweck 4711").notes).toEqual([]);
  });

  it("a separate number after a complete IBAN is text, not a cut", () => {
    const p = parseIbanText("DE89 3704 0044 0532 0130 00 12,50 €");
    expect(p.raw).toBe(DE);
    expect(p.notes).toEqual([]);
  });

  it("a bare country code normalises to empty (an untouched prefill never posts)", () => {
    expect(normalizeIban("DE")).toBe("");
    expect(normalizeIban(" de ")).toBe("");
  });

  it("DE + paste of a partial IBAN replaces instead of doubling the country", () => {
    const r = paste(prefillDE, "DE", 2, 2, "DE89 3704");
    expect(r.raw).toBe("DE893704");
  });

  it("empty + paste AT61 1904 → AT611904", () => {
    expect(paste(ghostDE, "", 0, 0, "AT61 1904").raw).toBe("AT611904");
  });

  it("a complete IBAN replaces the whole value whatever was selected", () => {
    const r = paste(plain, "DE8937040044", 6, 6, "AT61 1904 3002 3457 3201");
    expect(r.raw).toBe("AT611904300234573201");
  });

  it("a partial paste inserts at the caret through the position rules", () => {
    const r = paste(plain, "DE89", 4, 4, "3704 0044");
    expect(r.raw).toBe("DE8937040044");
    expect(r.caret).toBe(12);
  });

  it("a look-alike paste is read AS digits, nothing shifts, and the sentence asks (ruling 12.10)", () => {
    const r = paste(plain, "", 0, 0, "DE89 3704 0044 O532 0130 00");
    expect(r.raw).toBe(DE);
    expect(r.changed).toBe(true);
    expect(r.notes.map((n) => n.text)).toContain(
      "‚O‘ als 0 gelesen.",
    );
    const many = paste(plain, "", 0, 0, "DE89 37O4 0044 O532 0l30 00");
    expect(many.raw).toBe(DE);
    expect(many.notes.map((n) => n.text)).toContain(
      "3 Stellen als Ziffern gelesen.",
    );
    // A letter with no digit meaning still refuses the paste as a whole, with its group.
    const x = paste(plain, "", 0, 0, "DE89 37X4 0044 0532 0130 00");
    expect(x.raw).toBe("");
    expect(x.refused?.text).toBe(
      "In Gruppe 2 steht ‚X‘ statt einer Ziffer – bitte prüfen.",
    );
    // Over an existing value, the value stays as it was: with a caret, and
    // over a selection (the selection is not deleted either).
    // A whole IBAN pasted over a partial value replaces it, look-alikes read.
    const over = paste(plain, "DE8937", 6, 6, "DE89 37O4 0044 0532 0130 00");
    expect(over.raw).toBe(DE);
    const selected = paste(plain, DE, 0, DE.length, "Kto 0532013000 BLZ 37040044");
    expect(selected.raw).toBe(DE);
    expect(selected.changed).toBe(false);
  });

  it("a paste never drops a character in place: an X in a German body keeps the old value", () => {
    const r = paste(plain, "DE89", 4, 4, "3704 X044");
    expect(r.raw).toBe("DE89");
    expect(r.refused?.text).toBe(
      "In Gruppe 3 steht ‚X‘ statt einer Ziffer – bitte prüfen.",
    );
  });

  it.each([
    ["group 2", "DE89 X704 0044 0532 0130 00", "X"],
    ["group 3", "DE89 3704 B044 0532 0130 00", "B"],
    ["group 4", "DE89 3704 0044 X532 0130 00", "X"],
    ["group 5", "DE89 3704 0044 0532 B130 00", "B"],
    ["group 6", "DE89 3704 0044 0532 0130 X0", "X"],
  ])("a stray letter at the start of %s never places half an IBAN: nothing changes, the letter is named", (_g, text, c) => {
    const r = paste(plain, "", 0, 0, text);
    expect(r.raw).toBe("");
    expect(r.changed).toBe(false);
    expect(r.refused?.text).toBe(
      `In Gruppe ${_g.split(" ")[1]} steht ‚${c}‘ statt einer Ziffer – bitte prüfen.`,
    );
  });

  it("only a word ends a pasted IBAN: „… danke“ is text, „DE89 3704 und so“ is a partial IBAN", () => {
    expect(paste(plain, "", 0, 0, "DE89 3704 0044 0532 0130 00 danke").raw).toBe(DE);
    expect(paste(plain, "", 0, 0, "DE89 3704 und so").raw).toBe("DE893704");
  });

  it("an old Kontonummer + BLZ is never turned into an IBAN, and says where the IBAN is", () => {
    for (const mask of [plain, ghostDE]) {
      const r = paste(mask, "", 0, 0, "Kto 0532013000 BLZ 37040044");
      expect(r.raw).toBe("");
      expect(r.refused?.text).toBe(
        "Kontonummer + BLZ? Die IBAN zeigt die Bank-App.",
      );
    }
  });

  it("text without an IBAN in it changes nothing", () => {
    const r = paste(plain, "", 0, 0, "Hallo Kassenwart");
    expect(r.raw).toBe("");
    expect(r.refused?.text).toBe("Darin steckt keine IBAN.");
  });

  it("OCR repair (later scope, ready): O/o → 0, I/l → 1 where a digit must stand, and says so", () => {
    const text = "DE89 37O4 0044 O532 0l30 00";
    const p = parseIbanText(text, { ocr: true });
    expect(p.raw).toBe(DE);
    expect(p.notes).toContainEqual({ key: "ocrFixed", from: "O", to: "0" });
    expect(p.notes).toContainEqual({ key: "ocrFixed", from: "l", to: "1" });
    const r = applyInsert(ibanMask({ ocr: true }), "", 0, 0, text, "paste");
    expect(r.raw).toBe(DE);
    expect(r.notes.map((n) => n.key)).toContain(IBAN_KEYS.ocrFixed);
    expect(ibanVerdict(r.raw).verdict).toBe("valid");
  });

  it("the mask reports where the look-alikes were read (the field underlines those places)", () => {
    let seen: { raw: string; at: number[] } | null = null;
    const mask = ibanMask({ onread: (raw, _t, at) => (seen = { raw, at }) });
    applyInsert(mask, "", 0, 0, "DE89 37O4 0044 O532 0l30 00", "paste");
    expect(seen).toEqual({ raw: DE, at: [6, 12, 17] });
  });

  it("a pasted non-registry country changes nothing and names the code", () => {
    const r = paste(plain, "", 0, 0, "US12 3456 7890");
    expect(r.raw).toBe("");
    expect(r.refused?.key).toBe("iban.noCountry");
    expect(r.refused?.text).toContain("‚US‘ ist kein Länderkürzel");
  });

  it("digits pasted into an empty field are never made an IBAN: a Kontonummer or half an IBAN is refused", () => {
    for (const text of ["89 3704 0044", "1234567890", "123456789 37040044"]) {
      const r = paste(ghostDE, "", 0, 0, text);
      expect(r.raw).toBe("");
      expect(r.refused?.key).toBe("iban.bodyOnly");
    }
    // Typed digit by digit, the country is still assumed.
    expect(applyInsert(ghostDE, "", 0, 0, "8", "type").raw).toBe("DE8");
  });

  it("a stray symbol inside a pasted IBAN refuses the whole paste and names it", () => {
    const r = paste(ghostDE, "", 0, 0, "DE89 3704 0044 05*2 0130 00");
    expect(r.raw).toBe("");
    expect(r.refused?.text).toContain("‚*‘");
  });
});

describe("adoption and restart", () => {
  it("empty + 8 → DE8, and the line says DE was added", () => {
    const r = applyInsert(ghostDE, "", 0, 0, "8", "type");
    expect(r.raw).toBe("DE8");
    expect(r.caret).toBe(3);
    expect(r.display).toBe("DE8");
    expect(r.notes).toContainEqual({
      key: IBAN_KEYS.adopted,
      text: "DE ergänzt.",
    });
  });

  it("tells the field when it supplied the country and when a letter restarted it", () => {
    const events: string[] = [];
    const mask = ibanMask({
      defaultCountry: "DE",
      onadopt: (cc) => events.push(`adopt:${cc}`),
      onrestart: () => events.push("restart"),
      restart: () => true,
    });
    applyInsert(mask, "", 0, 0, "8", "type");
    applyInsert(mask, "DE", 2, 2, "A", "type");
    expect(events).toEqual(["adopt:DE", "restart"]);
  });

  it("a letter first starts another country instead", () => {
    expect(type(ghostDE, { raw: "", caret: 0 }, "AT61").raw).toBe("AT61");
  });

  it("without an assumed country a first digit is refused", () => {
    expect(applyInsert(plain, "", 0, 0, "8", "type").refused?.key).toBe(
      "iban.startLetters",
    );
  });

  it("prefilled DE + D, E, 8, 9 → DE89 (retyping over the untouched prefill restarts it)", () => {
    const prefill = ibanMask({
      defaultCountry: "DE",
      countryMode: "prefill",
      restart: (raw) => raw === "DE",
    });
    expect(type(prefill, { raw: "DE", caret: 2 }, "DE89").raw).toBe("DE89");
  });

  it("a digit typed inside a bare country goes after it (a click put the caret on the D)", () => {
    const at0 = type(prefillDE, { raw: "DE", caret: 0 }, "89");
    expect(at0.raw).toBe("DE89");
    expect(at0.caret).toBe(4);
    expect(type(prefillDE, { raw: "DE", caret: 1 }, "8").raw).toBe("DE8");
    // Only a bare country: with a body, position rules hold as before.
    expect(applyInsert(prefillDE, "DE89", 0, 0, "1", "type").refused).not.toBe(
      null,
    );
  });

  it("prefill: once the person deleted the prefilled DE, a first digit adopts it again", () => {
    const events: string[] = [];
    const mask = ibanMask({
      defaultCountry: "DE",
      countryMode: "prefill",
      onadopt: (cc) => events.push(cc),
    });
    const r = applyInsert(mask, "", 0, 0, "8", "type");
    expect(r.raw).toBe("DE8");
    expect(r.refused).toBe(null);
    expect(events).toEqual(["DE"]);
  });

  it("DE893704 all selected + A → A", () => {
    const r = applyInsert(ghostDE, "DE893704", 0, 8, "A", "type");
    expect(r.raw).toBe("A");
    expect(r.caret).toBe(1);
  });

  it("a letter over a SUPPLIED bare country restarts it; an impossible one is refused", () => {
    const supplied = ibanMask({ restart: (raw) => raw === "DE" });
    const r = applyInsert(supplied, "DE", 2, 2, "a", "type");
    expect(r.raw).toBe("A");
    const w = applyInsert(supplied, "DE", 2, 2, "W", "type");
    expect(w.changed).toBe(false);
    expect(w.refused?.key).toBe("iban.noCountryLetter");
  });

  it.each([
    ["DE", "O", "0"],
    ["DE", "I", "1"],
    ["AT", "O", "0"],
    ["DE", "l", "1"],
  ])(
    "a country the person TYPED is theirs: %s + %s is a check-digit refusal offering %s, never a restart",
    (cc, c, digit) => {
      const r = applyInsert(plain, cc, 2, 2, c, "type");
      expect(r.raw).toBe(cc);
      expect(r.changed).toBe(false);
      expect(r.refused?.key).toBe("iban.checkDigits");
      expect(r.refused?.text).toBe(
        `Prüfziffern sind Ziffern – das ‚${c}‘ ist keine ${digit}.`,
      );
    },
  );

  it("a typed O in a German body offers the 0 too", () => {
    const r = applyInsert(plain, "DE8937", 6, 6, "O", "type");
    expect(r.refused?.text).toBe("Bei DE-IBANs nur Ziffern – das ‚O‘ ist keine 0.");
  });

  it("a letter over a typed bare country that is not a look-alike names the check digits", () => {
    const r = applyInsert(plain, "DE", 2, 2, "X", "type");
    expect(r.raw).toBe("DE");
    expect(r.refused?.key).toBe("iban.checkDigits");
  });

  it("backspace at raw index 2 with an empty body deletes the country's second letter", () => {
    expect(applyDelete(plain, "DE", 2, 2, "back").raw).toBe("D");
  });
});

describe("composition end and other native edits", () => {
  it("a Gboard-style composed IBAN regroups at composition end", () => {
    const r = fromNative(plain, "", DE);
    expect(r.raw).toBe(DE);
    expect(r.display).toBe("DE89 3704 0044 0532 0130 00");
  });

  it("a composed look-alike is read as its digit: nothing shifts (ruling 12.10)", () => {
    const r = fromNative(plain, "DE89", "DE89 37O4");
    expect(r.raw).toBe("DE893704");
    expect(r.refused).toBeNull();
    expect(r.notes.map((n) => n.text)).toContain(
      "‚O‘ als 0 gelesen.",
    );
    expect(fromNative(plain, "DE89", "DE89 3l04").raw).toBe("DE893104");
  });

  it("a composed letter with no digit meaning loses only that character: the tail is kept, said honestly", () => {
    // The engine keeps the valid tail. The tail then moves one place, which is
    // acceptable HERE only because x has no digit meaning (the person did not
    // mean a digit); the length and the checksum catch a wrong number anyway.
    const r = fromNative(plain, "DE89", "DE89 37X4");
    expect(r.raw).toBe("DE89374");
    expect(r.refused?.glyph).toBe("X");
    expect(r.refused?.text).toBe(
      "Bei DE nur Ziffern – ‚X‘ haben wir weggelassen.",
    );
  });

  it("an Android backspace that only took the group space deletes the digit before it", () => {
    const r = fromNative(plain, "DE8937040044", "DE89 37040044");
    expect(r.raw).toBe("DE893700044");
  });
});

describe("the head is positional", () => {
  const ins = (raw: string, at: number, ch: string) =>
    applyInsert(plain, raw, at, at, ch, "type");
  const del = (raw: string, a: number, b: number, dir: "back" | "fwd" = "back") =>
    applyDelete(plain, raw, a, b, dir);
  const head = (raw: string) =>
    raw.length < 2 ||
    (/^[A-Z]{2}/.test(raw) &&
      (raw.length === 2 || /^\d{1,2}$/.test(raw.slice(2, 4))));

  it("a letter at 0 or 1 overtypes the country letter, the body stays where it is", () => {
    const r = ins("DE8937040044", 0, "A");
    expect(r.raw).toBe("AE8937040044");
    expect(r.caret).toBe(1);
    expect(ins("DE8937040044", 1, "K").raw).toBe("DK8937040044");
  });

  it("a letter that makes no country is refused with the prefix named; a digit at 0 or 1 is refused", () => {
    // Q starts a country (QA): the pair is judged when its second letter arrives.
    expect(ins("DE8937040044", 0, "Q").raw).toBe("QE8937040044");
    const q = ins("QE8937040044", 1, "X");
    expect(q.raw).toBe("QE8937040044");
    expect(q.refused?.text).toBe("‚QX‘ ist kein Länderkürzel – QA?");
    // A letter that starts no country at all is refused at once.
    expect(ins("DE8937040044", 0, "W").raw).toBe("DE8937040044");
    expect(ins("DE8937040044", 0, "5").raw).toBe("DE8937040044");
    expect(ins("DE8937040044", 1, "5").raw).toBe("DE8937040044");
  });

  it("a digit at 2 or 3 overtypes a check digit, a letter there is refused", () => {
    expect(ins("DE8937040044", 2, "5").raw).toBe("DE5937040044");
    expect(ins("DE8937040044", 3, "5").raw).toBe("DE8537040044");
    const r = ins("DE8937040044", 2, "E");
    expect(r.raw).toBe("DE8937040044");
    expect(r.refused).not.toBeNull();
    // 00 can never be check digits: the pair is judged with its second digit.
    expect(ins("DE0037040044", 3, "0").raw).toBe("DE0037040044");
    expect(ins("DE0037040044", 3, "0").refused).not.toBeNull();
  });

  it("a delete that would pull the body into the head is refused; the whole value or the tail may go", () => {
    for (const [a, b] of [[1, 2], [0, 1], [0, 2], [2, 3], [3, 4], [0, 4], [1, 5]] as [number, number][]) {
      const r = del("DE8937040044", a, b);
      expect(r.raw, `${a}..${b}`).toBe("DE8937040044");
      expect(r.refused?.key).toBe("iban.headKept");
    }
    expect(del("DE8937040044", 0, 12).raw).toBe("");
    expect(del("DE8937040044", 2, 12).raw).toBe("DE");
    expect(del("DE8937040044", 12, 12).raw).toBe("DE893704004");
  });

  it("typing over a selected country overtypes from its start; what does not fit is refused", () => {
    const type = (raw: string, a: number, b: number, ch: string) =>
      applyInsert(plain, raw, a, b, ch, "type");
    // Select „DE" and type „A": the first letter goes over the D, the E stays.
    const first = type("DE8937040044", 0, 2, "A");
    expect(first.raw).toBe("AE8937040044");
    expect(first.caret).toBe(1);
    // A country that does not exist is refused with its prefix named, the selection stays.
    const q = type("DE8937040044", 0, 2, "Q");
    expect(q.raw).toBe("QE8937040044");
    const qx = type(q.raw, 1, 1, "X");
    expect(qx.raw).toBe("QE8937040044");
    expect(qx.refused?.text).toBe("‚QX‘ ist kein Länderkürzel – QA?");
    // Select the check digits and type a digit, then another letter there.
    expect(type("DE8937040044", 2, 4, "5").raw).toBe("DE5937040044");
    expect(type("DE8937040044", 2, 4, "E").refused).not.toBeNull();
    // Two characters pasted over the two country letters overtype both.
    expect(applyInsert(plain, "DE8937040044", 0, 2, "AT", "paste").raw).toBe("AT8937040044");
    // More than the selection holds (into the check digits) or a plain delete: refused.
    expect(type("DE8937040044", 0, 1, "A").raw).toBe("AE8937040044");
    expect(applyInsert(plain, "DE8937040044", 0, 2, "ATX", "paste").raw).toBe("DE8937040044");
  });

  it("a selection crossing head and body: typing overtypes only its first character, the body stays", () => {
    const r = applyInsert(plain, "DE8937040044", 1, 6, "K", "type");
    expect(r.raw).toBe("DK8937040044");
    expect(r.caret).toBe(2);
    // A digit over the country letter is refused, nothing changes.
    const bad = applyInsert(plain, "DE8937040044", 1, 6, "5", "type");
    expect(bad.raw).toBe("DE8937040044");
    expect(bad.refused).not.toBeNull();
  });

  it("changing the country by typing over the head works for every country, key by key", () => {
    const keys = (raw: string, a: number, b: number, text: string) => {
      let cur = raw;
      let sel: [number, number] = [a, b];
      for (const ch of text) {
        const r = applyInsert(plain, cur, sel[0], sel[1], ch, "type");
        expect(r.refused, `${text}: ${ch}`).toBeNull();
        cur = r.raw;
        sel = [r.caret, r.caret];
      }
      return cur;
    };
    // The first group „DE89“ (a double click) typed over with a whole head.
    expect(keys("DE8937040044", 0, 4, "NL91").slice(0, 4)).toBe("NL91");
    expect(keys("DE8937040044", 0, 4, "FR76").slice(0, 4)).toBe("FR76");
    expect(keys("DE8937040044", 0, 4, "CH93").slice(0, 4)).toBe("CH93");
    // The country alone, and the caret at 0 or 1.
    expect(keys("DE8937040044", 0, 2, "PL").slice(0, 2)).toBe("PL");
    expect(keys("DE8937040044", 0, 0, "LU").slice(0, 2)).toBe("LU");
    // The body is where it was, and a pair that is no country is still refused.
    expect(keys("DE8937040044", 0, 4, "NL91").slice(4)).toBe("37040044");
    const bad = applyInsert(plain, "NE8937040044", 1, 1, "X", "type");
    expect(bad.refused).not.toBeNull();
    expect(bad.raw).toBe("NE8937040044");
  });

  it("a typed letter equal to the one under the caret consumes its position", () => {
    const keys = (raw: string, a: number, b: number, text: string) => {
      let cur = raw;
      let sel: [number, number] = [a, b];
      for (const ch of text) {
        const r = applyInsert(plain, cur, sel[0], sel[1], ch, "type");
        expect(r.refused, `${text}: ${ch}`).toBeNull();
        cur = r.raw;
        sel = [r.caret, r.caret];
      }
      return { raw: cur, caret: sel[0] };
    };
    const body = "DE89370400440532013000";
    // Double click on the first group, the same country with other check digits.
    const a = keys(body, 0, 4, "DE44");
    expect(a.raw).toBe("DE44370400440532013000");
    expect(a.raw).toHaveLength(22);
    expect(a.caret).toBe(4);
    // Home + DE: the value stays, the caret stands behind the pair.
    expect(keys(body, 0, 0, "DE")).toEqual({ raw: body, caret: 2 });
    // A 0-2 selection + DE: unchanged.
    expect(keys(body, 0, 2, "DE")).toEqual({ raw: body, caret: 2 });
    // A different country still wins and cuts to its length.
    expect(keys(body, 0, 4, "NL91").raw.slice(0, 4)).toBe("NL91");
    // One identical key alone moves the caret on.
    expect(applyInsert(plain, body, 0, 0, "D", "type").caret).toBe(1);
  });

  it("nothing a keyboard can do breaks the head (fuzz over insert, overtype, delete, select-replace)", () => {
    let seed = 12345;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    const keys = ["D", "E", "A", "T", "Q", "0", "1", "8", "9", "O", "X", "l"];
    let raw = "DE8937040044";
    for (let i = 0; i < 4000; i++) {
      const at = rnd(raw.length + 1);
      const op = rnd(4);
      let r: EditResult;
      if (op === 0) r = applyInsert(plain, raw, at, at, keys[rnd(keys.length)]!, "type");
      else if (op === 1) r = applyDelete(plain, raw, at, at, rnd(2) ? "back" : "fwd");
      else if (op === 2) {
        const b = Math.min(raw.length, at + rnd(5));
        r = applyDelete(plain, raw, at, b, "back");
      } else {
        const b = Math.min(raw.length, at + rnd(4));
        r = applyInsert(plain, raw, at, b, keys[rnd(keys.length)]!, "type");
      }
      raw = r.raw;
      expect(head(raw), `step ${i}: ${raw}`).toBe(true);
      if (raw.length < 6) raw = "DE8937040044";
    }
  });

  it("a pasted IBAN that wraps across lines is one IBAN (LF, CRLF, U+2028)", () => {
    for (const nl of ["\n", "\r\n", "\u2028", "\n\n", " \n "]) {
      const r = applyInsert(plain, "", 0, 0, `DE89 3704${nl}0044 0532${nl}0130 00`, "paste");
      expect(r.raw, JSON.stringify(nl)).toBe(DE);
    }
  });

  it("a long run of digits without country and check digits is the body: refused, no DE adopted", () => {
    const r = applyInsert(ghostDE, "", 0, 0, "3704 0044 0532 0130 00", "paste");
    expect(r.raw).toBe("");
    expect(r.refused?.key).toBe("iban.bodyOnly");
    expect(r.refused?.text).toBe("Es fehlen Länderkürzel und Prüfziffern.");
  });

  it("a composed word with a meaningless letter loses only it, from an empty field too", () => {
    const r = fromNative(plain, "", "de89370x0400");
    expect(r.raw).toBe("DE893700400");
    expect(r.refused?.glyph).toBe("X");
    expect(r.refused?.text).toBe("Bei DE nur Ziffern – ‚X‘ haben wir weggelassen.");
  });

  it("a value that starts with no country says so, not a „group of 89“", () => {
    const v = ibanVerdict("8937040044");
    expect(v.verdict).toBe("malformed");
    expect(reasonText(ibanMessagesDe, v.reason!)).toBe(
      "Am Anfang fehlt das Länderkürzel, z. B. DE.",
    );
  });
});

describe("verdict, progress, charge", () => {
  it("empty, and an adopted or prefilled country alone is empty", () => {
    expect(ibanVerdict("").verdict).toBe("empty");
    expect(ibanVerdict("DE", { supplied: 2 }).verdict).toBe("empty");
    expect(ibanVerdict("DE", { supplied: 2 }).progress).toBe(0);
    expect(ibanVerdict("DE").verdict).toBe("partial");
  });

  it("partial with the places left", () => {
    const s = ibanVerdict("DE893704");
    expect(s.verdict).toBe("partial");
    expect(s.left).toBe(14);
    expect(s.reason).toEqual({ key: "short", left: 14, cc: "DE", n: 22 });
    expect(reasonText(ibanMessagesDe, s.reason!)).toBe(
      "Noch 14 Stellen – DE-IBANs haben 22.",
    );
  });

  it("progress counts only what the person typed", () => {
    expect(ibanVerdict("DE8", { supplied: 2 }).progress).toBeCloseTo(1 / 20);
    expect(ibanVerdict("DE8").progress).toBeCloseTo(3 / 22);
    expect(ibanVerdict("D").progress).toBeCloseTo(1 / 22);
    expect(ibanVerdict(DE, { supplied: 2 }).progress).toBe(1);
  });

  it("progress rises monotonically while typing and falls only on deletion", () => {
    let prev = 0;
    for (let i = 3; i <= DE.length; i++) {
      const p = ibanVerdict(DE.slice(0, i), { supplied: 2 }).progress;
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    expect(ibanVerdict(DE.slice(0, 10), { supplied: 2 }).progress).toBeLessThan(
      prev,
    );
  });

  it("valid; a pending resolver counts as valid; a found bank is parsed", () => {
    expect(ibanVerdict(DE).verdict).toBe("valid");
    expect(ibanVerdict(DE, { bank: { status: "pending" } }).verdict).toBe(
      "valid",
    );
    const s = ibanVerdict(DE, {
      bank: { status: "found", name: "Commerzbank", bic: "COBADEFFXXX" },
    });
    expect(s.parsed).toEqual({
      country: "DE",
      check: "89",
      bban: "370400440532013000",
      bankCode: "37040044",
      bank: { name: "Commerzbank", bic: "COBADEFFXXX" },
    });
  });

  it("unusual when the checksum passes but the bank code is unknown", () => {
    const s = ibanVerdict(DE, { bank: { status: "unknown" } });
    expect(s.verdict).toBe("unusual");
    expect(reasonText(ibanMessagesDe, s.reason!)).toBe(
      "Bank noch unbekannt – die Prüfziffern passen aber.",
    );
    expect(ibanVerdict(DE, { bank: { status: "unsupported" } }).verdict).toBe(
      "valid",
    );
    expect(ibanVerdict(DE, { bank: { status: "error" } }).verdict).toBe(
      "valid",
    );
  });

  it("invalid checksum: the plain sentence, or the bank-code groups when the code is unknown", () => {
    const bad = "DE89370400440532013001";
    expect(ibanVerdict(bad).reason).toEqual({ key: "checksum" });
    const s = ibanVerdict(bad, { bank: { status: "unknown" } });
    expect(s.verdict).toBe("invalid");
    expect(s.reason).toEqual({
      key: "checksumBank",
      bankCode: "37040044",
      groups: [1, 2],
    });
    expect(reasonText(ibanMessagesDe, s.reason!)).toBe(
      "BLZ unbekannt – prüf Gruppe 2 und 3.",
    );
  });

  it("a stored value says what typing would have said, naming the character", () => {
    const say = (raw: string) => reasonText(ibanMessagesDe, ibanVerdict(raw).reason!);
    // Check digits first, as typing does: never „Gruppe 1 hat ein Zeichen…".
    expect(say("DE0012341234123412341234".slice(0, 22))).toBe(
      "Prüfziffern liegen zwischen 02 und 98.",
    );
    // A look-alike letter in an account block: named, with the digit it stands for.
    expect(say("DE89370400440532O13000")).toBe("Im fünften Block steht ein ‚O‘ statt einer 0.");
    // Any other letter where DE has digits.
    expect(say("DE89370X00440532013000")).toBe(
      "Im zweiten Block steht ‚X‘ – bei DE gehören da Ziffern hin.",
    );
  });

  it("malformed only for what typing cannot produce (a prefill, an autofill)", () => {
    const s = ibanVerdict("DE89370X00440532013000");
    expect(s.verdict).toBe("malformed");
    expect(s.reason).toEqual({
      key: "malformed",
      cc: "DE",
      at: 7,
      group: 1,
      issue: "digitHere",
      c: "X",
    });
    expect(ibanVerdict("DE01370400440532013000").verdict).toBe("malformed");
    expect(ibanVerdict(DE + "0").verdict).toBe("malformed");
  });

  it("charge: honest progress while partial, 0 (drain) when complete but wrong, 1 when right, just under 1 with a question", () => {
    const partial = ibanVerdict("DE89370400", { supplied: 0 });
    expect(ibanCharge(partial)).toBe(partial.progress);
    expect(ibanCharge({ verdict: "partial", progress: NaN })).toBe(0);
    expect(ibanCharge(ibanVerdict("DE89370400440532013001"))).toBe(0);
    expect(ibanCharge(ibanVerdict("TR", { countries: SEPA_COUNTRIES }))).toBe(0);
    expect(ibanCharge(ibanVerdict(DE))).toBe(1);
    // Unusual (bank unknown) shows the quiet ?: no completion beside it.
    expect(ibanCharge(ibanVerdict(DE, { bank: { status: "unknown" } }))).toBe(
      IBAN_DOUBT_CHARGE,
    );
    expect(ibanCharge(ibanVerdict(DE, { bank: { status: "pending" } }))).toBe(1);
    expect(ibanCharge(ibanVerdict(""))).toBe(0);
    expect(ibanCharge(null)).toBe(0);
  });

  it("the countdown line, the bank countdown, the valid line", () => {
    expect(ibanLine(ibanMessagesDe, ibanVerdict("DE8", { supplied: 2 }))).toBe(
      "Deutschland: noch 19 Stellen.",
    );
    expect(
      ibanLine(ibanMessagesDe, ibanVerdict("DE8937040044"), "Commerzbank"),
    ).toBe("Commerzbank – noch 10 Stellen.");
    expect(ibanLine(ibanMessagesDe, ibanVerdict(DE.slice(0, 21)))).toBe(
      "Deutschland: noch eine Stelle.",
    );
    expect(ibanLine(ibanMessagesDe, ibanVerdict(DE), "Commerzbank")).toBe(
      "Commerzbank",
    );
    expect(ibanLine(ibanMessagesDe, ibanVerdict(DE))).toBe("Passt.");
    expect(ibanLine(ibanMessagesDe, ibanVerdict("D"))).toBeNull();
  });
});

describe("bank code, template, ghost", () => {
  it("the bank code appears once complete, with the groups it spans", () => {
    expect(ibanBankCode("DE893704004")).toBeNull();
    expect(ibanBankCode("DE8937040044")).toBe("37040044");
    expect(ibanBankGroups("DE")).toEqual([1, 2]);
    expect(ibanBankGroups("AT")).toEqual([1, 2]);
    expect(ibanBankGroups("GB")).toEqual([1]);
  });

  it("the structural ghost says what goes where, never zeros", () => {
    expect(ibanTemplate("DE")).toBe("DENN NNNN NNNN NNNN NNNN NN");
    expect(ibanTemplate("GB")).toBe("GBNN AAAA NNNN NNNN NNNN NN");
    expect(ibanTemplate("CH")).toBe("CHNN NNNN NXXX XXXX XXXX X");
    expect(ibanGhostRest("DE8937")).toBe("NN NNNN NNNN NNNN NN");
    expect(ibanGhostRest("DE89")).toBe(" NNNN NNNN NNNN NNNN NN");
    expect(ibanGhostRest("")).toBe("");
    expect(ibanGhostRest("", "DE")).toBe("DENN NNNN NNNN NNNN NNNN NN");
    expect(ibanGhostRest(DE)).toBe("");
  });

  it("the mask is closed and at rest only at full length", () => {
    expect(plain.closure(DE)).toBe("closed");
    expect(plain.atRest(DE)).toBe(true);
    expect(plain.atRest(DE.slice(0, 21))).toBe(false);
    expect(plain.limit?.("DE89")?.max).toBe(22);
    expect(plain.limit?.("D")?.max).toBe(34);
  });
});

describe("the app's corpus still holds (validateIban, formatIban, maskIbanDisplay)", () => {
  it.each([
    ["DE89370400440532013000"],
    ["FR1420041010050500013M02606"],
    ["GB29NWBK60161331926819"],
    ["IT60X0542811101000000123456"],
    ["ES9121000418450200051332"],
    ["DE89 3704 0044 0532 0130 00"],
    ["de89370400440532013000"],
  ])("accepts %s", (iban) => {
    expect(validateIban(iban)).toBe(true);
  });

  it.each([
    ["DE90370400440532013000"],
    ["DE8937040044"],
    ["DE89370400440532013000XXXX"],
    ["US12345678901234567890"],
    ["DE89*3704*0044*0532*013000"],
    [""],
  ])("rejects %s", (iban) => {
    expect(validateIban(iban)).toBe(false);
  });

  it("is strict about the text: separators, case and a label, nothing else", () => {
    expect(validateIban("IBAN: DE89 3704 0044 0532 0130 00")).toBe(true);
    expect(validateIban("DE89.3704-0044 0532 0130 00")).toBe(true);
    expect(validateIban("Meine IBAN ist DE89 3704 0044 0532 0130 00")).toBe(
      false,
    );
  });

  it("the shared normaliser never cuts: a too-long value stays too long for the server", () => {
    expect(normalizeIban("DE89370400440532013000999")).toBe(
      "DE89370400440532013000999",
    );
    expect(validateIban(normalizeIban("DE89370400440532013000999"))).toBe(
      false,
    );
    expect(
      normalizeIban("Meine IBAN ist DE89 3704 0044 0532 0130 00, danke"),
    ).toBe(DE);
  });

  it("applies the country policy only when asked", () => {
    const tr = IBAN_REGISTRY.TR!.example;
    expect(validateIban(tr)).toBe(true);
    expect(validateIban(tr, { countries: SEPA_COUNTRIES })).toBe(false);
    expect(
      validateIban(IBAN_REGISTRY.RS!.example, { countries: SEPA_COUNTRIES }),
    ).toBe(true);
    expect(
      validateIban(IBAN_REGISTRY.FO!.example, { countries: SEPA_COUNTRIES }),
    ).toBe(false);
  });

  it("formats in paper groups and masks a stored IBAN", () => {
    expect(formatIban("de89-3704-0044-0532-0130-00")).toBe(
      "DE89 3704 0044 0532 0130 00",
    );
    expect(maskIbanDisplay(DE)).toBe("DE89 •••• 3000");
    expect(maskIbanDisplay(null)).toBeNull();
  });
});

describe("messages", () => {
  const countries = ["DE", "NL", "CH", "GB", "TR", "VA"];

  it("German plurals and names, label-style only", () => {
    const m = ibanMessagesDe;
    expect(m.countdown("DE", 18)).toBe("Deutschland: noch 18 Stellen.");
    expect(m.countdown("DE", 1)).toBe("Deutschland: noch eine Stelle.");
    expect(m.bankCountdown("Stadtsparkasse München", 1)).toBe(
      "Stadtsparkasse München – noch eine Stelle.",
    );
    expect(m.short(1, "DE", 22)).toBe(
      "Noch eine Stelle – DE-IBANs haben 22.",
    );
    expect(m.noCountry("DX", ["DE", "DK"])).toBe(
      "‚DX‘ ist kein Länderkürzel – DE oder DK?",
    );
    expect(m.countryAnnounce("CH", 21)).toBe("Schweiz: IBAN mit 21 Stellen.");
    expect(m.ok("Commerzbank")).toBe("IBAN passt, Commerzbank.");
  });

  it("English mirrors it", () => {
    const m = ibanMessagesEn;
    expect(m.countdown("DE", 18)).toBe("Germany: 18 to go.");
    expect(m.countdown("DE", 1)).toBe("Germany: 1 to go.");
    expect(m.noCountry("DX", ["DE", "DK"])).toBe(
      "‘DX’ isn't a country code – DE or DK?",
    );
    expect(m.checksumBank("37040044", [1, 2])).toBe(
      "Unknown bank code – check groups 2 and 3.",
    );
  });

  it("every country template, both packs, 1 and n (snapshot)", () => {
    const out: Record<string, string[]> = {};
    for (const m of [ibanMessagesDe, ibanMessagesEn]) {
      for (const cc of countries) {
        const n = IBAN_REGISTRY[cc]!.length;
        out[`${m.lang}:${cc}`] = [
          m.countdown(cc, 1),
          m.countdown(cc, n - 2),
          m.countryAnnounce(cc, n),
          m.digitHere(cc),
          m.letterHere(cc),
          m.tooLong(cc, n),
          m.short(1, cc, n),
          m.short(5, cc, n),
          m.composedRefused(cc, "O"),
          m.countryNotAllowed(cc),
          m.malformed(cc, 2),
          m.adopted(cc),
        ];
      }
    }
    expect(out).toMatchSnapshot();
  });
});

describe("a keyboard's whole word in the middle of an IBAN", () => {
  it("keeps what fits and names the character it left out, never silently", () => {
    const r = applyInsert(plain, "DE89", 4, 4, "3#3", "native");
    expect(r.raw).toBe("DE8933");
    expect(r.refused?.text).toBe(ibanMessagesDe.removed("#"));
  });
  it("only separators go silently from a bare body", () => {
    expect(parseIbanText("3704-0044.0532/0130 00").raw).toBe("370400440532013000");
    expect(parseIbanText("3#3").raw).toBe("3#3");
  });
});
