/**
 * moreBelow: a scroll region says that contents continue under its lower edge,
 * and how much, until its end is reached. The mask itself is measured in
 * tests/kit/sheet-geometry.spec.ts.
 */
import { afterEach, describe, expect, it } from "vitest";
import { moreAbove, moreBelow } from "./more-below.js";

afterEach(() => {
  document.body.innerHTML = "";
});

/** A region of 200px whose contents are `content` px high. */
function region(content: number): HTMLElement {
  const el = document.createElement("div");
  Object.defineProperty(el, "clientHeight", { value: 200 });
  Object.defineProperty(el, "scrollHeight", { value: content });
  document.body.append(el);
  return el;
}

const left = (el: HTMLElement) => el.style.getPropertyValue("--_more");

describe("ui/overlay — moreAbove", () => {
  it("marks a region that was scrolled, and clears it at its start", () => {
    const el = region(500);
    moreAbove(el);
    expect(el.hasAttribute("data-more-above")).toBe(false);
    el.scrollTop = 30;
    moreAbove(el);
    expect(el.hasAttribute("data-more-above")).toBe(true);
    expect(el.style.getPropertyValue("--_above")).toBe("30px");
    el.scrollTop = 0;
    moreAbove(el);
    expect(el.hasAttribute("data-more-above")).toBe(false);
    expect(el.style.getPropertyValue("--_above")).toBe("");
  });
});

describe("ui/overlay — moreBelow", () => {
  it("marks a region that goes on, and clears it at its end", () => {
    const el = region(500);
    moreBelow(el);
    expect(el.hasAttribute("data-more")).toBe(true);
    expect(left(el)).toBe("80px");
    el.scrollTop = 276;
    moreBelow(el);
    expect(left(el)).toBe("24px");
    el.scrollTop = 300;
    moreBelow(el);
    expect(el.hasAttribute("data-more")).toBe(false);
    expect(left(el)).toBe("");
  });

  it("leaves a region alone whose contents fit, a fraction of a pixel included", () => {
    for (const content of [200, 201]) {
      const el = region(content);
      moreBelow(el);
      expect(el.hasAttribute("data-more"), `${content}px`).toBe(false);
    }
  });
});
