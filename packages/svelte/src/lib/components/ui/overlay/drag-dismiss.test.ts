/**
 * Drag to dismiss: the travel and flick thresholds, the velocity over the
 * last 100 ms of moves (0 once the finger held still), a grab mid-transition
 * that starts where the motion has the surface, the settle below the
 * threshold (none under reduced motion), a cancelled or lost pointer, a close
 * mid-drag, the refusal while pending, and the handle zone (never the body).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DRAG_DISMISS_PX,
  DRAG_FLICK_MIN_PX,
  DRAG_FLICK_PX_PER_MS,
  DRAG_RESIST_PX,
  dragCommits,
  dragDismiss,
  dragResistance,
  motionOffset,
  motionOffsetY,
  releaseVelocity,
  translateY,
  type DragDismissOptions,
} from "./drag-dismiss.js";

describe("dragCommits", () => {
  it("dismisses at 96 px of travel, at any speed", () => {
    expect(DRAG_DISMISS_PX).toBe(96);
    expect(dragCommits(95, 0)).toBe(false);
    expect(dragCommits(96, 0)).toBe(true);
  });

  it("dismisses on a flick above 0.6 px/ms over at least 24 px", () => {
    expect(DRAG_FLICK_PX_PER_MS).toBe(0.6);
    expect(DRAG_FLICK_MIN_PX).toBe(24);
    expect(dragCommits(24, 0.61)).toBe(true);
    expect(dragCommits(24, 0.6)).toBe(false);
    expect(dragCommits(23, 2)).toBe(false);
  });
});

describe("dragResistance", () => {
  it("gives way less and less, and never by 24 px", () => {
    expect(DRAG_RESIST_PX).toBe(24);
    expect(dragResistance(0)).toBe(0);
    expect(dragResistance(-40)).toBe(0);
    expect(dragResistance(48)).toBe(12);
    expect(dragResistance(4000)).toBeLessThan(24);
    expect(dragResistance(4000)).toBeGreaterThan(23);
  });
});

describe("translateY", () => {
  it("reads px, percentages of the height, and none", () => {
    expect(translateY("none", 400)).toBe(0);
    expect(translateY("", 400)).toBe(0);
    expect(translateY("0px 40px", 400)).toBe(40);
    expect(translateY("0 50%", 400)).toBe(200);
    expect(translateY("0px -3px", 400)).toBe(0);
    expect(translateY("12px", 400)).toBe(0);
  });

  it("reads a calc() mid-transition instead of dropping it to 0", () => {
    expect(translateY("0px calc(50% + 12px)", 400)).toBe(212);
    expect(translateY("0px calc(25% - 10px)", 400)).toBe(90);
    expect(translateY("0px calc(-8px + 10%)", 400)).toBe(32);
  });
});

describe("motionOffset", () => {
  it("measures both axes, in either direction, and 0 for what it cannot read", () => {
    const box = { offsetWidth: 200, offsetHeight: 400 };
    expect(motionOffset({ translate: "none" }, box)).toEqual([0, 0]);
    expect(motionOffset({ translate: "-25%" }, box)).toEqual([-50, 0]);
    expect(motionOffset({ translate: "0px calc(50% + 12px)" }, box)).toEqual([0, 212]);
    expect(motionOffset({ translate: "30px -40px" }, box)).toEqual([30, -40]);
    expect(motionOffset({ translate: "2em" }, box)).toEqual([0, 0]);
  });
});

describe("motionOffsetY", () => {
  it("adds the block offset a transform carries", () => {
    expect(motionOffsetY({ translate: "0px 40px", transform: "none" }, 400)).toBe(40);
    expect(motionOffsetY({ translate: "none", transform: "matrix(1, 0, 0, 1, 5, 30)" }, 400)).toBe(30);
  });
});

describe("releaseVelocity", () => {
  it("is the travel over the last 100 ms of moves", () => {
    expect(releaseVelocity([{ t: 0, y: 0 }, { t: 50, y: 10 }, { t: 100, y: 60 }], 100)).toBe(0.6);
    // The sample 150 ms before the last falls out of the window.
    expect(releaseVelocity([{ t: 0, y: 0 }, { t: 150, y: 0 }, { t: 200, y: 50 }], 200)).toBe(1);
  });

  it("is 0 once the last move is older than 80 ms, and for a single move", () => {
    expect(releaseVelocity([{ t: 0, y: 0 }, { t: 20, y: 40 }], 101)).toBe(0);
    expect(releaseVelocity([{ t: 0, y: 0 }, { t: 20, y: 40 }], 100)).toBe(2);
    expect(releaseVelocity([{ t: 20, y: 40 }], 20)).toBe(0);
    expect(releaseVelocity([], 20)).toBe(0);
  });
});

type Rig = {
  surface: HTMLElement;
  handle: HTMLElement;
  body: HTMLElement;
  opts: DragDismissOptions & {
    dismiss: ReturnType<typeof vi.fn>;
    refuse: ReturnType<typeof vi.fn>;
  };
  destroy: () => void;
};

function rig(over: Partial<DragDismissOptions> = {}): Rig {
  const surface = document.createElement("div");
  surface.innerHTML =
    '<div data-handle><button type="button">x</button></div><div data-body><input /></div>';
  document.body.append(surface);
  const opts = {
    handle: "[data-handle]",
    enabled: () => true,
    pending: () => false,
    refuse: vi.fn(),
    dismiss: vi.fn(() => true),
    ...over,
  } as Rig["opts"];
  const destroy = dragDismiss(opts)(surface) as () => void;
  return {
    surface,
    handle: surface.querySelector<HTMLElement>("[data-handle]")!,
    body: surface.querySelector<HTMLElement>("[data-body]")!,
    opts,
    destroy,
  };
}

function fire(el: Element, type: string, clientY: number, timeStamp = 0, pointerType = "touch"): PointerEvent {
  const e = new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientY, pointerType });
  if (timeStamp) Object.defineProperty(e, "timeStamp", { value: timeStamp });
  el.dispatchEvent(e);
  return e;
}

/** Reduced motion from an ancestor, as the overlay CSS reads it. */
function reduceMotion(surface: HTMLElement): void {
  const wrap = document.createElement("div");
  wrap.setAttribute("data-motion-reduce", "");
  document.body.append(wrap);
  wrap.append(surface);
}

