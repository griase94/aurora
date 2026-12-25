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

describe("slidingIndicator, items that come and go", () => {
  it("measures again when an item is put before the selected one", async () => {
    const t = track(0);
    stub(t, { offsetWidth: 230 });
    slidingIndicator(t, { selected: '[data-state="on"]' });
    expect(t.style.getPropertyValue("--ind-x")).toBe("4px");
    const added = document.createElement("button");
    t.children[1]!.before(added);
    stub(t.querySelector<HTMLElement>('[data-state="on"]')!, { offsetLeft: 90 });
    await Promise.resolve();
    expect(t.style.getPropertyValue("--ind-x")).toBe("90px");
  });

  it("counts the place from the inline start as well, negative right to left", () => {
    const t = track(1);
    t.style.direction = "rtl";
    stub(t, { offsetWidth: 230 });
    Object.defineProperty(t, "clientWidth", { configurable: true, get: () => 230 });
    slidingIndicator(t, { selected: '[data-state="on"]' });
    // offsetLeft 68, 80 wide: its right edge is 82 from the track's.
    expect(t.style.getPropertyValue("--ind-start")).toBe("-82px");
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

  it("right to left, scrollLeft runs to minus the range and start stays the first item's edge", () => {
    const t = strip(500, 300);
    t.style.direction = "rtl";
    overflowFade(t);
    expect(t.dataset.overflow).toBe("end");
    t.scrollLeft = -100;
    t.dispatchEvent(new Event("scroll"));
    expect(t.dataset.overflow).toBe("both");
    t.scrollLeft = -200;
    t.dispatchEvent(new Event("scroll"));
    expect(t.dataset.overflow).toBe("start");
  });

  describe("a chip row (`tail`)", () => {
    /** `rtl` mirrors every box in a 300px strip, so one set of numbers serves both directions. */
    function row(items: { from: number; to: number; count?: number; countEnd?: number }[], direction = "ltr") {
      const box = (from: number, to: number) => () => {
        const [left, right] = direction === "rtl" ? [300 - to, 300 - from] : [from, to];
        return { left, right, width: right - left } as DOMRect;
      };
      const t = strip(900, 300);
      t.style.direction = direction;
      t.getBoundingClientRect = box(0, 300);
      for (const { from, to, count, countEnd = to - 6 } of items) {
        const item = document.createElement("button");
        item.getBoundingClientRect = box(from, to);
        const label = document.createElement("b");
        label.getBoundingClientRect = box(from + 13, count === undefined ? to - 13 : count - 8);
        item.append(label);
        if (count !== undefined) {
          const tail = document.createElement("i");
          tail.getBoundingClientRect = box(count, countEnd);
          item.append(tail);
        }
        t.append(item);
      }
      t.scrollLeft = direction === "rtl" ? -100 : 100;
      overflowFade(t, { tail: "i" });
      const v = (name: string) => t.style.getPropertyValue(name);
      return { hideStart: v("--hide-start"), fadeStart: v("--fade-start"), hideEnd: v("--hide-end"), fadeEnd: v("--fade-end") };
    }

    it.each(["ltr", "rtl"])("the end keeps the plain fade, so the next chip's words run out (%s)", (dir) => {
      const l = row([{ from: 0, to: 200, count: 160 }, { from: 208, to: 380, count: 340 }], dir);
      expect(l).toEqual({ hideStart: "0px", fadeStart: "0px", hideEnd: "", fadeEnd: "" });
    });

    it.each(["ltr", "rtl"])("a chip cut at the start keeps its words under the plain fade (%s)", (dir) => {
      const l = row([{ from: -60, to: 92, count: 56 }, { from: 100, to: 260, count: 220 }], dir);
      expect(l).toEqual({ hideStart: "", fadeStart: "", hideEnd: "", fadeEnd: "" });
    });

    it.each(["ltr", "rtl"])("a count the end would cut goes whole, the words before it stay (%s)", (dir) => {
      const l = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 326, count: 270 }], dir);
      expect(l).toEqual({ hideStart: "0px", fadeStart: "0px", hideEnd: "30px", fadeEnd: "58px" });
    });

    it("a count whose last digit falls into the faint half of the fade goes too", () => {
      // Only the padding of its chip is cut: the count itself ends 4px before the edge.
      const l = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 302, count: 266 }]);
      expect(l).toMatchObject({ hideEnd: "34px", fadeEnd: "62px" });
    });

    it.each(["ltr", "rtl"])("a whole chip near the edge keeps its count: the fade begins on the next one (%s)", (dir) => {
      // 16px before the edge: 8px of gap, and a bare 8px sliver of the next capsule.
      const sliver = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 284, count: 250 }, { from: 292, to: 420, count: 380 }], dir);
      expect(sliver).toMatchObject({ hideEnd: "0px", fadeEnd: "0px" });
      // 34px before it: 26px of the next capsule, more than the hidden 12px.
      const part = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 266, count: 232 }, { from: 274, to: 420, count: 380 }], dir);
      expect(part).toMatchObject({ hideEnd: "12px", fadeEnd: "34px" });
    });

    it("a whole chip without a count is not faded either", () => {
      const l = row([{ from: 0, to: 160 }, { from: 168, to: 284 }, { from: 292, to: 420 }]);
      expect(l).toMatchObject({ hideEnd: "0px", fadeEnd: "0px" });
    });

    /** A whole chip `gap` before the edge, two more behind it: only the first of them can show. */
    const near = (gap: number, counted: boolean, dir = "ltr") => {
      const count = counted ? 266 - gap : undefined;
      return row([{ from: 0, to: 160 - gap }, { from: 168 - gap, to: 300 - gap, count }, { from: 308 - gap, to: 440 - gap }], dir);
    };

    // The count ends 6px before its chip's end, a bare label 13px: the fade starts right there.
    it.each([
      [0, true, "4px", "6px"],
      [4, true, "8px", "10px"],
      [8, true, "12px", "14px"],
      [0, false, "9px", "13px"],
      [4, false, "13px", "17px"],
      [8, false, "17px", "21px"],
    ])("nothing of the next chip shows: the capsule opens behind its words (%spx before the edge, count: %s)", (gap, counted, hideEnd, fadeEnd) => {
      for (const dir of ["ltr", "rtl"]) expect(near(gap, counted, dir), dir).toMatchObject({ hideEnd, fadeEnd });
    });

    it("the last chip of the row has nothing behind it to announce", () => {
      const l = row([{ from: 0, to: 160 }, { from: 168, to: 296, count: 262 }]);
      expect(l).toMatchObject({ hideEnd: "0px", fadeEnd: "0px" });
    });

    it.each([true, false])("scrolled pixel by pixel there is always a cue, and no jump beyond a cut count's (count: %s)", (counted) => {
      // Half of the ramp counts as dimmed. Without the rule for whole chips one step
      // took the count (28px) and 14px more; no step takes more now.
      let before: number | undefined;
      for (let gap = 44; gap >= -20; gap--) {
        const l = near(gap, counted);
        const [hide, fade] = [parseFloat(l.hideEnd || "12"), parseFloat(l.fadeEnd || "40")];
        const words = gap + (counted ? 6 : 13);
        if (gap >= 0) expect(fade, `words at ${gap}`).toBeLessThanOrEqual(gap < 12 ? words : gap);
        // Bare only where 4 to 8px of the next capsule stand there.
        if (fade === 0) expect(gap - 8, `cue at ${gap}`).toBeGreaterThanOrEqual(4);
        const dimmed = (hide + fade) / 2;
        if (before !== undefined) expect(Math.abs(dimmed - before), `step to ${gap}`).toBeLessThanOrEqual(28 + 14);
        before = dimmed;
      }
    });

    it("the lengths grow with the root's font size, as the mask does", () => {
      document.documentElement.style.fontSize = "32px";
      try {
        const l = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 326, count: 270 }]);
        expect(l).toMatchObject({ hideEnd: "30px", fadeEnd: "86px" });
        // A cut chip's count ends 30px before the edge: in the faint half here, clear of it at 16px.
        const faint = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 310, count: 240, countEnd: 270 }]);
        expect(faint).toMatchObject({ hideEnd: "60px", fadeEnd: "116px" });
        // Behind a whole chip: 26px of the next one, 16px of them its bare edge (8px and 12px hidden at 16px).
        const part = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 266, count: 232 }, { from: 274, to: 420, count: 380 }]);
        expect(part).toMatchObject({ hideEnd: "10px", fadeEnd: "33px" });
        // 6px of the next capsule are a cue at 16px, not here: the whole one opens.
        expect(near(14, true)).toMatchObject({ hideEnd: "18px", fadeEnd: "20px" });
      } finally {
        document.documentElement.style.fontSize = "";
      }
    });

    it("a count that is not shown is no tail", () => {
      const l = row([{ from: -90, to: 62, count: 56 }, { from: 70, to: 230, count: 190 }]);
      expect(l.hideStart).toBe("");
    });

    it.each(["ltr", "rtl"])("a chip with only its count left goes, down to the capsule's edge (%s)", (dir) => {
      const l = row([{ from: -90, to: 62, count: 26 }, { from: 70, to: 230, count: 190 }], dir);
      expect(l).toEqual({ hideStart: "54px", fadeStart: "64px", hideEnd: "", fadeEnd: "" });
    });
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
