import { ibanMessagesEn } from "../iban-field/iban-messages.js";
import { describe, expect, it } from "vitest";
import { plural, smartFieldMessages, smartFieldMessagesEn } from "./messages.js";
import { ibanMessagesDe, smartFieldMessagesDe } from "../../../locales/de/index.js";

const foldDe = smartFieldMessagesDe.foldRefusals;
const foldEn = smartFieldMessagesEn.foldRefusals;

describe("resolution (English -> packs in effect -> own keys)", () => {
  it("speaks English with no pack in effect", () => {
    expect(smartFieldMessages.resolve(null).ok).toBe("Looks good.");
  });

  it("a pack's keys beat English; own keys beat both", () => {
    const provided = { messages: { ...smartFieldMessagesDe, dismiss: "Passt schon" } };
    const m = smartFieldMessages.resolve(provided, { undo: "Zurück" });
    expect(m.ok).toBe("Passt.");
    expect(m.dismiss).toBe("Passt schon");
    expect(m.undo).toBe("Zurück");
  });

  it("a partial pack keeps English for the keys it leaves out", () => {
    const m = smartFieldMessages.resolve({ messages: { ok: "Bien." } });
    expect(m.ok).toBe("Bien.");
    expect(m.undo).toBe("Undo");
  });

  it("the two packs have the same keys", () => {
    expect(Object.keys(smartFieldMessagesEn).sort()).toEqual(
      Object.keys(smartFieldMessagesDe).sort(),
    );
  });
});

describe("plural", () => {
  const forms = {
    one: "noch eine Stelle",
    other: (n: number) => `noch ${n} Stellen`,
  };
  it("uses Intl.PluralRules per language", () => {
    expect(plural("de", 1, forms)).toBe("noch eine Stelle");
    expect(plural("de", 18, forms)).toBe("noch 18 Stellen");
    expect(plural("de", 0, forms)).toBe("noch 0 Stellen");
    expect(plural("en", 1, { one: "1 left", other: (n) => `${n} left` })).toBe(
      "1 left",
    );
  });
});

describe("foldRefusals", () => {
  it("says a shared reason once and names every character", () => {
    const a = "Mitgliedsnummern haben nur Ziffern – ‚a‘ passt nicht.";
    const b = "Mitgliedsnummern haben nur Ziffern – ‚b‘ passt nicht.";
    const ab = foldDe(a, b);
    expect(ab).toBe("Mitgliedsnummern haben nur Ziffern – ‚a‘ und ‚b‘ passen nicht.");
    expect(foldDe(ab!, a)).toBe(ab);
    expect(foldDe(ab!, "Mitgliedsnummern haben nur Ziffern – ‚c‘ passt nicht.")).toBe(
      "Mitgliedsnummern haben nur Ziffern – ‚a‘, ‚b‘ und ‚c‘ passen nicht.",
    );
    expect(foldEn("“a” doesn’t fit here.", "“b” doesn’t fit here.")).toBe("“a” and “b” don’t fit here.");
  });

  it("folds a glued verb („passt\u00a0nicht“) the same way", () => {
    const a = "Mitgliedsnummern haben nur Ziffern – ‚a‘ passt\u00a0nicht.";
    const b = "Mitgliedsnummern haben nur Ziffern – ‚b‘ passt\u00a0nicht.";
    expect(foldDe(a, b)).toBe("Mitgliedsnummern haben nur Ziffern – ‚a‘ und ‚b‘ passen\u00a0nicht.");
  });

  it("never folds a quote after an article or before a singular noun: two sentences", () => {
    const d = ibanMessagesDe.digitHereLookalike;
    const e = ibanMessagesEn.digitHereLookalike;
    expect(foldDe(d("DE", "0", "O"), d("DE", "0", "o"))).toBeNull();
    expect(foldEn(e("DE", "0", "O"), e("DE", "0", "o"))).toBeNull();
    const c = ibanMessagesDe.checkDigitsLookalike;
    expect(foldDe(c("0", "O"), c("0", "o"))).toBeNull();
  });

  it("leaves different reasons to be joined", () => {
    expect(foldDe("Hier gehen nur Ziffern.", "Mitgliedsnummern haben nur Ziffern – ‚b‘ passt nicht.")).toBeNull();
  });
});
