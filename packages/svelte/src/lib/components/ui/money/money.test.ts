import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import Money, { formatMoney, moneyBooked, moneyInk, moneySignMismatch } from "./money.svelte";
import {
  AURORA_CONTEXT_KEY,
  resolveAuroraContext,
} from "../_shared/aurora-context.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

describe("Money", () => {
  it("renders positive integer cents as German EUR string", () => {
    render(Money, { props: { valueInCents: 123456 } });
    const el = screen.getByTestId("money");
    // German locale: thin-space / nbsp between number and currency symbol
    expect(el.textContent?.replace(/\s/g, " ")).toMatch(/1\.234,56\s€/);
  });

  it("renders zero correctly", () => {
    render(Money, { props: { valueInCents: 0 } });
    const el = screen.getByTestId("money");
    expect(el.textContent?.replace(/\s/g, " ")).toMatch(/0,00\s€/);
  });

  it("renders negative values with minus sign", () => {
    render(Money, { props: { valueInCents: -50000 } });
    const el = screen.getByTestId("money");
    const txt = el.textContent ?? "";
    expect(txt).toMatch(/-|−/);
    expect(txt.replace(/\s/g, " ")).toMatch(/500,00\s€/);
  });

  it("applies tabular-nums class for column alignment", () => {
    render(Money, { props: { valueInCents: 100 } });
    const el = screen.getByTestId("money");
    expect(el.className).toContain("tabular-nums");
  });

  it("INVARIANT: no palette ink, ever (emerald measured 3.7:1)", () => {
    for (const valueInCents of [100, -100, 0]) {
      for (const kind of [undefined, "einnahme", "ausgabe", "spende", "saldo", "neutral"] as const) {
        render(Money, { props: { valueInCents, kind } });
        const cls = screen.getByTestId("money").className;
        expect(cls).not.toMatch(/-(emerald|rose|green|red)-\d/);
        cleanup();
      }
    }
  });

  it("without a kind an amount is ink-900, whatever its sign", () => {
    for (const valueInCents of [100, -100, 0]) {
      render(Money, { props: { valueInCents } });
      expect(screen.getByTestId("money").className).toContain("text-ink-900");
      cleanup();
    }
  });

  it("each kind reads its money role", () => {
    const cases = [
      ["einnahme", 100, "text-positive-text"],
      // An Ausgabe takes the stored, positive amount: Mulberry.
      ["ausgabe", 100, "text-money-expense-text"],
      // A negative Ausgabe is a refund: money back, the positive ink.
      ["ausgabe", -100, "text-positive-text"],
      ["spende", 100, "text-(--spende-text)"],
      ["saldo", 100, "text-positive-text"],
      ["saldo", -100, "text-money-expense-text"],
      ["saldo", 0, "text-ink-900"],
      ["neutral", -100, "text-ink-900"],
    ] as const;
    for (const [kind, valueInCents, ink] of cases) {
      render(Money, { props: { valueInCents, kind } });
      expect(screen.getByTestId("money").className, `${kind} ${valueInCents}`).toContain(ink);
      cleanup();
    }
  });

  it("the kind carries the direction: a stored Ausgabe of 60 € prints −60,00 € in Mulberry", () => {
    // expenses.betrag_cents is positive; the natural call is
    // <Money kind="ausgabe" valueInCents={expense.betrag_cents}>.
    render(Money, { props: { valueInCents: 6000, kind: "ausgabe" } });
    const el = screen.getByTestId("money");
    expect(el.textContent).toBe("−60,00\u00a0€");
    expect(el.className).toContain("text-money-expense-text");
    cleanup();
    render(Money, { props: { valueInCents: 6000, kind: "ausgabe", forceSign: "always" } });
    expect(screen.getByTestId("money").textContent).toBe("−60,00\u00a0€");
    cleanup();
    // An Einnahme and a Spende print as stored.
    render(Money, { props: { valueInCents: 6000, kind: "einnahme", forceSign: "always" } });
    expect(screen.getByTestId("money").textContent).toBe("+60,00\u00a0€");
    cleanup();
  });

  it("ink and sign follow one rule, what the amount does to the books: the correction cases", () => {
    expect(moneyBooked(6000, "ausgabe")).toBe(-6000);
    expect(moneyBooked(-6000, "ausgabe")).toBe(6000);
    expect(moneyBooked(6000, "einnahme")).toBe(6000);
    expect(moneyBooked(-6000, "saldo")).toBe(-6000);
    expect(Object.is(moneyBooked(-0, "ausgabe"), 0)).toBe(true);
    // A negative Einnahme and a negative Spende take money out: expense ink, a minus.
    expect(moneyInk(-6000, "einnahme")).toBe("expense");
    expect(moneyInk(-6000, "spende")).toBe("expense");
    // A negative Ausgabe (a refund) brings money back: the positive ink and,
    // under „always", a plus, never „+60,00 €" in Mulberry.
    expect(moneyInk(-6000, "ausgabe")).toBe("positive");
    expect(formatMoney(moneyBooked(-6000, "ausgabe"), "always")).toBe("+60,00\u00a0€");
    // A normal Ausgabe keeps its Mulberry and its minus.
    expect(moneyInk(6000, "ausgabe")).toBe("expense");
    // Each correction warns in dev; a stored amount and a saldo never do.
    expect(moneySignMismatch(-100, "einnahme")).toBe(true);
    expect(moneySignMismatch(-100, "spende")).toBe(true);
    expect(moneySignMismatch(-100, "ausgabe")).toBe(true);
    expect(moneySignMismatch(100, "einnahme")).toBe(false);
    expect(moneySignMismatch(100, "ausgabe")).toBe(false);
    expect(moneySignMismatch(-100, "saldo")).toBe(false);
  });

  it("a zero does nothing to the books: ink for every kind, never a sign", () => {
    for (const kind of ["einnahme", "ausgabe", "spende", "saldo", "neutral"] as const) {
      expect(moneyInk(0, kind), kind).toBe("ink");
      expect(formatMoney(0, "always"), kind).toBe("0,00\u00a0€");
    }
  });

  it("the true minus, never a hyphen; negative zero and a sub-cent value print as 0,00 €", () => {
    expect(formatMoney(-12345)).toBe("−123,45\u00a0€");
    expect(formatMoney(-0)).toBe("0,00\u00a0€");
    expect(formatMoney(-0, "always")).toBe("0,00\u00a0€");
    expect(formatMoney(-0.4)).toBe("0,00\u00a0€");
    expect(formatMoney(0, "always")).toBe("0,00\u00a0€");
    expect(formatMoney(-12345, "always")).toBe("−123,45\u00a0€");
  });

  it("seven digits stay on one line with the €", () => {
    render(Money, { props: { valueInCents: 123456789 } });
    const el = screen.getByTestId("money");
    expect(el.textContent).toBe("1.234.567,89\u00a0€");
    expect(el.className).toContain("whitespace-nowrap");
  });

  it("respects forceSign='always' showing + for positive", () => {
    render(Money, { props: { valueInCents: 100, forceSign: "always" } });
    const el = screen.getByTestId("money");
    expect(el.textContent).toMatch(/\+/);
  });

  it("respects forceSign='never' suppressing sign on negative", () => {
    render(Money, { props: { valueInCents: -100, forceSign: "never" } });
    const el = screen.getByTestId("money");
    expect(el.textContent).not.toMatch(/-|−/);
  });

  it("merges custom class prop", () => {
    render(Money, { props: { valueInCents: 100, class: "custom-money" } });
    const el = screen.getByTestId("money");
    expect(el.className).toContain("custom-money");
  });
});

describe("Money in the app's locale and currency", () => {
  const usd = () =>
    new Map([
      [
        AURORA_CONTEXT_KEY,
        resolveAuroraContext({ locale: "en-US", currency: "USD" }),
      ],
    ]);

  it("prints en-US dollars from its props", () => {
    render(Money, {
      props: { valueInCents: -123456, locale: "en-US", currency: "USD" },
    });
    expect(screen.getByTestId("money").textContent).toBe("−$1,234.56");
  });

  it("reads the locale and currency from AuroraContext", () => {
    render(Money, { props: { valueInCents: -123456 }, context: usd() });
    expect(screen.getByTestId("money").textContent).toBe("−$1,234.56");
  });

  it("lets a prop win over the context, and keeps the kind's sign", () => {
    render(Money, {
      props: { valueInCents: 123456, kind: "ausgabe", currency: "EUR", locale: "de-DE" },
      context: usd(),
    });
    expect(screen.getByTestId("money").textContent).toBe("−1.234,56\u00a0€");
  });

  it("formatMoney stays de-DE euros whatever the context says", () => {
    expect(formatMoney(-123456)).toBe("−1.234,56\u00a0€");
  });
});
