/**
 * StatCard / StatCardStrip — the one static stat primitive.
 *
 * Guards the anatomy that three drifted local tiles used to break: the accent
 * column is always occupied, the hue never lands on the number, the value is
 * the number alone, empty counts keep their dignity, and the rail is the SAME
 * strip on a different axis (AC19) rather than a second component.
 */
import { render, cleanup, screen } from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import StatCard from "./StatCard.svelte";
import StripHarness from "./StatCardStrip.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// The sample values are German (`1.250,00 €`): the card reads its decimal
// separator from the context's locale.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());
afterEach(() => cleanup());

/** The value element: its text spans the euros and the demoted cents. */
const byValue = (text: string) =>
  screen.getByText(
    (_c, el) =>
      el?.classList.contains("text-figure-fit") === true &&
      el.textContent === text,
  );

const base = {
  label: "Summe Spenden",
  value: "1.250,00 €",
  format: "money" as const,
};

describe("StatCard — anatomy", () => {
  it("renders label, value and the accent dot in that order", () => {
    const { container } = render(StatCard, {
      props: { ...base, accentClass: "bg-type-spende" },
    });
    const card = container.querySelector<HTMLElement>(
      '[data-slot="stat-card"]',
    )!;
    expect(card).toBeTruthy();
    expect(card.dataset["format"]).toBe("money");
    expect(screen.getByText("Summe Spenden")).toBeTruthy();
    expect(byValue("1.250,00 €")).toBeTruthy();
  });

  it("paints no dot when nothing is encoded, and holds no spacer for one", () => {
    const { container } = render(StatCard, { props: base });
    expect(container.querySelector("[data-stat-accent]")).toBeNull();
    expect(container.querySelector("[data-stat-spacer]")).toBeNull();
  });

  it("stands the dot inside the card's inset, inline before the label", () => {
    // Hung in the padding it sat 2 to 13px from the card edge.
    const { container } = render(StatCard, {
      props: { ...base, accentClass: "bg-type-spende" },
    });
    const dot = container.querySelector<HTMLElement>("[data-stat-accent]")!;
    expect(dot.className).not.toContain("absolute");
    expect(dot.nextElementSibling?.textContent?.trim()).toBe("Summe Spenden");
  });

  it("labels in sentence case on the figure-label role, never the shouting caps eyebrow", () => {
    render(StatCard, { props: base });
    const label = screen.getByText("Summe Spenden");
    expect(label.className).toContain("text-figure-label");
    expect(label.className).not.toContain("uppercase");
    // No language of its own: hyphenation follows the language the app
    // declares (`<html lang>`), so English text is never read as German.
    expect(label.getAttribute("lang")).toBeNull();
  });

  it("a money value never breaks, at the decimal comma or anywhere; its floor gives way, never below the body size", () => {
    render(StatCard, { props: { ...base, value: "123.456,78 €" } });
    const value = byValue("123.456,78 €");
    expect(value.querySelectorAll("wbr")).toHaveLength(0);
    expect(value.className).not.toContain("whitespace-normal");
    // text-figure-fit sets nowrap; the floor is capped by what fits the card.
    expect(value.className).toContain("text-figure-fit");
    expect(value.className).toMatch(/--figure-fit-min:max\(var\(--text-body\),min\(/);
  });

  it("loading shows the Skeleton stat shape and marks the card busy", () => {
    const { container } = render(StatCard, { props: { ...base, loading: true } });
    const card = container.querySelector<HTMLElement>('[data-slot="stat-card"]')!;
    expect(card.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText(/1\.250/)).toBeNull();
  });

  it("puts the identity hue on the dot, never on the number", () => {
    const { container } = render(StatCard, {
      props: { ...base, accentClass: "bg-type-spende" },
    });
    const dot = container.querySelector<HTMLElement>("[data-stat-accent]")!;
    expect(dot.className).toContain("bg-type-spende");
    // The hue is a class, not an inline colour, so it carries its dark variant.
    expect(dot.getAttribute("style")).toBeNull();
    const value = byValue("1.250,00 €");
    expect(value.className).toContain("text-ink-900");
    // The value's only inline style is its length for text-figure-fit; never a colour.
    expect(value.getAttribute("style") ?? "").not.toMatch(/color/);
  });

  it("keeps the value tabular so a strip column aligns", () => {
    render(StatCard, { props: base });
    expect(byValue("1.250,00 €").className).toContain("tabular-nums");
  });

  it("empty dignity: dims the value and marks the card", () => {
    const { container } = render(StatCard, {
      props: {
        label: "Anzahl",
        value: "0",
        format: "count" as const,
        sub: "Noch keine Spenden in 2026",
        empty: true,
      },
    });
    const card = container.querySelector<HTMLElement>(
      '[data-slot="stat-card"]',
    )!;
    expect(card.dataset["empty"]).toBe("");
    const value = screen.getByText("0");
    expect(value.className).toContain("text-ink-500");
    expect(value.className).not.toContain("text-ink-900");
    expect(screen.getByText("Noch keine Spenden in 2026")).toBeTruthy();
  });

  it("renders as a link only when href is given", () => {
    const { container, unmount } = render(StatCard, { props: base });
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector('div[data-slot="stat-card"]')).toBeTruthy();
    unmount();

    const { container: linked } = render(StatCard, {
      props: { ...base, href: "/app/einnahmen?sphaere=ideeller" },
    });
    const a = linked.querySelector<HTMLAnchorElement>(
      'a[data-slot="stat-card"]',
    )!;
    expect(a.getAttribute("href")).toBe("/app/einnahmen?sphaere=ideeller");
    expect(a.className).toContain("focus-visible:focus-ring");
  });

  it("uses the card surface by default and no surface in the bare variant", () => {
    const { container, unmount } = render(StatCard, { props: base });
    expect(
      container.querySelector('[data-slot="stat-card"]')!.className,
    ).toContain("bg-card");
    unmount();
    const { container: bare } = render(StatCard, {
      props: { ...base, variant: "bare" as const },
    });
    const card = bare.querySelector('[data-slot="stat-card"]')!;
    expect(card.className).not.toContain("bg-card");
    expect(card.className).not.toContain("border-border");
  });
});

describe("StatCard — locale", () => {
  it("demotes the cents at the context locale's decimal separator, never at a thousands comma", () => {
    setAuroraFallback({ locale: "en-US" });
    try {
      const { container } = render(StatCard, {
        props: { label: "Revenue", value: "$1,234.56", format: "money" },
      });
      const cents = container.querySelector(".text-figure-cents");
      expect(cents?.textContent).toBe(".56");
    } finally {
      setAuroraFallback(deFallback);
    }
  });

  // A German-formatted value in an English page (formatMoney without
  // arguments formats de-DE), an English one in a German page, and an
  // Egyptian one in Arabic-Indic digits in its own locale: the
  // split follows the value's own separators, so the large figure is never
  // the „1" of „1.173,00 €".
  it.each([
    ["en", "1.173,00 €", "1.173", ",00 €"],
    ["en", "$1,173.00", "$1,173", ".00"],
    ["de-DE", "1.173,00 €", "1.173", ",00 €"],
    ["de-DE", "$1,173.00", "$1,173", ".00"],
    ["ar-EG", "١٬١٧٣٫٠٠ ج.م.", "١٬١٧٣", "٫٠٠ ج.م."],
  ])("in %s, %s keeps %s large and demotes %s", (locale, value, main, rest) => {
    setAuroraFallback({ locale });
    try {
      const { container } = render(StatCard, {
        props: { label: "Umsatz", value, format: "money" },
      });
      expect(container.querySelector(".text-figure-cents")?.textContent).toBe(rest);
      expect(byValue(value).textContent?.startsWith(main)).toBe(true);
    } finally {
      setAuroraFallback(deFallback);
    }
  });

  it("prints a ratio's whole from the status family, by structure, in any language", () => {
    const { container, unmount } = render(StatCard, {
      props: { label: "Bezahlt", value: "17", total: "20", format: "ratio" },
    });
    const of = container.querySelector(".text-figure-ratio-of");
    expect(of?.textContent?.trim()).toBe("von 20");
    unmount();
    setAuroraFallback({ locale: "en" });
    try {
      const en = render(StatCard, {
        props: { label: "Paid", value: "17", total: "20", format: "ratio" },
      });
      expect(
        en.container.querySelector(".text-figure-ratio-of")?.textContent?.trim(),
      ).toBe("of 20");
    } finally {
      setAuroraFallback(deFallback);
    }
  });

  it("a ratio without a total prints its value whole, parsing no words", () => {
    const { container } = render(StatCard, {
      props: { label: "Paid", value: "17 of 20", format: "ratio" },
    });
    expect(container.querySelector(".text-figure-ratio-of")).toBeNull();
  });
});

describe("StatCardStrip — axis", () => {
  it("is a 2-col grid under 34rem of its width and an equal-width row from there", () => {
    const { container } = render(StripHarness, { props: {} });
    const strip = container.querySelector<HTMLElement>(
      '[data-slot="stat-card-strip"]',
    )!;
    expect(strip.dataset["orientation"]).toBe("horizontal");
    const words = strip.className.split(/\s+/);
    expect(words).toContain("@max-[34rem]/kpis:grid-cols-2");
    expect(words).toContain("flex");
    // The strip cannot ask about itself: the box around it is the container.
    expect(strip.parentElement!.className).toContain("kpi-cq");
  });

  it("the rail is the SAME strip on a different axis — no second component, no second DOM copy", () => {
    const { container } = render(StripHarness, {
      props: { orientation: "rail" as const },
    });
    const strip = container.querySelector<HTMLElement>(
      '[data-slot="stat-card-strip"]',
    )!;
    // Below the rail breakpoint it is byte-identical to the horizontal strip …
    expect(strip.className).toContain("@max-[34rem]/kpis:grid-cols-2");
    // … and only the container flips axis at 2240px. The docked column is
    // narrower than 34rem and no phone: it answers to no phone query.
    expect(strip.className).toContain("rail:flex-col");
    expect(strip.parentElement!.className).toContain("rail:[container-name:none]");
    // Exactly one copy of each card exists (a duplicated strip would break
    // every selector that expects a single match).
    expect(container.querySelectorAll('[data-slot="stat-card"]').length).toBe(
      2,
    );
  });

  it("an odd tile count fills its last row instead of leaving a dead cell", () => {
    // The rule is the GEOMETRY, not a count the caller passes: a last child
    // that also sits at an odd position is alone in its row, so it takes the
    // row. Three tiles on Spenden and the Portfolio, five on the Projekt-
    // Cockpit each ended in one tile beside half an empty row.
    const { container } = render(StripHarness, { props: {} });
    const strip = container.querySelector<HTMLElement>(
      '[data-slot="stat-card-strip"]',
    )!;
    expect(strip.className).toContain(
      "@max-[34rem]/kpis:[&>*:nth-child(odd):last-child]:col-span-2",
    );
    // … and only under 34rem, where the strip is a grid. From there it is a
    // flex row, where a column span means nothing at all.
    expect(strip.className).not.toMatch(
      /(^|\s)\[&>\*:nth-child\(odd\):last-child\]/,
    );
  });

  it("a card in the phone grid shares its rows through subgrid, so a row shares one baseline", () => {
    // „Saldo" (one line) beside „Offene Forderungen" (two) put their values on
    // different baselines in the same row. The cards of one grid row now share
    // label, value, sub and meta rows (subgrid), so a wrapping label moves its
    // neighbour's value with it, and no card reserves an empty second line.
    const { container } = render(StatCard, { props: base });
    const card = container.querySelector<HTMLElement>('[data-slot="stat-card"]')!;
    expect(card.className).toContain("in-data-[density=card]:@max-[34rem]/kpis:grid-rows-subgrid");
    expect(card.className).toContain("in-data-[density=card]:@max-[34rem]/kpis:row-span-4");
    expect(card.innerHTML).not.toContain("min-h-8.5");
    // A size container on the card itself would bring layout containment,
    // and a contained grid ignores subgrid: the baseline would split again
    // (a mobile sweep caught it). The container sits on the value.
    expect(card.className.split(/\s+/)).not.toContain("@container");
  });

  it("names the group only when a label is given", () => {
    const { container, unmount } = render(StripHarness, { props: {} });
    expect(
      container
        .querySelector('[data-slot="stat-card-strip"]')!
        .getAttribute("role"),
    ).toBeNull();
    unmount();
    const { container: named } = render(StripHarness, {
      props: { label: "Spenden-Kennzahlen" },
    });
    const strip = named.querySelector('[data-slot="stat-card-strip"]')!;
    expect(strip.getAttribute("role")).toBe("group");
    expect(strip.getAttribute("aria-label")).toBe("Spenden-Kennzahlen");
  });
});
