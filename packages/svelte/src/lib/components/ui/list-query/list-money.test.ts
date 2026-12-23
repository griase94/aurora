/**
 * A list's money follows AuroraContext: the locale's marks and the app's
 * currency in the result line, the facet's fields and what they read.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import MoneyRangeFacet from "./MoneyRangeFacet.svelte";
import ResultLine from "./ResultLine.svelte";
import { facetMoney } from "./facet-money.js";
import type { FacetDef, FilterDef } from "../../../engines/query/types.js";
import {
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

  it("reads back what it writes", () => {
    for (const m of [de, us, facetMoney({ locale: "en" })])
      for (const cents of [0, 5, 1250, 100000, 123456789])
        expect(m.read(m.write(cents))).toBe(cents);
  });
});
