/**
 * A list's money follows AuroraContext: the locale's marks and the app's
 * currency in the result line, the facet's fields and what they read.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import MoneyRangeFacet from "./MoneyRangeFacet.svelte";
import ResultLine from "./ResultLine.svelte";
import { facetMoney } from "./facet-money.js";
import { isFigure } from "./figure.js";
import * as listQuery from "./index.js";
import { formatListAmount, formatMoneyRange } from "./labels.js";
import { LIST_FORMAT_EN } from "./list-format.js";
import * as queryEngine from "../../../engines/query/index.js";
import type { FacetDef, FilterDef } from "../../../engines/query/types.js";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
  setAuroraFallback,
  type AuroraContextInput,
} from "../_shared/aurora-context.js";

afterEach(() => {
  cleanup();
  setAuroraFallback();
});

const facet: FacetDef = { kind: "money-range", key: "amount", label: "Amount" };
const def: FilterDef = {
  noun: { one: "invoice", many: "invoices" },
  facets: [facet],
} as unknown as FilterDef;

const usd: AuroraContextInput = { locale: "en-US", currency: "USD" };
const mark = (c: HTMLElement) =>
  c.querySelector('[data-slot="money-range-currency"]');

describe("ResultLine's sum", () => {
  const sum = (input?: AuroraContextInput) => {
    setAuroraFallback(input);
    render(ResultLine, {
      props: {
        def,
        result: { total: 37, totalAll: 1482, sumCents: 128450 },
        filtered: true,
        form: "B",
      },
    });
    return screen.getByTestId("list-query-sum").textContent;
  };

  it("is written in the app's locale and currency", () => {
    expect(sum(usd)).toContain("$1,284.50");
  });

  it("is a plain number without a currency, never a guessed euro", () => {
    const text = sum({ locale: "en-US" });
    expect(text).toContain("1,284.50");
    expect(text).not.toMatch(/[€$]/);
  });
});

describe("MoneyRangeFacet", () => {
  it("refuses with an example it would read, in a locale with digits of its own", async () => {
    setAuroraFallback({ locale: "ar-EG", currency: "EGP" });
    const { container } = render(MoneyRangeFacet, {
      props: { facet, value: undefined, onChange: () => {}, idPrefix: "m" },
    });
    const max = screen.getByTestId<HTMLInputElement>("m-max");
    await fireEvent.input(max, { target: { value: "x" } });
    await fireEvent.keyDown(max, { key: "Enter" });
    expect(container.textContent).toContain("100");
    expect(container.textContent).not.toMatch(/[\u0660-\u0669]/);
  });

  it("writes, marks and reads the app's own money", async () => {
    setAuroraFallback(usd);
    const onChange = vi.fn();
    const { container } = render(MoneyRangeFacet, {
      props: {
        facet,
        value: { kind: "money-range", min: 125050 },
        onChange,
        idPrefix: "m",
      },
    });
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    expect(min.value).toBe("1,250.50");
    expect(mark(container)?.textContent).toBe("$");
    const max = screen.getByTestId<HTMLInputElement>("m-max");
    await fireEvent.input(max, { target: { value: "$2,000.75" } });
    await fireEvent.keyDown(max, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith({
      kind: "money-range",
      min: 125050,
      max: 200075,
    });
  });

  // What is applied is what the field shows afterwards; `null`: refused, so
  // nothing is applied, the text stays and the field says why.
  it.each([
    ["de-DE", "EUR", "1.234,56", 123456, "1.234,56"],
    ["de-DE", "EUR", "12.345", 1234500, "12.345,00"],
    ["de-DE", "EUR", "1.23", 123, "1,23"],
    ["de-DE", "EUR", "0.123", null, "0.123"],
    ["de-DE", "EUR", "01.234", null, "01.234"],
    ["de-DE", "EUR", "1.2345", null, "1.2345"],
    ["en-US", "USD", "$1,234.56", 123456, "1,234.56"],
    ["en-US", "USD", "12,345", 1234500, "12,345.00"],
    ["en-US", "USD", "1,23", 123, "1.23"],
    ["en-US", "USD", "0,123", null, "0,123"],
    ["en-US", "USD", "01,234", null, "01,234"],
    ["en-US", "USD", "12.345", null, "12.345"],
  ])(
    "applies what it shows (%s %s %s)",
    async (locale, currency, text, minor, shown) => {
      setAuroraFallback({ locale, currency });
      const onChange = vi.fn();
      render(MoneyRangeFacet, {
        props: { facet, value: undefined, onChange, idPrefix: "m" },
      });
      const min = screen.getByTestId<HTMLInputElement>("m-min");
      await fireEvent.input(min, { target: { value: text } });
      await fireEvent.blur(min);
      expect(min.value).toBe(shown);
      if (minor === null) {
        expect(onChange).not.toHaveBeenCalled();
        expect(min.getAttribute("aria-invalid")).toBe("true");
        const error = document.getElementById("m-min-error");
        expect(error?.textContent).toBeTruthy();
        return;
      }
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0]![0]).toMatchObject({ min: minor });
      expect(facetMoney({ locale, currency }).read(min.value)).toBe(minor);
    },
  );

  it("shows no symbol without a currency", () => {
    setAuroraFallback({ locale: "en" });
    const { container } = render(MoneyRangeFacet, {
      props: { facet, value: undefined, onChange: () => {}, idPrefix: "m" },
    });
    expect(mark(container)).toBeNull();
  });
});

describe("facetMoney", () => {
  const de = facetMoney({ locale: "de-DE", currency: "EUR" });
  const us = facetMoney({ locale: "en-US", currency: "USD" });

  it.each([
    ["12,50", 1250],
    ["12.50", 1250],
    ["1.250", 125000],
    ["1.250,5", 125050],
    ["50 €", 5000],
    ["€50", 5000],
    ["12,-", 1200],
    ["1 250,50", 125050],
  ])("reads %s in German", (text, cents) => {
    expect(de.read(text)).toBe(cents);
  });

  it.each([
    ["1,250.50", 125050],
    ["12.5", 1250],
    ["usd 40", 4000],
  ])("reads %s in US English", (text, cents) => {
    expect(us.read(text)).toBe(cents);
  });

  it("refuses what could be two amounts, a sign, and what is none", () => {
    // Three decimals: a thousand and more to a German, one and a quarter here.
    expect(us.read("1.250")).toBeNull();
    expect(de.read("1,250")).toBeNull();
    for (const text of ["-5", "zwölf", "1.2.3", "9".repeat(20)])
      expect(de.read(text)).toBeNull();
    expect(de.read("  ")).toBeUndefined();
  });

  it("follows the currency's minor units and the side of its symbol", () => {
    const yen = facetMoney({ locale: "ja-JP", currency: "JPY" });
    expect(yen.read("5000")).toBe(5000);
    expect(yen.write(5000)).toBe("5,000");
    expect(yen.mark?.first).toBe(true);
    expect(de.mark).toEqual({ text: "€", first: false });
  });

  it.each([
    ["de-DE", "EUR"],
    ["en-US", "USD"],
    ["en", undefined],
    ["de-CH", "CHF"],
    ["fr-FR", "EUR"],
    ["fr-CH", "CHF"],
    ["de-AT", "EUR"],
    ["en-IN", "INR"],
    ["fr-TN", "TND"],
    ["ja-JP", "JPY"],
  ])("writes as the chip does and reads it back (%s)", (locale, currency) => {
    const m = facetMoney({ locale, currency });
    const amounts = [0, 5, 1250, 100000, 10000000, 123456789, 900719925474];
    for (const minor of [...amounts, 1_000_000_000_000])
      expect(m.read(m.write(minor))).toBe(minor);
    for (const minor of amounts)
      expect(
        formatListAmount(minor, { ...LIST_FORMAT_EN, locale, currency }),
      ).toContain(m.write(minor));
  });

  it("refuses groups that are not threes before a decimal mark", () => {
    for (const text of ["1.2,50", "1.25,00", "1,2.50"])
      expect(de.read(text)).toBeNull();
    expect(de.read("1.250,00")).toBe(125000);
    expect(de.read("1250,00")).toBe(125000);
    expect(us.read("1,250.50")).toBe(125050);
    // Lakh groups only where the locale writes them.
    expect(us.read("1,25,000.50")).toBeNull();
    const inr = facetMoney({ locale: "en-IN", currency: "INR" });
    expect(inr.read("1,25,000.50")).toBe(12500050);
    expect(inr.read("1,00,000")).toBe(10000000);
    expect(inr.read("1,23.00")).toBeNull();
  });

  it.each([
    ["ja-JP", "JPY", "\u00a55000", 5000],
    ["en-CA", "USD", "$40", 4000],
    ["en-CA", "USD", "US$40", 4000],
    ["da-DK", "DKK", "40 kr", 4000],
    ["da-DK", "DKK", "40 kr.", 4000],
  ])("reads a common spelling (%s %s %s)", (locale, currency, text, minor) => {
    expect(facetMoney({ locale, currency }).read(text)).toBe(minor);
  });

  it("refuses another currency's symbol", () => {
    expect(us.read("\u20ac40")).toBeNull();
    expect(facetMoney({ locale: "en-CA", currency: "CAD" }).read("US$40")).toBe(
      null,
    );
  });

  // One table for the rule of groups; `null` is refused, never guessed.
  const chf = facetMoney({ locale: "de-CH", currency: "CHF" });
  it.each([
    // text, German euros, US dollars, Swiss francs (German)
    ["1250", 125000, 125000, 125000],
    ["1.250", 125000, null, null],
    ["1,250", null, 125000, 125000],
    ["1.250,00", 125000, 125000, 125000],
    ["1,250.00", 125000, 125000, 125000],
    ["1.250.000", 125000000, null, null],
    ["1,250,000", null, 125000000, 125000000],
    ["1.25.000", null, null, null],
    ["12,50,00", null, null, null],
    ["0.250", null, null, null],
    ["0,250", null, null, null],
    ["0.050", null, null, null],
    ["00.500", null, null, null],
    ["0.250,00", null, null, null],
    ["0,250.00", null, null, null],
    ["0 250", null, null, null],
    ["0,25", 25, 25, 25],
    ["0.25", 25, 25, 25],
    ["1 250", 125000, 125000, 125000],
    ["1\u00a0250,50", 125050, 125050, 125050],
    ["1\u202f250.50", 125050, 125050, 125050],
    ["1'250.50", 125050, 125050, 125050],
    ["1’250’000", 125000000, 125000000, 125000000],
    ["-12,50", null, null, null],
    ["\u221212,50", null, null, null],
    ["(12.50)", null, null, null],
    ["12,50-", null, null, null],
    ["1250 000", null, null, null],
    ["1 25", null, null, null],
    ["1 250'000", null, null, null],
    ["12\t500", null, null, null],
    ["12\n500", null, null, null],
    ["1250²", null, null, null],
    ["5½", null, null, null],
    [",", null, null, null],
    [".", null, null, null],
    ["zwölf", null, null, null],
  ])("reads %j by one rule in every locale", (text, eur, usd, francs) => {
    expect(de.read(text), "de-DE").toBe(eur);
    expect(us.read(text), "en-US").toBe(usd);
    expect(chf.read(text), "de-CH").toBe(francs);
  });

  // The groups again, each with the one reading it has or its refusal.
  it.each([
    // text, German euros, US dollars
    ["1.234,56", 123456, 123456],
    ["1,234.56", 123456, 123456],
    ["12.345", 1234500, null],
    ["12,345", null, 1234500],
    // Two digits after a lone mark are cents, whichever mark it is.
    ["1.23", 123, 123],
    ["1,23", 123, 123],
    ["01.234", null, null],
    ["01,234", null, null],
    ["1.2345", null, null],
    ["1,2345", null, null],
    ["0.123", null, null],
    ["0,123", null, null],
    ["000.123", null, null],
    ["0.123.456", null, null],
    ["0,123,456", null, null],
    ["-1.234,56", null, null],
    ["-1,234.56", null, null],
    ["  1.234,56  ", 123456, 123456],
    // Digits on one side of the mark only, and zeros in front without one.
    ["5,", 500, 500],
    [",5", 50, 50],
    ["0", 0, 0],
    ["00", 0, 0],
    ["007", 700, 700],
    ["5-", null, null],
    ["1e3", null, null],
    ["12,345.678", null, null],
    // Full-width digits and marks, as an East Asian keyboard types them.
    ["\uff11\uff12\uff15\uff10", 125000, 125000],
    ["\uff11\uff12\uff0c\uff15\uff10", 1250, 1250],
    ["", undefined, undefined],
    ["   ", undefined, undefined],
  ])("reads %j in German and English or refuses it", (text, eur, usd) => {
    expect(de.read(text), "de-DE").toBe(eur);
    expect(us.read(text), "en-US").toBe(usd);
  });

  it("takes the currency's sign off, and refuses a sign without an amount", () => {
    for (const text of ["1.234,56 €", "€1.234,56", "EUR 1.234,56"])
      expect(de.read(text), text).toBe(123456);
    for (const text of ["$1,234.56", "1,234.56 $", "USD 1,234.56"])
      expect(us.read(text), text).toBe(123456);
    expect(de.read("0.123 €")).toBeNull();
    expect(us.read("$0,123")).toBeNull();
    expect(de.read("€")).toBeNull();
    expect(us.read("$")).toBeNull();
  });

  it("reads what is pasted from a page of Aurora or a price list", () => {
    expect(de.read(" 1.250,50 € ")).toBe(125050);
    expect(de.read("1.250,50\u2009\u2060€")).toBe(125050);
    expect(de.read("EUR 1.250,50")).toBe(125050);
    expect(de.read("12,–")).toBe(1200);
    expect(us.read("$1,250.50\n")).toBe(125050);
    expect(chf.read("Fr. 12.–")).toBe(1200);
    expect(chf.read("CHF 1’250.50")).toBe(125050);
    const inr = facetMoney({ locale: "en-IN", currency: "INR" });
    expect(inr.read("0,12,345")).toBeNull();
  });

  it("refuses more than the address of a list can carry", () => {
    expect(de.read("10.000.000.000")).toBe(1_000_000_000_000);
    expect(de.read("10.000.000.000,01")).toBeNull();
    expect(us.read("10,000,000,000")).toBe(1_000_000_000_000);
    expect(us.read("10,000,000,000.01")).toBeNull();
    // The limit counts minor units: a yen has none below it.
    const yen = facetMoney({ locale: "ja-JP", currency: "JPY" });
    expect(yen.read("1,000,000,000,000")).toBe(1_000_000_000_000);
    expect(yen.read("1,000,000,000,001")).toBeNull();
  });

  it("reads an Arabic amount with its symbol and direction marks", () => {
    const aed = facetMoney({ locale: "ar-AE", currency: "AED" });
    const written = new Intl.NumberFormat("ar-AE", {
      style: "currency",
      currency: "AED",
      numberingSystem: "latn",
    } as Intl.NumberFormatOptions).format(1250.5);
    expect(written).toContain("\u200f");
    expect(aed.read(written)).toBe(125050);
    expect(aed.read("1,250.50 \u062f.\u0625.\u200f")).toBe(125050);
  });

  it("reads it too where the engine counts the direction mark to the symbol", () => {
    const own = Intl.NumberFormat.prototype.formatToParts;
    const spy = vi
      .spyOn(Intl.NumberFormat.prototype, "formatToParts")
      .mockImplementation(function (this: Intl.NumberFormat, n) {
        return own
          .call(this, n)
          .map((p) =>
            p.type === "currency" ? { ...p, value: `${p.value}\u200f` } : p,
          );
      });
    try {
      // A currency no other test reads: the symbol is kept per locale.
      const qar = facetMoney({ locale: "ar-QA", currency: "QAR" });
      expect(qar.mark?.text).toContain("\u200f");
      expect(qar.read("\u200f1,250.50 \u0631.\u0642.\u200f")).toBe(125050);
    } finally {
      spy.mockRestore();
    }
  });

  it("rounds a fraction of a minor unit and leaves a non-number empty", () => {
    expect(us.write(12.5)).toBe("0.13");
    for (const bound of [NaN, Infinity, -Infinity])
      expect(us.write(bound)).toBe("");
  });
});

describe("isFigure", () => {
  it.each([
    ["de-DE", "EUR"],
    ["en-US", "USD"],
    ["de-CH", "CHF"],
    ["fr-FR", "XPF"],
  ])("holds for a range of large amounts (%s)", (locale, currency) => {
    const f = { ...LIST_FORMAT_EN, locale, currency };
    expect(isFigure(formatMoneyRange(123456789, 234567890, f))).toBe(true);
    expect(isFigure(formatMoneyRange(123456789, undefined, f))).toBe(true);
    expect(isFigure(formatMoneyRange(undefined, 123456789, f))).toBe(true);
  });

  it("holds for a small amount with a currency code", () => {
    for (const text of ["bis 100,00 CHF", "ab 50,00 CHF", "up to CHF 100.00"])
      expect(isFigure(text), text).toBe(true);
  });

  it("does not hold for several picks named by digits", () => {
    for (const text of [
      "2021, 2022, 2023, 2024",
      "2021/22, 2022/23, 2023/24",
      "4711-1, 4711-2",
    ])
      expect(isFigure(text), text).toBe(false);
  });

  it("is no public name, nor is the limit of an amount", () => {
    expect(listQuery).not.toHaveProperty("isFigure");
    expect(listQuery).not.toHaveProperty("CENTS_LIMIT");
    expect(queryEngine).not.toHaveProperty("CENTS_LIMIT");
  });

  it("does not hold for names, with or without a number", () => {
    for (const text of ["Open, checked", "Summer party 2026", "Anna"])
      expect(isFigure(text)).toBe(false);
  });
});

describe("a runtime switch of locale and currency", () => {
  it("writes the committed range anew", async () => {
    const ctx = createAuroraContext(usd);
    const { container } = render(MoneyRangeFacet, {
      props: {
        facet,
        value: { kind: "money-range", min: 125050 },
        onChange: () => {},
        idPrefix: "m",
      },
      context: new Map([[AURORA_CONTEXT_KEY, ctx]]),
    });
    const min = screen.getByTestId<HTMLInputElement>("m-min");
    expect(min.value).toBe("1,250.50");
    ctx.update({ locale: "de-DE", currency: "EUR" });
    await tick();
    expect(min.value).toBe("1.250,50");
    expect(mark(container)?.textContent).toBe("\u20ac");
  });
});
