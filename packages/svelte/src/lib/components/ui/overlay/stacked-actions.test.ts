/**
 * stackedActions: a footer says when its actions no longer share one row. The
 * widths that follow are measured in tests/kit/sheet-geometry.spec.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stackedActions } from "./stacked-actions.js";

let measure = () => {};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(update: () => void) {
        measure = update;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

/** A footer whose children lie at these [top, height]s; a height of 0 is a hidden one. */
function footer(...boxes: [number, number][]): HTMLElement {
  const el = document.createElement("div");
  for (const box of boxes) el.append(place(document.createElement("button"), box));
  document.body.append(el);
  return el;
}

function place(el: HTMLElement, [top, height]: [number, number]): HTMLElement {
  Object.defineProperty(el, "offsetTop", { value: top, configurable: true });
  Object.defineProperty(el, "offsetHeight", { value: height, configurable: true });
  return el;
}

const stacked = (...boxes: [number, number][]) => {
  const el = footer(...boxes);
  const stop = stackedActions(el);
  measure();
  stop();
  return el.hasAttribute("data-stacked");
};

describe("ui/overlay — stackedActions", () => {
  it("one row, also of buttons of two heights, is not stacked", () => {
    expect(stacked([0, 40])).toBe(false);
    expect(stacked([0, 40], [0, 40])).toBe(false);
    expect(stacked([10, 20], [0, 40])).toBe(false);
  });

  it("a second line is, with any number of buttons on the first", () => {
    expect(stacked([0, 40], [48, 40])).toBe(true);
    expect(stacked([0, 40], [0, 40], [48, 40])).toBe(true);
  });

  it("a button that is not shown does not count", () => {
    expect(stacked([0, 0], [16, 40])).toBe(false);
    expect(stacked([0, 40], [60, 0], [0, 40])).toBe(false);
  });

  it.each([
    ["display: flex", true],
    ["display: flex; flex-direction: column-reverse", false],
    ["display: grid", false],
  ])("names the footer's own row, not a layout of the app's (%s)", (style, row) => {
    const el = footer([48, 40], [0, 40]);
    el.style.cssText = style;
    const stop = stackedActions(el);
    measure();
    stop();
    expect(el.hasAttribute("data-row")).toBe(row);
  });

  it("takes the mark off when the row holds them again", () => {
    const el = footer([0, 40], [48, 40]);
    const stop = stackedActions(el);
    measure();
    expect(el.hasAttribute("data-stacked")).toBe(true);
    place(el.children[1] as HTMLElement, [0, 40]);
    measure();
    expect(el.hasAttribute("data-stacked")).toBe(false);
    stop();
  });
});
