// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import { HAIRLINE, NBSP } from "../money/format";
import {
  formatValue,
  formatValueToParts,
  MissingCurrencyError,
  ValueFormatNotWiredError,
} from "./format";
import type { DisplayValue } from "./types";

const MINUS = "−";
const de = { locale: "de-DE" } as const;
const en = { locale: "en-US" } as const;

describe("number and count", () => {
  it("formats a number with the options given, minus as U+2212", () => {
    expect(formatValue(1234.5, { kind: "number" }, de)).toBe("1.234,5");
    expect(
      formatValue(
        -1234.56,
        { kind: "number", options: { maximumFractionDigits: 1 } },
        en,
      ),
    ).toBe(`${MINUS}1,234.6`);
  });

  it("prints no signed zero unless the options ask for a sign", () => {
    expect(formatValue(-0, { kind: "number" }, en)).toBe("0");
    expect(
      formatValue(
        -0.0001,
        { kind: "number", options: { maximumFractionDigits: 2 } },
        en,
      ),
    ).toBe("0");
    expect(
      formatValue(
        -0.0001,
        { kind: "number", options: { signDisplay: "auto" } },
        en,
      ),
    ).toBe(`${MINUS}0`);
  });

  it("formats a count whole and grouped; nothing rounds to a signed zero", () => {
    expect(formatValue(1234.6, { kind: "count" }, de)).toBe("1.235");
    expect(formatValue(-12, { kind: "count" }, en)).toBe(`${MINUS}12`);
    expect(formatValue(-0.2, { kind: "count" }, en)).toBe("0");
  });
});

describe("percent and ratio", () => {
  it("reads a share from 0 to 1, with the fraction digits asked for", () => {
    expect(formatValue(0.25, { kind: "percent" }, en)).toBe("25%");
    expect(formatValue(0.255, { kind: "percent", fractionDigits: 1 }, de)).toBe(
      `25,5${NBSP}%`,
    );
    expect(formatValue(-0.25, { kind: "percent" }, en)).toBe(`${MINUS}25%`);
  });

  it("sets the hairline before % on the ui channel", () => {
    expect(
      formatValue(0.25, { kind: "percent" }, { ...de, channel: "ui" }),
    ).toBe(`25${HAIRLINE}%`);
  });

  it("prints a count out of a total", () => {
    expect(formatValue(17, { kind: "ratio", total: 20 }, en)).toBe("17/20");
    expect(formatValue(1500, { kind: "ratio", total: 2000 }, de)).toBe(
      "1.500/2.000",
    );
  });
});

