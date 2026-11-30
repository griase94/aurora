// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  CHANNEL_GAP,
  formatMoney,
  HAIRLINE,
  joinMoneyParts,
  minorDigits,
  moneyParts,
  MINUS_SIGN,
  NBSP,
  NNBSP,
  toTextChannel,
} from "./format";

const AMOUNTS = [0, 1, -1, 99, 100, 97240, -97240, 12345678];

/**
 * What `<Money>` printed before the engine existed (money.svelte on main):
 * Intl de-DE euros with the hyphen read as U+2212. The oracle formatMoney is
 * held to, so folding it onto moneyParts changed no byte.
 */
function intlDeEuro(cents: number, sign: "auto" | "always" | "never"): string {
  const rounded = Math.round(cents);
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    signDisplay: sign === "always" ? "exceptZero" : sign,
  })
    .format(rounded === 0 ? 0 : rounded / 100)
    .replace(/[-‐]/g, "−");
}

describe("formatMoney", () => {
  it.each(["auto", "always", "never"] as const)(
    "prints Intl's de-DE euros with the true minus, sign=%s",
    (sign) => {
      for (const cents of [...AMOUNTS, -1, -0, 0.4, -0.4, -12345.5, 12345.6]) {
        expect(formatMoney(cents, sign)).toBe(intlDeEuro(cents, sign));
        expect(formatMoney(cents, { sign })).toBe(intlDeEuro(cents, sign));
        expect(
          joinMoneyParts(
            moneyParts(Math.round(cents), { sign, channel: "text" }),
          ),
        ).toBe(formatMoney(cents, sign));
      }
    },
  );

  it("prints en-US dollars with the minus before the currency", () => {
    expect(formatMoney(-123456, { locale: "en-US", currency: "USD" })).toBe(
      "−$1,234.56",
    );
    expect(formatMoney(123456, { locale: "en-US", currency: "USD" })).toBe(
      "$1,234.56",
    );
  });

  it("takes the minor units from the currency", () => {
    expect(formatMoney(1500, { locale: "ja-JP", currency: "JPY" })).toBe(
      "￥1,500",
    );
    expect(formatMoney(-1234, { locale: "de-DE", currency: "KWD" })).toBe(
      "−1,234\u00A0KWD",
    );
  });

  it("is the text channel unless asked, and the ui channel sets the hairline", () => {
    expect(formatMoney(1250)).toBe("12,50\u00A0€");
    expect(formatMoney(1250, { channel: undefined })).toBe("12,50\u00A0€");
    expect(formatMoney(1250, { channel: "ui" })).toBe(`12,50${HAIRLINE}€`);
  });

  it("prints whatever rounds to zero as an unsigned zero", () => {
    for (const sign of ["auto", "always", "never", "plus"] as const) {
      expect(formatMoney(-0.4, sign)).toBe("0,00\u00A0€");
      expect(formatMoney(-49, { sign, whole: true })).toBe("0\u00A0€");
    }
  });
});

describe("moneyParts", () => {
  it("splits a German amount into grouped whole, decimal comma, fraction, hairline gap and euro", () => {
    expect(moneyParts(-12345678)).toEqual({
      sign: MINUS_SIGN,
      whole: "123.456",
      decimal: ",",
      fraction: "78",
      gap: "\u2009\u2060",
      currency: "€",
      currencyFirst: false,
      signAfterCurrency: false,
      prefix: "",
      afterSign: "",
      suffix: "",
    });
  });

  it("plus and always sign non-zero values only: zero has no direction", () => {
    expect(moneyParts(97240, { sign: "plus" }).sign).toBe("+");
    expect(moneyParts(-97240, { sign: "plus" }).sign).toBe(MINUS_SIGN);
    expect(moneyParts(0, { sign: "plus" }).sign).toBe("");
    expect(moneyParts(0, { sign: "always" }).sign).toBe("");
    expect(moneyParts(97240, { sign: "always" }).sign).toBe("+");
    expect(moneyParts(-97240, { sign: "never" }).sign).toBe("");
  });

  it("never emits an ASCII hyphen-minus, and negative zero carries no sign", () => {
    for (const cents of AMOUNTS)
      expect(joinMoneyParts(moneyParts(-cents))).not.toContain("-");
    expect(moneyParts(-0).sign).toBe("");
  });

  it("an amount that rounds to zero prints as zero, unsigned in every mode (zero has no direction)", () => {
    for (const minor of [-1, -49, 1, 49]) {
      expect(
        joinMoneyParts(moneyParts(minor, { whole: true })),
        `${minor}`,
      ).toBe(`0${HAIRLINE}€`);
      expect(
        joinMoneyParts(moneyParts(minor, { whole: true, sign: "plus" })),
      ).toBe(`0${HAIRLINE}€`);
      expect(
        joinMoneyParts(moneyParts(minor, { whole: true, sign: "always" })),
      ).toBe(`0${HAIRLINE}€`);
    }
    // half a unit rounds away from zero, as Intl does, and keeps its sign
    expect(joinMoneyParts(moneyParts(-50, { whole: true }))).toBe(
      `${MINUS_SIGN}1${HAIRLINE}€`,
    );
    // the same rule without whole: a stray sub-cent never reads "−0,00 €"
    expect(moneyParts(-0.3).sign).toBe("");
  });

  it("whole rounds to major units and drops decimal and fraction", () => {
    const p = moneyParts(129950, { whole: true });
    expect([p.whole, p.decimal, p.fraction]).toEqual(["1.300", "", ""]);
    expect(joinMoneyParts(p)).toBe(`1.300${HAIRLINE}€`);
  });
});

