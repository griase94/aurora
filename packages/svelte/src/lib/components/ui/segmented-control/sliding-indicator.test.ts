/**
 * slidingIndicator and overflowFade, measured in happy-dom with stubbed
 * geometry (only the Playwright kit specs exercised them, and
 * only indirectly). Pins the three states the CSS keys on: unplaced while
 * the track has no size, `placing` for the first frame (no slide in from the
 * corner), then `ready`; and the edge an overflowing strip fades.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { overflowFade, slidingIndicator } from "./sliding-indicator";

type Box = { offsetWidth: number; offsetHeight: number; offsetLeft: number; offsetTop: number };

function stub(el: HTMLElement, box: Partial<Box>) {
  for (const [k, v] of Object.entries(box)) {
    Object.defineProperty(el, k, { configurable: true, get: () => v });
  }
}

function track(selected: number, widths = [60, 80, 70]) {
  const t = document.createElement("div");
  t.innerHTML =
    '<span data-slot="segment-indicator"></span>' +
    widths.map((_, i) => `<button data-state="${i === selected ? "on" : "off"}"></button>`).join("");
  document.body.append(t);
  let x = 4;
  [...t.querySelectorAll("button")].forEach((b, i) => {
    stub(b, { offsetWidth: widths[i]!, offsetHeight: 36, offsetLeft: x, offsetTop: 4 });
    x += widths[i]! + 4;
  });
  return t;
}

const frames: FrameRequestCallback[] = [];
beforeEach(() => {
  frames.length = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("slidingIndicator", () => {
  it("places the chip on the selected segment: placing for one frame, then ready", () => {
    const t = track(1);
    stub(t, { offsetWidth: 230 });
    slidingIndicator(t, { selected: '[data-state="on"]' });
    expect(t.dataset.indicator).toBe("placing");
    expect(t.style.getPropertyValue("--ind-x")).toBe("68px");
    expect(t.style.getPropertyValue("--ind-w")).toBe("80px");
    expect(t.style.getPropertyValue("--ind-h")).toBe("36px");
    frames.forEach((f) => f(0));
    expect(t.dataset.indicator).toBe("ready");
  });

  it("a hidden track (0 wide) stays unplaced, so the chip never grows in from the corner", () => {
    const t = track(0);
    stub(t, { offsetWidth: 0 });
    slidingIndicator(t, { selected: '[data-state="on"]' });
    expect(t.hasAttribute("data-indicator")).toBe(false);
    expect(t.style.getPropertyValue("--ind-x")).toBe("");
  });

  it("an update after a new selection moves the chip without re-placing it", () => {
    const t = track(0);
    stub(t, { offsetWidth: 230 });
    const action = slidingIndicator(t, { selected: '[data-state="on"]', key: "a" });
    frames.forEach((f) => f(0));
    t.querySelectorAll("button")[0]!.dataset.state = "off";
    t.querySelectorAll("button")[2]!.dataset.state = "on";
    action.update({ selected: '[data-state="on"]', key: "c" });
    expect(t.dataset.indicator).toBe("ready");
    expect(t.style.getPropertyValue("--ind-x")).toBe("152px");
    expect(t.style.getPropertyValue("--ind-w")).toBe("70px");
  });

  it("a selection that matches no segment unplaces the chip", () => {
    const t = track(-1);
    stub(t, { offsetWidth: 230 });
    slidingIndicator(t, { selected: '[data-state="on"]' });
    expect(t.hasAttribute("data-indicator")).toBe(false);
  });
});

describe("overflowFade", () => {
  function strip(scrollWidth: number, clientWidth: number) {
    const t = document.createElement("div");
    document.body.append(t);
    let left = 0;
    Object.defineProperty(t, "scrollWidth", { configurable: true, get: () => scrollWidth });
    Object.defineProperty(t, "clientWidth", { configurable: true, get: () => clientWidth });
    Object.defineProperty(t, "scrollLeft", {
      configurable: true,
      get: () => left,
      set: (v: number) => (left = v),
    });
    return t;
  }

  it("a strip that fits wears no fade", () => {
    const t = strip(300, 300);
    overflowFade(t);
    expect(t.hasAttribute("data-overflow")).toBe(false);
  });

  it("fades the end at rest, both edges mid-way, the start at the end", () => {
    const t = strip(500, 300);
    overflowFade(t);
    expect(t.dataset.overflow).toBe("end");
    t.scrollLeft = 100;
    t.dispatchEvent(new Event("scroll"));
    expect(t.dataset.overflow).toBe("both");
    t.scrollLeft = 200;
    t.dispatchEvent(new Event("scroll"));
    expect(t.dataset.overflow).toBe("start");
  });

  it("stops listening once destroyed", () => {
    const t = strip(500, 300);
    const action = overflowFade(t);
    action.destroy();
    t.scrollLeft = 200;
    t.dispatchEvent(new Event("scroll"));
    expect(t.dataset.overflow).toBe("end");
  });
});
