import { cleanup, render, screen, within } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import { deFallback } from "../../../locales/de/index.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { FEES, type DemoPart } from "./demo-meters.js";
import StackedMeter from "./StackedMeter.svelte";

afterEach(() => {
  cleanup();
  setAuroraFallback();
});

const slots = (name: string) => [
  ...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`),
];
const words = (el: Element | undefined) =>
  el?.textContent?.replace(/\s+/g, " ").trim();
const base = {
  label: "Fees",
  items: FEES.en,
  getKey: (p: DemoPart) => p.id,
  getLabel: (p: DemoPart) => p.name,
  getValue: (p: DemoPart) => p.amount,
};
const fill = (el: HTMLElement | undefined) =>
  el?.style.getPropertyValue("--_fill") ?? "";

describe("StackedMeter", () => {
  it("shows the total and a legend with label, value and share", () => {
    render(StackedMeter, base as never);
    expect(words(slots("meter-readout")[0])).toBe("7,520");
    const list = screen.getByRole("list", { name: "Fees" });
    expect(within(list).getAllByRole("listitem").map(words)).toEqual([
      "Paid 5,240 70%",
      "Open 1,860 25%",
      "Overdue 420 5%",
    ]);
    expect(
      slots("stacked-meter-bar")[0]?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("without a legend the bar is an image with the parts as its name", () => {
    setAuroraFallback(deFallback);
    render(StackedMeter, {
      ...base,
      items: FEES.de,
      legend: "none",
    } as never);
    const name = screen.getByRole("img").getAttribute("aria-label");
    expect(name?.replace(/\s+/g, " ")).toBe(
      "Fees: Bezahlt 5.240, 70 %; Offen 1.860, 25 %; Überfällig 420, 5 %",
    );
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("keeps a part of 0 in the legend and out of the bar", () => {
    const items = FEES.en.map((p, i) => (i === 1 ? { ...p, amount: 0 } : p));
    render(StackedMeter, { ...base, items } as never);
    expect(slots("stacked-meter-part")).toHaveLength(2);
    const legend = slots("stacked-meter-item");
    expect(legend).toHaveLength(3);
    expect(legend[1]?.hasAttribute("data-empty")).toBe(true);
  });

  it("a larger whole leaves room, and the readout names both", () => {
    render(StackedMeter, { ...base, max: 10000 } as never);
    expect(words(slots("meter-readout")[0])).toBe("7,520 of 10,000");
    expect(slots("stacked-meter-rest")).toHaveLength(1);
    cleanup();
    render(StackedMeter, { ...base, max: 100 } as never);
    expect(words(slots("meter-readout")[0])).toBe("7,520");
    expect(slots("stacked-meter-rest")).toHaveLength(0);
  });

  it("a part's own fill wins over its tone, ink steps fill the rest", () => {
    render(StackedMeter, {
      ...base,
      getTone: (p: DemoPart) => (p.id === "open" ? undefined : p.tone),
      getFill: (p: DemoPart) =>
        p.id === "paid" ? "var(--au-info-mark)" : undefined,
    } as never);
    const [paid, open, overdue] = slots("stacked-meter-part");
    expect(fill(paid)).toBe("var(--au-info-mark)");
    expect(fill(open)).toContain("--au-ink-2");
    expect(fill(overdue)).toContain("critical");
  });

  it("a part that cannot be drawn counts as 0 everywhere", () => {
    const amounts = [300, -50, Number.NaN];
    render(StackedMeter, {
      ...base,
      items: FEES.en.map((p, i) => ({ ...p, amount: amounts[i]! })),
    } as never);
    expect(words(slots("meter-readout")[0])).toBe("300");
    expect(slots("stacked-meter-item").map(words)).toEqual([
      "Paid 300 100%",
      "Open 0 0%",
      "Overdue 0 0%",
    ]);
  });

  it("reads the default shape without getKey and getLabel", () => {
    const items = [
      { value: "a", label: "Hall", count: 3 },
      { value: "b", label: "Studio", count: 1 },
    ];
    render(StackedMeter, {
      label: "Rooms",
      items,
      getValue: (it: (typeof items)[number]) => it.count,
    } as never);
    expect(slots("stacked-meter-item").map(words)).toEqual([
      "Hall 3 75%",
      "Studio 1 25%",
    ]);
  });

  it("nothing at all is an empty track", () => {
    render(StackedMeter, {
      ...base,
      items: FEES.en.map((p) => ({ ...p, amount: 0 })),
    } as never);
    expect(slots("stacked-meter-part")).toHaveLength(0);
    expect(slots("stacked-meter-rest")).toHaveLength(1);
    expect(words(slots("stacked-meter-item")[0])).toBe("Paid 0 0%");
  });
});