describe("money", () => {
  it("takes integer minor units, the digits from the currency", () => {
    expect(formatValue(-123456, { kind: "money", currency: "EUR" }, de)).toBe(
      `${MINUS}1.234,56${NBSP}€`,
    );
    expect(
      formatValue(
        -129900,
        { kind: "money", currency: "JPY" },
        {
          locale: "ja-JP",
        },
      ),
    ).toBe(`${MINUS}￥129,900`);
    expect(formatValue(1234567, { kind: "money", currency: "KWD" }, en)).toBe(
      `KWD${NBSP}1,234.567`,
    );
  });

  it("takes the currency from the options when the format names none", () => {
    expect(
      formatValue(12345, { kind: "money" }, { ...en, currency: "USD" }),
    ).toBe("$123.45");
  });

  it("throws a clear error without a currency", () => {
    expect(() => formatValue(1, { kind: "money" }, de)).toThrow(
      MissingCurrencyError,
    );
  });

  it("follows sign: auto, always (zero unsigned), never", () => {
    const eur = { kind: "money", currency: "EUR" } as const;
    expect(formatValue(12345, { ...eur, sign: "always" }, de)).toBe(
      `+123,45${NBSP}€`,
    );
    expect(formatValue(0, { ...eur, sign: "always" }, de)).toBe(`0,00${NBSP}€`);
    expect(formatValue(-12345, { ...eur, sign: "never" }, de)).toBe(
      `123,45${NBSP}€`,
    );
    expect(formatValue(-0.4, eur, de)).toBe(`0,00${NBSP}€`);
  });

  it("prints an outflow as its magnitude with exactly one minus, whatever sign says", () => {
    const usd = { kind: "money", currency: "USD", flow: "outflow" } as const;
    expect(formatValue(12345, usd, en)).toBe(`${MINUS}$123.45`);
    expect(formatValue(-12345, { ...usd, sign: "never" }, en)).toBe(
      `${MINUS}$123.45`,
    );
    expect(formatValue(0, usd, en)).toBe("$0.00");
  });

  it("keeps the locale's sign position", () => {
    expect(
      formatValue(
        -97240,
        { kind: "money", currency: "CHF" },
        {
          locale: "de-CH",
        },
      ),
    ).toBe(`CHF${MINUS}972.40`);
  });

  it("prints the compact notation with the true minus", () => {
    const compact = { kind: "money", notation: "compact" } as const;
    expect(formatValue(-123456789, { ...compact, currency: "USD" }, en)).toBe(
      `${MINUS}$1.2M`,
    );
    expect(formatValue(123456789, { ...compact, currency: "EUR" }, de)).toBe(
      `1,2${NBSP}Mio.${NBSP}€`,
    );
    expect(
      formatValue(
        123456789,
        { ...compact, currency: "EUR", sign: "always" },
        de,
      ),
    ).toBe(`+1,2${NBSP}Mio.${NBSP}€`);
  });

  it("keeps the minor digits below the compact threshold", () => {
    const compact = { kind: "money", notation: "compact" } as const;
    expect(formatValue(-40, { ...compact, currency: "EUR" }, en)).toBe(
      `${MINUS}€0.40`,
    );
    expect(formatValue(99999, { ...compact, currency: "USD" }, en)).toBe(
      "$999.99",
    );
    expect(formatValue(100000, { ...compact, currency: "USD" }, en)).toBe(
      "$1K",
    );
  });

  it("hands out the runs in reading order, the hairline gap on the ui channel", () => {
    expect(
      formatValueToParts(
        -123456,
        { kind: "money", currency: "EUR" },
        { ...de, channel: "ui" },
      ),
    ).toEqual([
      { type: "minusSign", value: MINUS },
      { type: "integer", value: "1.234" },
      { type: "decimal", value: "," },
      { type: "fraction", value: "56" },
      { type: "literal", value: HAIRLINE },
      { type: "currency", value: "€" },
    ]);
  });
});

describe("date", () => {
  it("formats a calendar date in the locale, never moved by a zone", () => {
    expect(
      formatValue("2026-12-14", { kind: "date" }, { locale: "en-GB" }),
    ).toBe("14 Dec 2026");
    expect(
      formatValue("2026-01-01", { kind: "date", dateStyle: "long" }, de),
    ).toBe("1. Januar 2026");
  });

  it("reads years before 100 as written", () => {
    expect(
      formatValue("0050-03-01", { kind: "date", dateStyle: "long" }, en),
    ).toBe("March 1, 50");
  });

  it("refuses a string that is not a calendar date", () => {
    for (const bad of ["2026-02-30", "2026-1-1", "14.12.2026"])
      expect(
        () => formatValue(bad as "2026-01-01", { kind: "date" }, de),
        bad,
      ).toThrow(RangeError);
  });
});

describe("what the caller must pass", () => {
  it("throws the typed not-wired error for a duration", () => {
    let error: unknown;
    try {
      formatValue(90, { kind: "duration" }, de);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ValueFormatNotWiredError);
    expect((error as ValueFormatNotWiredError).kind).toBe("duration");
  });

  it("refuses a kind the vocabulary does not name", () => {
    expect(() =>
      formatValue(1, { kind: "weight" } as unknown as { kind: "count" }, de),
    ).toThrow(TypeError);
  });

  it("needs a locale", () => {
    expect(() =>
      formatValue(1, { kind: "count" }, {} as unknown as typeof de),
    ).toThrow(TypeError);
  });

  it("joins the parts into the string", () => {
    const cases = [
      [0.125, { kind: "percent", fractionDigits: 1 }],
      [-97240, { kind: "money", currency: "EUR", sign: "always" }],
      [17, { kind: "ratio", total: 20 }],
    ] as const;
    for (const [value, format] of cases)
      expect(
        formatValueToParts(value, format, de)
          .map((p) => p.value)
          .join(""),
      ).toBe(formatValue(value, format, de));
  });

  it("types a DisplayValue's value by its kind", () => {
    expectTypeOf<
      Extract<DisplayValue, { kind: "date" }>["value"]
    >().toEqualTypeOf<`${number}-${number}-${number}`>();
    expectTypeOf<
      Extract<DisplayValue, { kind: "money" }>["value"]
    >().toEqualTypeOf<number>();
  });
});
