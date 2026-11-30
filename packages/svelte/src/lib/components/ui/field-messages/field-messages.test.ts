import { describe, it, expect } from "vitest";
import { fieldMessagesEn, type FieldMessages } from "./index.js";
import { fieldMessagesDe } from "../../../locales/de/field-messages.js";

const KEYS = Object.keys(fieldMessagesEn).sort();

describe("FieldMessages", () => {
  it("the core pack is English and names no domain word", () => {
    const text = [
      fieldMessagesEn.change,
      fieldMessagesEn.overridden("L"),
      fieldMessagesEn.restored("L", "S", "V"),
      fieldMessagesEn.resetName("L", "S"),
      fieldMessagesEn.gateCount(3),
      fieldMessagesEn.gateDone,
      fieldMessagesEn.sectionComplete,
    ].join(" ");
    expect(text).not.toMatch(/[äöüß]|Ändern|offen|vollständig|wieder/);
    expect(fieldMessagesEn.gateCount(3)).toBe("3 still open");
  });

  it("the German product pack covers every key, so no string falls back to English", () => {
    expect(Object.keys(fieldMessagesDe).sort()).toEqual(KEYS);
  });

  it("the German pack builds each sentence in German word order", () => {
    const de: FieldMessages = fieldMessagesDe;
    expect(de.resetName("Abfluss-Datum", "wie Rechnungsdatum")).toBe(
      "Abfluss-Datum zurücksetzen: wie Rechnungsdatum",
    );
    expect(de.restored("Abfluss-Datum", "wie Rechnungsdatum", "25.09.2026")).toBe(
      "Abfluss-Datum: wieder wie Rechnungsdatum, 25.09.2026",
    );
    expect(de.gateCount(2)).toBe("Noch 2 offen");
    expect(de.sectionComplete).toBe("(vollständig)");
  });
});