/** Press at 100, move to `to` in two steps `dt` ms apart, release. */
function drag(el: Element, to: number, dt = 100): void {
  fire(el, "pointerdown", 100, 1);
  fire(el, "pointermove", 100 + (to - 100) / 2, 1000);
  fire(el, "pointermove", to, 1000 + dt);
  fire(el, "pointerup", to, 1000 + dt);
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("dragDismiss", () => {
  it("follows the finger 1:1 with no transition while dragging", () => {
    const { surface, handle } = rig();
    fire(handle, "pointerdown", 100, 1);
    fire(handle, "pointermove", 140, 50);
    expect(surface.style.getPropertyValue("translate")).toBe("0 40px");
    expect(surface.style.getPropertyValue("transition")).toBe("none");
    expect(surface.hasAttribute("data-dragging")).toBe(true);
    // Never above rest.
    fire(handle, "pointermove", 60, 90);
    expect(surface.style.getPropertyValue("translate")).toBe("0 0px");
  });

  it("dismisses past 96 px and hands the position back to the stylesheet", () => {
    const { surface, handle, opts } = rig();
    drag(handle, 100 + 120, 400);
    expect(opts.dismiss).toHaveBeenCalledOnce();
    expect(surface.style.getPropertyValue("translate")).toBe("");
    expect(surface.hasAttribute("data-dragging")).toBe(false);
  });

  it("settles back below the threshold, without the spring's overshoot", () => {
    const { surface, handle, opts } = rig();
    drag(handle, 140, 400);
    expect(opts.dismiss).not.toHaveBeenCalled();
    expect(surface.style.getPropertyValue("translate")).toBe("");
    expect(surface.style.getPropertyValue("transition")).toContain("--ease-out-expo");
  });

  it("dismisses a fast flick over 24 px, not a slow one", () => {
    const fast = rig();
    drag(fast.handle, 140, 20); // 20 px in 20 ms: 1 px/ms
    expect(fast.opts.dismiss).toHaveBeenCalledOnce();
    fast.destroy();
    const slow = rig();
    drag(slow.handle, 140, 200); // 0.1 px/ms
    expect(slow.opts.dismiss).not.toHaveBeenCalled();
  });

  it("resisting, it gives way, settles back and never dismisses, not even a flick", () => {
    const { surface, handle, opts } = rig({ resists: () => true });
    fire(handle, "pointerdown", 100, 1);
    fire(handle, "pointermove", 148, 10);
    expect(surface.style.getPropertyValue("translate")).toBe("0 12px");
    fire(handle, "pointermove", 700, 20);
    expect(parseFloat(surface.style.getPropertyValue("translate").slice(2))).toBeLessThan(24);
    fire(handle, "pointerup", 700, 20);
    expect(opts.dismiss).not.toHaveBeenCalled();
    expect(opts.refuse).not.toHaveBeenCalled();
    expect(surface.style.getPropertyValue("translate")).toBe("");
    expect(surface.style.getPropertyValue("transition")).toContain("--ease-out-expo");
  });

  it("resisting, a grab on the way back goes on from there and never adds up", () => {
    const { surface, handle } = rig({ resists: () => true });
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      translate: "0px 18px",
      transform: "none",
      transition: "",
      getPropertyValue: () => "",
    } as unknown as CSSStyleDeclaration);
    const at = () => parseFloat(surface.style.getPropertyValue("translate").slice(2));
    fire(handle, "pointerdown", 100, 1);
    expect(at()).toBe(18);
    fire(handle, "pointermove", 101, 10);
    expect(at()).toBeGreaterThan(18);
    fire(handle, "pointermove", 900, 20);
    expect(at()).toBeLessThan(24);
  });

  it("resisting under reduced motion, a pull moves nothing", () => {
    const { surface, handle, opts } = rig({ resists: () => true });
    reduceMotion(surface);
    fire(handle, "pointerdown", 100, 1);
    fire(handle, "pointermove", 300, 50);
    expect(surface.style.getPropertyValue("translate")).toBe("");
    expect(surface.hasAttribute("data-dragging")).toBe(false);
    fire(handle, "pointerup", 300, 60);
    expect(opts.dismiss).not.toHaveBeenCalled();
  });

  it("takes a surface mid-transition from where the motion has it", () => {
    const { surface, handle, opts } = rig();
    Object.defineProperty(surface, "offsetHeight", { value: 400 });
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      translate: "0px 60px",
      transform: "none",
      transition: "",
      getPropertyValue: () => "",
    } as unknown as CSSStyleDeclaration);
    fire(handle, "pointerdown", 100, 1);
    expect(surface.style.getPropertyValue("translate")).toBe("0 60px");
    fire(handle, "pointermove", 110, 500);
    expect(surface.style.getPropertyValue("translate")).toBe("0 70px");
    // The finger travelled 10 px: a tap on a surface mid-arrival never dismisses.
    fire(handle, "pointerup", 110, 600);
    expect(opts.dismiss).not.toHaveBeenCalled();
  });

  it("refuses while pending, and nothing moves", () => {
    const { surface, handle, opts } = rig({ pending: () => true });
    drag(handle, 300, 100);
    expect(opts.refuse).toHaveBeenCalledOnce();
    expect(opts.dismiss).not.toHaveBeenCalled();
    expect(surface.style.getPropertyValue("translate")).toBe("");
  });

  it("is inert when not enabled", () => {
    const { surface, handle, opts } = rig({ enabled: () => false });
    drag(handle, 300, 100);
    expect(opts.refuse).not.toHaveBeenCalled();
    expect(opts.dismiss).not.toHaveBeenCalled();
    expect(surface.style.getPropertyValue("translate")).toBe("");
  });

  it("arms from the handle zone only: never the body, never a control in the zone", () => {
    const { surface, body, opts } = rig();
    drag(body, 300, 100);
    drag(surface.querySelector("button")!, 300, 100);
    expect(opts.dismiss).not.toHaveBeenCalled();
    expect(surface.style.getPropertyValue("translate")).toBe("");
  });

  it("a cancelled pointer settles instead of dismissing", () => {
    const { handle, opts } = rig();
    fire(handle, "pointerdown", 100, 1);
    fire(handle, "pointermove", 200, 100);
    fire(handle, "pointermove", 300, 110);
    fire(handle, "pointercancel", 300, 110);
    expect(opts.dismiss).not.toHaveBeenCalled();
  });

  it("a lost pointer capture settles instead of dismissing", () => {
    const { surface, handle, opts } = rig();
    fire(handle, "pointerdown", 100, 1);
    fire(handle, "pointermove", 200, 100);
    fire(handle, "pointermove", 300, 110);
    fire(handle, "lostpointercapture", 300, 110);
    expect(opts.dismiss).not.toHaveBeenCalled();
    expect(surface.style.getPropertyValue("translate")).toBe("");
    expect(surface.hasAttribute("data-dragging")).toBe(false);
    // The drag is over: a later release does nothing.
    fire(handle, "pointerup", 300, 120);
    expect(opts.dismiss).not.toHaveBeenCalled();
  });

  it("a flick that then holds still settles back", () => {
    const { handle, opts } = rig();
    fire(handle, "pointerdown", 100, 1);
    fire(handle, "pointermove", 110, 1000);
    fire(handle, "pointermove", 150, 1020); // 2 px/ms...
    fire(handle, "pointerup", 150, 1200); // ...then 180 ms still
    expect(opts.dismiss).not.toHaveBeenCalled();
  });

  it("a slow drag with one jittery last sample settles back", () => {
    const { handle, opts } = rig();
    fire(handle, "pointerdown", 100, 1);
    // 0.1 px/ms for 300 ms, 16 ms apart...
    let y = 100;
    let t = 1000;
    for (; t <= 1300; t += 16, y += 1.6) fire(handle, "pointermove", y, t);
    // ...then a 10 px jump in 2 ms.
    fire(handle, "pointermove", y + 10, t + 2);
    fire(handle, "pointerup", y + 10, t + 2);
    expect(y + 10 - 100).toBeGreaterThan(24);
    expect(opts.dismiss).not.toHaveBeenCalled();
  });

  it("a close mid-drag (Esc) ends it and hands the surface to its exit", async () => {
    const { surface, handle, opts } = rig();
    surface.setAttribute("data-state", "open");
    fire(handle, "pointerdown", 100, 1);
    fire(handle, "pointermove", 160, 100);
    surface.setAttribute("data-state", "closed");
    await Promise.resolve();
    expect(surface.style.getPropertyValue("translate")).toBe("");
    expect(surface.style.getPropertyValue("transition")).toBe("");
    expect(surface.hasAttribute("data-dragging")).toBe(false);
    fire(handle, "pointermove", 300, 120);
    fire(handle, "pointerup", 300, 130);
    expect(opts.dismiss).not.toHaveBeenCalled();
    expect(surface.style.getPropertyValue("translate")).toBe("");
  });

  it("a close during a settle drops the settle's transition", async () => {
    const { surface, handle } = rig();
    surface.setAttribute("data-state", "open");
    drag(handle, 140, 400);
    expect(surface.style.getPropertyValue("transition")).toContain("translate");
    surface.setAttribute("data-state", "closed");
    await Promise.resolve();
    expect(surface.style.getPropertyValue("transition")).toBe("");
  });

  it("a mouse press keeps text unselected and focus put; a touch keeps its default", () => {
    const { handle } = rig();
    expect(fire(handle, "pointerdown", 100, 1, "mouse").defaultPrevented).toBe(true);
    fire(handle, "pointerup", 100, 2, "mouse");
    expect(fire(handle, "pointerdown", 100, 3, "touch").defaultPrevented).toBe(false);
  });

  it("joins the surface's own transitions when it settles", () => {
    const { surface, handle } = rig();
    surface.style.transition = "";
    const real = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((el) => {
      const cs = real(el);
      return new Proxy(cs, {
        get: (t, k) =>
          k === "transition" ? "opacity 0.38s ease 0s, filter 0.15s ease 0s" : Reflect.get(t, k, t),
      });
    });
    drag(handle, 140, 400);
    const v = surface.style.getPropertyValue("transition");
    expect(v).toContain("opacity 0.38s");
    expect(v).toMatch(/filter .*, translate var\(--dur-overlay\)/);
  });

  describe("under reduced motion", () => {
    it("settles back at once, with no translate transition", () => {
      const { surface, handle, opts } = rig();
      reduceMotion(surface);
      drag(handle, 140, 400);
      expect(opts.dismiss).not.toHaveBeenCalled();
      expect(surface.style.getPropertyValue("translate")).toBe("");
      expect(surface.style.getPropertyValue("transition")).toBe("");
    });

    it("a committed drag keeps its offset for the fade, until unmount", () => {
      const { surface, handle, opts, destroy } = rig();
      reduceMotion(surface);
      drag(handle, 220, 400);
      expect(opts.dismiss).toHaveBeenCalledOnce();
      expect(surface.style.getPropertyValue("translate")).toBe("0 120px");
      expect(surface.style.getPropertyValue("transition")).toBe("");
      expect(surface.hasAttribute("data-dragging")).toBe(false);
      destroy();
      expect(surface.style.getPropertyValue("translate")).toBe("");
    });
  });
});
