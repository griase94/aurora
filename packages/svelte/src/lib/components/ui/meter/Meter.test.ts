import { cleanup, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import { deFallback } from "../../../locales/de/index.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import Meter from "./Meter.svelte";

afterEach(() => {
  cleanup();
  setAuroraFallback();
});

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const text = (name: string) =>
  slot(name)?.textContent?.replace(/\s+/g, " ").trim();
const spoken = () => screen.getByRole("meter").getAttribute("aria-valuetext");
const base = { label: "Receipts checked", value: 18, max: 24 };

describe("Meter: words", () => {
  it.each([
    ["of", "18 of 24"],
    ["percent", "75%"],
    ["remaining", "6 left"],
  ] as const)("readout %s", (readout, words) => {
    render(Meter, { ...base, readout });
    expect(text("meter-readout")).toBe(words);
    expect(spoken()).toBe(words);
  });

  it("speaks German from the pack", () => {
    setAuroraFallback(deFallback);
    const { rerender } = render(Meter, {
      ...base,
      value: 41200,
      max: 50000,
      meaning: "limit",
    });
    expect(text("meter-readout")).toBe("41.200 von 50.000");
    expect(spoken()).toBe("41.200 von 50.000, nahe an der Grenze");
    return rerender({ readout: "remaining" }).then(() =>
      expect(text("meter-readout")).toBe("noch 8.800"),
    );
  });

  it("nearly full is 99%, a little is under 1%", () => {
    render(Meter, { ...base, value: 996, max: 1000, readout: "percent" });
    expect(text("meter-readout")).toBe("99%");
    cleanup();
    render(Meter, { ...base, value: 1, max: 1000, readout: "percent" });
    expect(text("meter-readout")).toBe("<1%");
    expect(spoken()).toBe("less than 1%");
  });

  it("hands a function the numbers and the state", () => {
    render(Meter, {
      ...base,
      readout: (s) => `${s.format(s.max - s.value)} free, ${s.state}`,
    });
    expect(text("meter-readout")).toBe("6 free, partial");
  });

  it("stays true without a whole", () => {
    render(Meter, { ...base, value: 5, max: 0, readout: "percent" });
    expect(text("meter-readout")).toBe("5 of 0");
    expect(slot("meter-track")?.dataset["fill"]).toBe("none");
    cleanup();
    render(Meter, { ...base, value: 5, max: Number.NaN });
    expect(text("meter-readout")).toBe("5");
  });

  it("a sum of fractions reaches its whole, with nothing over", () => {
    const sum = { ...base, value: 0.1 + 0.2, max: 0.3 };
    render(Meter, { ...sum, meaning: "limit" });
    expect(spoken()).toBe("0.3 of 0.3, limit reached");
    expect(text("meter-captions")).toBe("Limit reached");
    cleanup();
    render(Meter, { ...sum, meaning: "limit", readout: "remaining" });
    expect(text("meter-readout")).toBe("0 left");
  });

  it("a missing figure is a dash, read as no value", () => {
    for (const readout of ["of", "percent", "remaining"] as const) {
      render(Meter, { ...base, value: Number.NaN, readout });
      expect(text("meter-value")).toBe("\u2013");
      expect(text("meter-readout")).toBe("No value \u2013");
      expect(spoken()).toBe("No value");
      expect(slot("meter-track")?.dataset["fill"]).toBe("none");
      cleanup();
    }
  });

  it("takes an instance's own words", () => {
    render(Meter, {
      ...base,
      readout: "remaining",
      messages: { amountLeft: ({ value }) => `${value} to go` },
    });
    expect(text("meter-readout")).toBe("6 to go");
  });
});

describe("Meter: role and values", () => {
  it("is a meter named by its label", () => {
    render(Meter, base);
    const bar = screen.getByRole("meter", { name: "Receipts checked" });
    expect(bar.getAttribute("aria-valuenow")).toBe("18");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("24");
  });

  it("never says more than the maximum, and lets the text say it", () => {
    render(Meter, { ...base, meaning: "limit", value: 30 });
    const bar = screen.getByRole("meter");
    expect(bar.getAttribute("aria-valuenow")).toBe("24");
    expect(spoken()).toBe("30 of 24, over the limit");
  });

  it("bare: the root is the meter, with no words", () => {
    render(Meter, {
      layout: "bare",
      "aria-label": "Receipts",
      value: 18,
      max: 24,
    });
    expect(screen.getByRole("meter", { name: "Receipts" })).toBe(slot("meter"));
    expect(slot("meter")?.textContent?.trim()).toBe("");
    expect(slot("meter-label")).toBeNull();
  });

  it("loading: a skeleton for the figure, and no meter yet", () => {
    render(Meter, { ...base, loading: true });
    expect(screen.queryByRole("meter")).toBeNull();
    expect(slot("meter")?.getAttribute("aria-busy")).toBe("true");
    expect(slot("meter")?.dataset["state"]).toBeUndefined();
    expect(slot("skeleton")).not.toBeNull();
    expect(text("meter-label")).toBe("Receipts checked");
  });
});

describe("Meter: states", () => {
  it("a full goal gets a sign, an open one none", () => {
    render(Meter, { ...base, value: 24 });
    expect(slot("meter")?.dataset["state"]).toBe("full");
    expect(slot("meter-glyph")).not.toBeNull();
    expect(spoken()).toBe("24 of 24, complete");
    cleanup();
    render(Meter, base);
    expect(slot("meter-glyph")).toBeNull();
  });

  it("a line names its limit only with marks, a figure always", () => {
    const limit = { ...base, meaning: "limit", value: 10, max: 50 } as const;
    render(Meter, limit);
    expect(slot("meter-captions")).toBeNull();
    cleanup();
    render(Meter, { ...limit, marks: true });
    expect(text("meter-captions")).toBe("Warning from 40 Limit 50");
    cleanup();
    render(Meter, { ...limit, layout: "figure" });
    expect(text("meter-captions")).toBe("Warning from 40 Limit 50");
  });

  it("says it is reached or over, with or without marks", () => {
    const limit = { ...base, meaning: "limit", max: 50 } as const;
    render(Meter, { ...limit, value: 50 });
    expect(slot("meter")?.dataset["state"]).toBe("reached");
    expect(text("meter-captions")).toBe("Limit reached");
    expect(slot("meter-over")).toBeNull();
    cleanup();
    render(Meter, { ...limit, value: 62 });
    expect(text("meter-captions")).toBe("12 over");
    expect(slot("meter-over")).not.toBeNull();
    cleanup();
    render(Meter, { ...limit, value: 62, marks: true });
    expect(text("meter-limit")).toBe("Limit 50");
    expect(slot("meter-captions")?.dataset["at"]).toBe("cut");
    cleanup();
    render(Meter, { ...limit, value: 62, readout: "remaining" });
    expect(text("meter-readout")).toBe("12 over");
    expect(text("meter-captions")).toBe("Over the limit");
  });

  it("the warning mark is cut only while it is ahead", () => {
    const limit = { ...base, meaning: "limit", max: 50 } as const;
    for (const [value, cut] of [
      [10, true],
      [45, false],
      [50, false],
      [62, true],
    ] as const) {
      render(Meter, { ...limit, value });
      expect(slot("meter-track")?.hasAttribute("data-notch")).toBe(cut);
      cleanup();
    }
  });

  it("the sign stands before a line's words and after a figure's", () => {
    const near = { ...base, meaning: "limit", value: 45, max: 50 } as const;
    const signFirst = () =>
      slot("meter-glyph")!.compareDocumentPosition(slot("meter-value")!) ===
      Node.DOCUMENT_POSITION_FOLLOWING;
    render(Meter, near);
    expect(signFirst()).toBe(true);
    cleanup();
    render(Meter, { ...near, layout: "figure" });
    expect(signFirst()).toBe(false);
  });

  it("a currency in front is as large as the digits, the cents are not", () => {
    render(Meter, {
      ...base,
      layout: "figure",
      readout: "remaining",
      format: (n: number) => `\u20ac${n.toFixed(2)}`,
    });
    expect(slot("meter-value")?.firstChild?.textContent).toBe("\u20ac6");
    expect(slot("meter-value")?.querySelector("span")?.textContent).toBe(".00");
  });

  it("the large figure keeps all its words", () => {
    render(Meter, {
      ...base,
      layout: "figure",
      value: 1234.5,
      max: 2000,
      format: (n: number) => `${n.toFixed(2)} CHF`,
    });
    expect(text("meter-readout")).toBe("1234.50 CHF of 2000.00 CHF");
  });
});