describe("the gap: hairline by default, U+00A0 when a channel asks for it", () => {
  it("defaults to the hairline, U+2009 THIN SPACE + U+2060 WORD JOINER", () => {
    expect(HAIRLINE).toBe("\u2009\u2060");
    expect(moneyParts(1250).gap).toBe("\u2009\u2060");
    expect(joinMoneyParts(moneyParts(1250))).toBe("12,50\u2009\u2060€");
    expect(CHANNEL_GAP).toEqual({ ui: HAIRLINE, text: NBSP });
  });

  it("the word joiner sits right before the currency, so no line can start with €", () => {
    const s = joinMoneyParts(moneyParts(129950));
    expect(s.at(-2)).toBe("\u2060");
    // no break opportunity is left: no plain space, no U+2009 without its joiner
    expect(s).not.toMatch(/[\u0020\u00A0]|\u2009(?!\u2060)/);
  });

  it("channel text prints U+00A0, Intl's own gap, and an explicit gap wins over the channel", () => {
    expect(joinMoneyParts(moneyParts(1250, { channel: "text" }))).toBe(
      "12,50\u00A0€",
    );
    expect(joinMoneyParts(moneyParts(1250, { channel: "ui" }))).toBe(
      `12,50${HAIRLINE}€`,
    );
    expect(joinMoneyParts(moneyParts(1250, { gap: NBSP }))).toBe(
      "12,50\u00A0€",
    );
    expect(
      joinMoneyParts(moneyParts(1250, { gap: NNBSP, channel: "text" })),
    ).toBe("12,50\u202F€");
    expect(joinMoneyParts(moneyParts(12345, { gap: NNBSP }))).toBe(
      "123,45\u202F€",
    );
    // an explicit undefined (a component passing its unset prop) still means the default
    expect(moneyParts(1250, { gap: undefined }).gap).toBe(HAIRLINE);
  });

  it("the gap sits between currency and number when the currency comes first", () => {
    expect(
      joinMoneyParts(moneyParts(97240, { locale: "de-CH", currency: "CHF" })),
    ).toBe(`CHF${HAIRLINE}972.40`);
    expect(joinMoneyParts(moneyParts(-97240, { locale: "nl-NL" }))).toBe(
      `€${HAIRLINE}${MINUS_SIGN}972,40`,
    );
  });

  it("fr-FR's narrow group separator is not a gap and stays", () => {
    const p = moneyParts(12345678, { locale: "fr-FR" });
    expect(p.whole).toBe("123\u202F456");
    expect(p.gap).toBe(HAIRLINE);
  });

  it("toTextChannel moves a ui string to the text channel", () => {
    const ui = `Beitrag ${joinMoneyParts(moneyParts(6000))}, Spende ${joinMoneyParts(moneyParts(-88900))}`;
    expect(toTextChannel(ui)).toBe(
      `Beitrag ${joinMoneyParts(moneyParts(6000, { channel: "text" }))}, Spende ${joinMoneyParts(moneyParts(-88900, { channel: "text" }))}`,
    );
    expect(toTextChannel(ui)).not.toMatch(/[\u2009\u2060]/);
  });

  it("en-US puts the currency first, with no gap to replace", () => {
    const p = moneyParts(-97240, {
      locale: "en-US",
      currency: "USD",
      gap: "\u202F",
    });
    expect(p).toMatchObject({
      sign: MINUS_SIGN,
      currency: "$",
      currencyFirst: true,
      signAfterCurrency: false,
      gap: "",
      decimal: ".",
    });
    expect(joinMoneyParts(p)).toBe(`${MINUS_SIGN}$972.40`);
  });

  it("keeps the bidi marks of RTL locales, so the join equals Intl there too", () => {
    const ar = moneyParts(-97240, { locale: "ar-EG", currency: "EGP" });
    expect(ar).toMatchObject({
      prefix: "\u061C",
      sign: MINUS_SIGN,
      afterSign: "\u200F",
      gap: HAIRLINE,
      suffix: "\u200F",
      currencyFirst: false,
    });
    // the gap choice replaces the space and keeps the mark attached to it
    expect(moneyParts(-97240, { locale: "he-IL", currency: "ILS" }).gap).toBe(
      `${HAIRLINE}\u200F`,
    );
    const he = moneyParts(-97240, {
      locale: "he-IL",
      currency: "ILS",
      gap: NNBSP,
    });
    expect(he.gap).toBe("\u202F\u200F");
    expect(he.prefix).toBe("\u200F\u200E");
  });

  it("reads the minor-unit exponent from the currency", () => {
    expect(minorDigits("EUR")).toBe(2);
    expect(minorDigits("JPY")).toBe(0);
    expect(
      joinMoneyParts(moneyParts(1500, { currency: "JPY", locale: "ja-JP" })),
    ).toBe("￥1,500");
  });
});

