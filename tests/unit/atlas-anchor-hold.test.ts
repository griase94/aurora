/**
 * holdAnchor (Atlas's anchor.ts) keeps a scroll target in place while the
 * page around it settles. A family link at 390 landed its head under the bar,
 * the hold let go after a second without movement, and a tile above whose code
 * was still loading mounted then and pushed the head down, where it stayed
 * (design-pass.spec.ts, "a late family lands under the bar"). The hold now
 * also waits for the wall's `settling` (wall/work.ts). Frames are driven by
 * hand here: no timers, no layout.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HOLD_MAX,
  IDLE,
  STILL,
  holdAnchor,
} from "../../apps/docs/src/lib/kit/showcase/anchor";
import {
  loading,
  settling,
} from "../../apps/docs/src/lib/kit/showcase/wall/work";

/** The bar plus a rem: where scrollIntoView({ block: "start" }) puts a target. */
const PADDING = 72;

let frames = new Map<number, FrameRequestCallback>();
let next = 0;
let scrollY = 0;
/** Runs the frames queued now; returns how many ran. */
function step(n = 1) {
  for (let i = 0; i < n; i++) {
    const now = [...frames.values()];
    frames = new Map();
    for (const cb of now) cb(0);
  }
}
const holding = () => frames.size > 0;

/** A target at `top` px in the document; scrollIntoView seats it under the bar. */
function target(top: number) {
  const el = document.createElement("section");
  const box = { top };
  el.getBoundingClientRect = () =>
    ({ top: box.top - scrollY, bottom: box.top - scrollY + 400 }) as DOMRect;
  const seat = vi.fn(() => {
    scrollY = box.top - PADDING;
  });
  el.scrollIntoView = seat;
  return { el, box, seat };
}

