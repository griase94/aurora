// The numeric date order of a locale, and the digit engine read in each order.
import { describe, expect, it } from "vitest";
import { dateOrderOf } from "../../../packages/svelte/src/lib/engines/date/order.js";
import {
  convertDateText,
  displayToIso,
  formatDateTyping,
  impossibleDateGroup,
  isoToDisplay,
  maskDateInput,
  parseDateInput,
} from "../../../packages/svelte/src/lib/engines/date/input.js";

const US = dateOrderOf("en-US");
const GB = dateOrderOf("en-GB");
const DE = dateOrderOf("de-DE");

/** Type `keys` one at a time, as the field does. */
function typed(keys: string, order = US): string {
  let text = "";
  for (const key of keys)
    text = formatDateTyping(text + key, undefined, { order }).display;
  return text;
}

describe("dateOrderOf", () => {
  it("reads the order and separator from the locale", () => {
    expect(dateOrderOf("de-DE")).toEqual({ order: "dmy", separator: "." });
    expect(dateOrderOf("en-GB")).toEqual({ order: "dmy", separator: "/" });
    expect(dateOrderOf("en-US")).toEqual({ order: "mdy", separator: "/" });
    expect(dateOrderOf("sv-SE")).toEqual({ order: "ymd", separator: "-" });
  });

  it("keeps day first with dots for a locale without a region", () => {
    expect(dateOrderOf("en")).toEqual({ order: "dmy", separator: "." });
    expect(dateOrderOf("de")).toEqual({ order: "dmy", separator: "." });
    expect(dateOrderOf(undefined)).toEqual({ order: "dmy", separator: "." });
  });

  it("is day first with dots for an invalid locale", () => {
    expect(dateOrderOf("not a locale!")).toEqual({
      order: "dmy",
      separator: ".",
    });
  });

  it("answers the same object for the same locale", () => {
    expect(dateOrderOf("en-US")).toBe(dateOrderOf("en-US"));
  });
});

describe("the digit engine in each order", () => {
  it("leaves the default day first with dots", () => {
    expect(isoToDisplay("2026-03-15")).toBe("15.03.2026");
    expect(maskDateInput("15032026").display).toBe("15.03.2026");
    expect(displayToIso("15.03.2026", "2026-12-15")).toBe("2026-03-15");
    expect(typed("15032026", DE)).toBe("15.03.2026");
  });

  it("types and reads month first in en-US", () => {
    expect(typed("03152026")).toBe("03/15/2026");
    expect(typed("3152026")).toBe("03/15/2026");
    expect(displayToIso("03/15/2026", "2026-12-15", US)).toBe("2026-03-15");
    expect(isoToDisplay("2026-03-15", US)).toBe("03/15/2026");
  });

  it("keeps day first with the slash in en-GB", () => {
    expect(typed("15032026", GB)).toBe("15/03/2026");
    expect(displayToIso("15/03/2026", "2026-12-15", GB)).toBe("2026-03-15");
    expect(isoToDisplay("2026-03-15", GB)).toBe("15/03/2026");
  });

  it("reads a pasted short US date", () => {
    expect(typed("3/15/26")).toBe("03/15/26");
    expect(displayToIso("03/15/26", "2026-12-15", US)).toBe("2026-03-15");
    expect(
      parseDateInput("3/15/26", { today: "2026-12-15", order: US }),
    ).toMatchObject({
      ok: true,
      iso: "2026-03-15",
      display: "03/15/2026",
    });
  });

  it("accepts every separator in any locale", () => {
    expect(typed("3.15.2026")).toBe("03/15/2026");
    expect(typed("3-15-2026")).toBe("03/15/2026");
    expect(typed("3 15 2026")).toBe("03/15/2026");
    expect(typed("15.3.2026", GB)).toBe("15/03/2026");
  });

  it("names the impossible group of the order", () => {
    expect(impossibleDateGroup("13/", US)).toEqual({
      chars: "13",
      reason: "month",
    });
    expect(impossibleDateGroup("02/30/", US)).toEqual({
      chars: "02/30/",
      reason: "calendar",
    });
    expect(impossibleDateGroup("13.", DE)).toBeNull();
    expect(impossibleDateGroup("32/", GB)).toEqual({
      chars: "32",
      reason: "day",
    });
  });

  it("reads ISO typed year first in every order", () => {
    for (const order of [US, GB, DE]) {
      expect(
        displayToIso(typed("2026-03-15", order), "2026-12-15", order),
      ).toBe("2026-03-15");
      expect(formatDateTyping("2026-03-15", undefined, { order }).display).toBe(
        isoToDisplay("2026-03-15", order),
      );
    }
  });
});

describe("dateOrderOf: bidi marks", () => {
  it("takes the visible separator of an Arabic locale, never a bidi mark", () => {
    for (const locale of ["ar-EG", "ar-SA"]) {
      const o = dateOrderOf(locale);
      expect(o.separator).not.toMatch(/[‎‏؜]/);
      expect(o).toEqual({ order: "dmy", separator: "/" });
    }
  });
});

describe("convertDateText", () => {
  it("rewrites a date group for group into another order", () => {
    expect(convertDateText("03.04.2026", DE, US)).toBe("04/03/2026");
    expect(convertDateText("04/03/2026", US, DE)).toBe("03.04.2026");
    expect(convertDateText("15/03/2026", GB, DE)).toBe("15.03.2026");
    expect(convertDateText("03.04.26", DE, US)).toBe("04/03/26");
    expect(convertDateText("gestern", DE, US)).toBe("gestern");
    expect(convertDateText("", DE, US)).toBe("");
  });

  it("never converts a date still being typed: null, the caller drops it", () => {
    expect(convertDateText("03.", DE, US)).toBeNull();
    expect(convertDateText("03.1", DE, US)).toBeNull();
    expect(convertDateText("03/", US, DE)).toBeNull();
    expect(convertDateText("03.04.202", DE, US)).toBeNull();
  });
});