// joinMoneyParts follows the locale's order, not a sign-first assumption.
// The reference is Intl's own format() with the ASCII hyphen-minus read as
// U+2212: as is on the `text` channel, and with ONLY the currency gap (a
// literal next to the currency) read as the hairline on the default `ui`
// channel, so fr-FR's U+202F group separator stays. The table covers a sign
// before the currency (en-US, de-AT, ja-JP), after it (de-CH "CHF-972.40",
// nl-NL "€ -972,40") and before the number with the currency last (de-DE,
// fr-FR); en-US and ja-JP have no gap at all.
describe("joinMoneyParts matches Intl.format in every locale's order", () => {
  const LOCALES = [
    ["de-DE", "EUR"],
    ["de-AT", "EUR"],
    ["de-CH", "CHF"],
    ["nl-NL", "EUR"],
    ["fr-FR", "EUR"],
    ["en-US", "USD"],
    ["ja-JP", "JPY"],
    // right-to-left: bidi marks around the figure and after the sign
    ["ar-EG", "EGP"],
    ["he-IL", "ILS"],
    ["fa-IR", "IRR"],
  ] as const;
  const SIGNS = {
    auto: "auto",
    always: "exceptZero",
    never: "never",
    plus: "exceptZero",
  } as const;
  const MINOR = [
    0, 1, -1, 49, -49, 50, -50, 97240, -97240, 12345678, -12345678,
  ];

  // Intl's string with its currency gap swapped: only a literal next to the
  // currency part, and only its space (a bidi mark beside it stays).
  const reference = (f: Intl.NumberFormat, major: number, gap: string) =>
    f
      .formatToParts(major)
      .map((p, i, a) =>
        p.type === "literal" &&
        (a[i - 1]?.type === "currency" || a[i + 1]?.type === "currency")
          ? p.value.replace(/[\u0020\u00A0\u202F]/, gap)
          : p.value,
      )
      .join("")
      .replace(/-/g, MINUS_SIGN);

  it.each(LOCALES)("%s / %s, both channels", (locale, currency) => {
    const d = minorDigits(currency, locale);
    for (const whole of [false, true])
      for (const [sign, signDisplay] of Object.entries(SIGNS))
        for (const minor of MINOR) {
          // The one place moneyParts departs from Intl on purpose: a value
          // whose printed digits are all zero is formatted as 0 (Intl prints
          // -0.4 whole as "-0 €"). So the reference formats 0 there.
          const zeroShown = Math.abs(minor) < (whole ? 10 ** d : 1) / 2;
          const f = new Intl.NumberFormat(locale, {
            style: "currency",
            currency,
            signDisplay,
            ...(whole
              ? { minimumFractionDigits: 0, maximumFractionDigits: 0 }
              : {}),
          });
          const major = zeroShown ? 0 : minor / 10 ** d;
          const o = {
            locale,
            currency,
            whole,
            sign: sign as keyof typeof SIGNS,
          };
          const what = `${locale} ${sign} ${whole ? "whole" : ""} ${minor}`;
          expect(
            joinMoneyParts(moneyParts(minor, { ...o, channel: "text" })),
            `text ${what}`,
          ).toBe(f.format(major).replace(/-/g, MINUS_SIGN));
          expect(joinMoneyParts(moneyParts(minor, o)), `ui ${what}`).toBe(
            reference(f, major, HAIRLINE),
          );
        }
  });

  it("en-US and ja-JP have no gap, so the hairline default changes nothing there", () => {
    for (const [locale, currency] of [
      ["en-US", "USD"],
      ["ja-JP", "JPY"],
    ] as const)
      for (const minor of [0, 97240, -97240])
        expect(joinMoneyParts(moneyParts(minor, { locale, currency }))).toBe(
          joinMoneyParts(
            moneyParts(minor, { locale, currency, channel: "text" }),
          ),
        );
  });

  it("records the sign's side: after the currency in de-CH and nl-NL, before it elsewhere", () => {
    const at = (locale: string, currency = "EUR") =>
      moneyParts(-97240, { locale, currency }).signAfterCurrency;
    expect(at("de-CH", "CHF")).toBe(true);
    expect(at("nl-NL")).toBe(true);
    expect(at("de-AT")).toBe(false);
    expect(at("en-US", "USD")).toBe(false);
    expect(at("de-DE")).toBe(false);
    expect(
      joinMoneyParts(moneyParts(-97240, { locale: "de-CH", currency: "CHF" })),
    ).toBe(`CHF${MINUS_SIGN}972.40`);
    expect(joinMoneyParts(moneyParts(-97240, { locale: "nl-NL" }))).toBe(
      `€${HAIRLINE}${MINUS_SIGN}972,40`,
    );
  });
});