beforeEach(() => {
  frames = new Map();
  scrollY = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.set(++next, cb);
    return next;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  Object.defineProperty(window, "scrollY", {
    configurable: true,
    get: () => scrollY,
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("holdAnchor", () => {
  it("puts the target back when a tile above mounts late, while the wall is settling", () => {
    const t = target(5000);
    let busy = true;
    const stop = holdAnchor(() => t.el, { settling: () => busy });
    step();
    expect(t.seat).toHaveBeenCalledTimes(1);
    // Well past the second of quiet that used to end the hold.
    step(IDLE + 30);
    expect(holding()).toBe(true);
    // The tile above mounts: the target moves down in the document.
    t.seat.mockClear();
    t.box.top += 148;
    step();
    expect(t.seat).toHaveBeenCalledTimes(1);
    expect(t.el.getBoundingClientRect().top).toBe(PADDING);
    // Once the wall is done, the hold lets go after its second of quiet.
    busy = false;
    step(IDLE + 2);
    expect(holding()).toBe(false);
    stop();
  });

  it("lets go after a second of quiet when nothing is settling", () => {
    const t = target(5000);
    holdAnchor(() => t.el);
    step(IDLE + 2);
    expect(holding()).toBe(false);
  });

  it("lets go after HOLD_MAX frames however busy the page is", () => {
    const t = target(5000);
    holdAnchor(() => t.el, { settling: () => true });
    step(HOLD_MAX - 1);
    expect(holding()).toBe(true);
    step(2);
    expect(holding()).toBe(false);
  });

  it("lets go at once when the reader acts, even while settling", () => {
    const t = target(5000);
    holdAnchor(() => t.el, { settling: () => true });
    step(3);
    window.dispatchEvent(new Event("wheel"));
    expect(holding()).toBe(false);
  });

  it("lets go when the reader scrolls without an input event (a scrollbar drag), once landed", () => {
    const t = target(5000);
    holdAnchor(() => t.el, { settling: () => true });
    step(STILL + 2);
    // The page moves, the target keeps its place in the document.
    t.seat.mockClear();
    scrollY -= 600;
    step();
    expect(holding()).toBe(false);
    expect(t.seat).not.toHaveBeenCalled();
  });

  it("does not take the browser's scroll anchoring for the reader", () => {
    const t = target(5000);
    holdAnchor(() => t.el, { settling: () => true });
    step(STILL + 2);
    // A tile above grows and the browser moves the scroll with it: the
    // target's place in the document changed, so the hold puts it back.
    t.seat.mockClear();
    t.box.top += 148;
    scrollY += 148;
    step();
    expect(holding()).toBe(true);
    expect(t.seat).toHaveBeenCalledTimes(1);
  });
});

describe("a scroll that rests short of its target", () => {
  it("is seated again, though the target never moved in the document", () => {
    const t = target(21_231);
    const onLanded = vi.fn();
    // The browser's scroll anchoring moved it as it arrived: it rests 130 px short.
    let first = true;
    const instant = t.seat.getMockImplementation()!;
    t.seat.mockImplementation(() => {
      instant();
      if (first) scrollY -= 130;
      first = false;
    });
    holdAnchor(() => t.el, { smooth: true, onLanded });
    step(STILL + 1);
    expect(t.el.getBoundingClientRect().top).toBe(PADDING);
    // Landed only once it rests in its place, and once.
    expect(onLanded).not.toHaveBeenCalled();
    step(STILL + 1);
    expect(onLanded).toHaveBeenCalledTimes(1);
    step(IDLE + 2);
    expect(holding()).toBe(false);
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(t.el.getBoundingClientRect().top).toBe(PADDING);
  });

  it("lets a reader go who drags the scrollbar before it has landed", () => {
    const t = target(5000);
    holdAnchor(() => t.el, { smooth: true, settling: () => true });
    step(3);
    // Dragged away during the smooth scroll, then held still: no event says so.
    t.seat.mockClear();
    scrollY = 1200;
    step(STILL + 1);
    expect(holding()).toBe(false);
    expect(t.seat).not.toHaveBeenCalled();
    expect(scrollY).toBe(1200);
  });

  it("pulls a drag of less than a screen back once, and lets go at the next", () => {
    const t = target(5000);
    holdAnchor(() => t.el, { smooth: true, settling: () => true });
    step(3);
    // It looks the same as a scroll that came to rest beside its target.
    scrollY -= 300;
    step(STILL + 1);
    expect(t.el.getBoundingClientRect().top).toBe(PADDING);
    t.seat.mockClear();
    scrollY -= 300;
    step();
    expect(holding()).toBe(false);
    expect(t.seat).not.toHaveBeenCalled();
  });

  it("lets a reader go who drags the scrollbar back to where the page started", () => {
    const t = target(5000);
    holdAnchor(() => t.el, { settling: () => true });
    step(3);
    t.seat.mockClear();
    scrollY = 0;
    step(STILL + 1);
    expect(holding()).toBe(false);
    expect(t.seat).not.toHaveBeenCalled();
    expect(scrollY).toBe(0);
  });

  it("goes there at once when a smooth scroll has not begun", () => {
    const t = target(21_231);
    const instant = t.seat.getMockImplementation()!;
    // A busy page draws frames before the first step of the smooth scroll.
    t.seat.mockImplementationOnce(() => {});
    t.seat.mockImplementation(instant);
    holdAnchor(() => t.el, { smooth: true, settling: () => true });
    step(STILL + 1);
    expect(holding()).toBe(true);
    expect(t.el.getBoundingClientRect().top).toBe(PADDING);
  });

  it("does not wait for a place the page is too short to reach", () => {
    const t = target(5000);
    // The page ends before the target can reach the bar.
    t.seat.mockImplementation(() => {
      scrollY = 4500;
    });
    const onLanded = vi.fn();
    holdAnchor(() => t.el, { onLanded });
    step(IDLE + 2);
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(holding()).toBe(false);
  });
});

describe("the wall's settling", () => {
  it("is true while a tile's code loads, and false once it has", async () => {
    expect(settling()).toBe(false);
    let done!: () => void;
    const p = loading(new Promise<void>((r) => (done = r)));
    expect(settling()).toBe(true);
    done();
    await p;
    await Promise.resolve();
    expect(settling()).toBe(false);
  });

  it("counts a load that fails as done too", async () => {
    const p = loading(Promise.reject(new Error("chunk")));
    expect(settling()).toBe(true);
    await p.catch(() => {});
    await Promise.resolve();
    expect(settling()).toBe(false);
  });
});
