import { cleanup, render, screen, within } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { deFallback } from "../../../locales/de/index.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import BarList from "./BarList.svelte";
import { AREAS, COSTS, type DemoBar } from "./demo-bars.js";

afterEach(() => {
  cleanup();
  setAuroraFallback();
});

const slots = (name: string) => [
  ...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`),
];
const words = (el: Element | undefined) =>
  el?.textContent?.replace(/\s+/g, " ").trim();
const rows = () => slots("bar-list-item");
const length = (row: HTMLElement | undefined) =>
  Number(row?.style.getPropertyValue("--_length"));
const fill = (row: HTMLElement | undefined) =>
  row?.style.getPropertyValue("--_fill");
const base = {
  label: "Result by area",
  items: AREAS.en,
  getKey: (b: DemoBar) => b.id,
  getLabel: (b: DemoBar) => b.name,
  getValue: (b: DemoBar) => b.amount,
};

describe("BarList: words", () => {
  it("is a list named by its label, a row reads name, amount and detail", () => {
    render(BarList, {
      ...base,
      getDetail: (b: DemoBar) => b.detail,
    } as never);
    const list = screen.getByRole("list", { name: "Result by area" });
    expect(within(list).getAllByRole("listitem").map(words)).toEqual([
      "Concerts 3,180, 14 bookings",
      "Room rentals 860, 9 bookings",
      "Courses 0, none",
      "Workshops \u22121,240, 6 bookings",
    ]);
    for (const bar of slots("bar-list-bar"))
      expect(bar.getAttribute("aria-hidden")).toBe("true");
  });

  it("without a label the list, not the root, has the accessible name", () => {
    render(BarList, {
      ...base,
      label: undefined,
      "aria-label": "Areas",
    } as never);
    expect(screen.getByRole("list", { name: "Areas" })).not.toBeNull();
    expect(slots("bar-list")[0]?.hasAttribute("aria-label")).toBe(false);
    expect(slots("bar-list-label")).toHaveLength(0);
  });

  it("aria-labelledby names the list, not the root", () => {
    const heading = document.createElement("h2");
    heading.id = "areas-heading";
    heading.textContent = "Areas this year";
    document.body.append(heading);
    render(BarList, {
      ...base,
      label: undefined,
      "aria-labelledby": heading.id,
    } as never);
    expect(screen.getByRole("list", { name: "Areas this year" })).toBeTruthy();
    expect(slots("bar-list")[0]?.hasAttribute("aria-labelledby")).toBe(false);
    heading.remove();
  });

  it("an amount that prints as zero has no sign, no bar and stands back", () => {
    render(BarList, {
      ...base,
      items: [{ id: "a", name: "A", amount: 0.3 - 0.1 - 0.2 }],
      result: { label: "All", value: 0.3 - 0.1 - 0.2 },
    } as never);
    expect(rows().map(words)).toEqual(["A 0"]);
    expect(length(rows()[0])).toBe(0);
    expect(rows()[0]?.hasAttribute("data-empty")).toBe(true);
    expect(words(slots("bar-list-result-value")[0])).toBe("0");
  });

  it("writes the true minus, also in what format returns", () => {
    render(BarList, {
      ...base,
      format: (n: number) => `${n.toFixed(2)} CHF`,
    } as never);
    expect(words(slots("bar-list-value")[3])).toBe("\u22121240.00 CHF");
  });

  it("takes the number format of the locale", () => {
    setAuroraFallback(deFallback);
    render(BarList, { ...base, items: AREAS.de } as never);
    expect(words(rows()[0])).toBe("Konzerte 3.180");
  });

  it("a missing figure is a dash, read as no value, on an empty track", () => {
    render(BarList, {
      ...base,
      getValue: (b: DemoBar) => (b.id === "rentals" ? Number.NaN : b.amount),
    } as never);
    const row = rows()[1]!;
    expect(words(row)).toBe("Room rentals No value\u2013");
    expect(row.querySelector('[data-slot="bar-list-fill"]')).toBeNull();
    expect(row.querySelector('[data-slot="bar-list-zero"]')).toBeNull();
    expect(row.hasAttribute("data-empty")).toBe(true);
  });

  it("reads the default shape without getKey and getLabel", () => {
    render(BarList, {
      label: "Rooms",
      items: [
        { value: "a", label: "Hall", count: 3 },
        { value: "b", label: "Studio", count: 1 },
      ],
      getValue: (it: { count: number }) => it.count,
    } as never);
    expect(rows().map(words)).toEqual(["Hall 3", "Studio 1"]);
  });

  it("the result stands outside the list, without a bar", () => {
    render(BarList, {
      ...base,
      result: { label: "Difference", value: -1200 },
    } as never);
    const result = slots("bar-list-result")[0]!;
    expect(words(result)).toBe("Difference \u22121,200");
    expect(result.closest("ul")).toBeNull();
    expect(result.querySelector('[data-slot="bar-list-bar"]')).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });
});

describe("BarList: bars", () => {
  it("one measure for all rows, on the amount's side of zero", () => {
    render(BarList, base as never);
    const [concerts, , courses, workshops] = rows();
    expect(length(concerts)).toBeCloseTo(3180 / 4420);
    expect(length(workshops)).toBeCloseTo(1240 / 4420);
    const side = (row: HTMLElement | undefined) =>
      row?.querySelector<HTMLElement>('[data-slot="bar-list-fill"]')?.dataset[
        "side"
      ];
    expect(side(concerts)).toBe("above");
    expect(side(workshops)).toBe("below");
    expect(side(courses)).toBeUndefined();
    expect(slots("bar-list-zero")).toHaveLength(4);
  });

  it("has no zero mark where nothing is below zero", () => {
    render(BarList, { ...base, items: COSTS.en } as never);
    expect(slots("bar-list-zero")).toHaveLength(0);
    cleanup();
    render(BarList, { ...base, items: COSTS.en, min: -100 } as never);
    expect(slots("bar-list-zero")).toHaveLength(COSTS.en.length);
  });

  it("two lists with the same ends share a ruler", () => {
    render(BarList, { ...base, min: -5000, max: 5000 } as never);
    expect(length(rows()[0])).toBeCloseTo(0.318);
  });

  it("every bar is ink; a tone colours one, and its own fill wins", () => {
    render(BarList, base as never);
    expect(new Set(rows().map(fill))).toEqual(new Set(["var(--au-ink-2)"]));
    cleanup();
    render(BarList, {
      ...base,
      getTone: () => "critical",
      getFill: (b: DemoBar) =>
        b.id === "concerts" ? "var(--au-info-mark)" : undefined,
    } as never);
    expect(fill(rows()[0])).toBe("var(--au-info-mark)");
    expect(fill(rows()[1])).toContain("critical");
  });
});

describe("BarList: parts", () => {
  it("hands the amount snippet the formatted value, and not a missing one", () => {
    const amount = createRawSnippet(
      (item: () => DemoBar, state: () => { value: string; index: number }) => ({
        render: () =>
          `<b>${item().id} ${state().index} ${state().value}</b>`,
      }),
    );
    render(BarList, {
      ...base,
      getValue: (b: DemoBar) => (b.id === "courses" ? Number.NaN : b.amount),
      amount,
    } as never);
    expect(slots("bar-list-value").map(words)).toEqual([
      "concerts 0 3,180",
      "rentals 1 860",
      "No value\u2013",
      "workshops 3 \u22121,240",
    ]);
  });

  it("loading: skeleton rows and no list yet", () => {
    render(BarList, { ...base, items: [], loading: true } as never);
    expect(screen.queryByRole("list")).toBeNull();
    expect(slots("bar-list")[0]?.getAttribute("aria-busy")).toBe("true");
    expect(slots("skeleton").length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain("Loading Result by area");
  });
});
