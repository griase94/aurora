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

  it("with a line of its own, the line's clearance is no reason to overflow, and the track's padding is not counted twice", () => {
    const range = (max: number) => {
      const t = strip(300 + max, 300);
      t.style.paddingInlineEnd = "4px";
      t.innerHTML = '<div class="line" style="padding-inline-end: 40px"></div>';
      overflowFade(t, { line: ".line" });
      return t.dataset.overflow;
    };
    // 40px of clearance, 4 of them over the track's padding: 36 are none of the items'.
    expect(range(36)).toBeUndefined();
    expect(range(37)).toBeUndefined();
    expect(range(38)).toBe("end");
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
    function row(items: { from: number; to: number; count?: number; countEnd?: number; hull?: number }[], direction = "ltr") {
      const box = (from: number, to: number) => () => {
        const [left, right] = direction === "rtl" ? [300 - to, 300 - from] : [from, to];
        return { left, right, width: right - left } as DOMRect;
      };
      const t = strip(900, 300);
      t.style.direction = direction;
      t.getBoundingClientRect = box(0, 300);
      for (const { from, to, count, countEnd = to - 6, hull = 0 } of items) {
        const item = document.createElement("button");
        item.getBoundingClientRect = box(from, to);
        const label = document.createElement("b");
        label.getBoundingClientRect = box(from + 13, count === undefined ? to - 13 : count - 8);
        const capsule = document.createElement("span");
        capsule.getBoundingClientRect = box(from + hull, to - hull);
        item.append(capsule);
        capsule.append(label);
        if (count !== undefined) {
          const tail = document.createElement("i");
          tail.getBoundingClientRect = box(count, countEnd);
          capsule.append(tail);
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
      expect(l).toEqual({ hideStart: "", fadeStart: "", hideEnd: "0px", fadeEnd: "0px" });
    });

    it.each(["ltr", "rtl"])("a count the end would cut goes whole, the words before it stay (%s)", (dir) => {
      const l = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 326, count: 270 }], dir);
      expect(l).toEqual({ hideStart: "0px", fadeStart: "0px", hideEnd: "30px", fadeEnd: "58px" });
    });

    it.each(["ltr", "rtl"])("a count that is all there stays while its capsule can still dissolve behind it (%s)", (dir) => {
      // Only the padding of its chip is cut: the count itself ends 4px before the edge.
      const l = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 302, count: 266 }], dir);
      expect(l).toMatchObject({ hideEnd: "0px", fadeEnd: "4px" });
      // 2px behind it are no ramp: it goes whole.
      const last = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 304, count: 268 }], dir);
      expect(last).toMatchObject({ hideEnd: "32px", fadeEnd: "60px" });
    });

    it.each(["ltr", "rtl"])("a whole chip near the edge keeps its count: what shows of the next capsule dissolves (%s)", (dir) => {
      for (const count of [250, undefined]) {
        // [px of the next capsule, hidden, faded]: the ramp covers those pixels, up to the plain fade.
        for (const [shows, hideEnd, fadeEnd] of [[4, "0px", "4px"], [6, "0px", "6px"], [8, "0px", "8px"], [12, "0px", "12px"], [16, "4px", "16px"], [26, "12px", "26px"], [40, "", ""], [60, "", ""]] as const) {
          const [to, from] = [292 - shows, 300 - shows];
          const l = row([{ from: 0, to: 160 }, { from: 168, to, count: count && to - 34 }, { from, to: from + 128 }], dir);
          expect(l, `${shows}px`).toMatchObject({ hideEnd, fadeEnd });
        }
      }
    });

    it.each(["ltr", "rtl"])("a capsule narrower than its touch target counts from where it is seen (%s)", (dir) => {
      // 5px of the next chip's target stand in the row, 1px of its capsule: nothing to see.
      const l = row([{ from: 0, to: 160 }, { from: 168, to: 287, count: 253 }, { from: 295, to: 339, hull: 4 }], dir);
      expect(l).toMatchObject({ hideEnd: "12px", fadeEnd: "19px" });
    });

    /** A whole chip `gap` before the edge, two more behind it: only the first of them can show. */
    const near = (gap: number, counted: boolean, dir = "ltr") => {
      const count = counted ? 266 - gap : undefined;
      return row([{ from: 0, to: 160 - gap }, { from: 168 - gap, to: 300 - gap, count }, { from: 308 - gap, to: 440 - gap }], dir);
    };

    // The count ends 6px before its chip's end, a bare label 13px: the fade starts right there.
    it.each([
      [0, true, "0px", "6px"],
      [4, true, "3px", "10px"],
      [8, true, "7px", "14px"],
      [0, false, "0px", "13px"],
      [4, false, "3px", "17px"],
      [8, false, "7px", "21px"],
    ])("nothing of the next chip shows: the capsule dissolves behind its words (%spx before the edge, count: %s)", (gap, counted, hideEnd, fadeEnd) => {
      for (const dir of ["ltr", "rtl"]) expect(near(gap, counted, dir), dir).toMatchObject({ hideEnd, fadeEnd });
    });

    it("the last chip of the row has nothing behind it to announce", () => {
      const l = row([{ from: 0, to: 160 }, { from: 168, to: 296, count: 262 }]);
      expect(l).toMatchObject({ hideEnd: "0px", fadeEnd: "0px" });
    });

    it.each([true, false])("scrolled pixel by pixel there is always a soft cue, and only a count goes in one step (count: %s)", (counted) => {
      let before: number | undefined;
      for (let gap = 60; gap >= -40; gap--) {
        const l = near(gap, counted);
        const [hide, fade] = [parseFloat(l.hideEnd || "12"), parseFloat(l.fadeEnd || "40")];
        const words = gap + (counted ? 6 : 13);
        if (gap >= 0) expect(fade, `words at ${gap}`).toBeLessThanOrEqual(gap < 12 ? words : gap);
        // Never bare and never cut flat: at least 4px of ramp.
        expect(fade - hide, `ramp at ${gap}`).toBeGreaterThanOrEqual(4);
        // Half of the ramp counts as dimmed.
        const dimmed = (hide + fade) / 2;
        const countGoes = counted && gap === -3;
        if (before !== undefined && !countGoes) expect(Math.abs(dimmed - before), `step to ${gap}`).toBeLessThanOrEqual(16);
        before = dimmed;
      }
    });

    it("the lengths grow with the root's font size, as the mask does", () => {
      document.documentElement.style.fontSize = "32px";
      try {
        const l = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 326, count: 270 }]);
        expect(l).toMatchObject({ hideEnd: "30px", fadeEnd: "86px" });
        // 6px behind a count are a ramp at 16px, not here (8px at least): it goes whole.
        const faint = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 310, count: 240, countEnd: 294 }]);
        expect(faint).toMatchObject({ hideEnd: "60px", fadeEnd: "116px" });
        // Behind a whole chip: 26px of the next one (12px of them hidden at 16px).
        const part = row([{ from: 0, to: 160, count: 120 }, { from: 168, to: 266, count: 232 }, { from: 274, to: 420, count: 380 }]);
        expect(part).toMatchObject({ hideEnd: "2px", fadeEnd: "26px" });
        // 6px of the next capsule are a cue at 16px, not here: the whole one dissolves.
        expect(near(14, true)).toMatchObject({ hideEnd: "13px", fadeEnd: "20px" });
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
      // No chip behind the last one: no fade at the end.
      expect(l).toEqual({ hideStart: "54px", fadeStart: "64px", hideEnd: "0px", fadeEnd: "0px" });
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