describe("moneyParts input guard", () => {
  afterEach(() => vi.restoreAllMocks());

  it("warns once in development when minor is not an integer, and still prints", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(joinMoneyParts(moneyParts(123.7))).toBe(`1,24${HAIRLINE}€`);
    moneyParts(123.7);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain("123.7");
    moneyParts(12370);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  // A calculation bug upstream (0/0, a missing field read as
  // undefined * 100) must stay visible as "NaN €", never collapse to a bare "€".
  it("prints NaN and Infinity as Intl does, so a broken sum never shows a bare €", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const sign of ["auto", "always", "never"] as const)
      for (const value of [NaN, Infinity, -Infinity])
        expect(formatMoney(value, sign), `${sign} ${value}`).toBe(
          intlDeEuro(value, sign),
        );
    expect(formatMoney(NaN)).toBe("NaN\u00A0€");
    expect(formatMoney(-Infinity)).toBe(`${MINUS_SIGN}∞\u00A0€`);
    expect(formatMoney(NaN, { whole: true })).toBe("NaN\u00A0€");
    expect(joinMoneyParts(moneyParts(Infinity))).toBe(`∞${HAIRLINE}€`);
    expect(moneyParts(NaN).whole).toBe("NaN");
  });

  it("names a non-finite amount as a calculation bug in development, once per value", async () => {
    // The warn-once memo is module state; a fresh module keeps this test
    // independent of the order the others ran in.
    vi.resetModules();
    const fresh = await import("./format");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fresh.moneyParts(-Infinity);
    fresh.moneyParts(-Infinity);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain("-Infinity");
    expect(warn.mock.calls[0]![0]).toContain("not a finite number");
    // It names what the screen shows, not the JS spelling.
    expect(warn.mock.calls[0]![0]).toContain(`("${MINUS_SIGN}∞ €")`);
    fresh.moneyParts(Infinity);
    fresh.moneyParts(NaN);
    expect(warn.mock.calls[1]![0]).toContain('("∞ €")');
    expect(warn.mock.calls[2]![0]).toContain('("NaN €")');
    expect(warn.mock.calls.join(" ")).not.toContain("Infinity €");
  });
});
