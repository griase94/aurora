/**
 * Drag to dismiss: the travel and flick thresholds, the velocity sampled from
 * two moves, a grab mid-transition that starts where the motion has the
 * surface, the settle below the threshold, the refusal while pending, and
 * the handle zone (never the body).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DRAG_DISMISS_PX,
  DRAG_FLICK_MIN_PX,
  DRAG_FLICK_PX_PER_MS,
  dragCommits,
  dragDismiss,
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

describe("translateY", () => {
  it("reads px, percentages of the height, and none", () => {
    expect(translateY("none", 400)).toBe(0);
    expect(translateY("", 400)).toBe(0);
    expect(translateY("0px 40px", 400)).toBe(40);
    expect(translateY("0 50%", 400)).toBe(200);
    expect(translateY("0px -3px", 400)).toBe(0);
    expect(translateY("12px", 400)).toBe(0);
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

function fire(el: Element, type: string, clientY: number, timeStamp = 0): void {
  const e = new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientY });
  if (timeStamp) Object.defineProperty(e, "timeStamp", { value: timeStamp });
  el.dispatchEvent(e);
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

  it("takes a surface mid-transition from where the motion has it", () => {
    const { surface, handle, opts } = rig();
    Object.defineProperty(surface, "offsetHeight", { value: 400 });
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ translate: "0px 60px" } as CSSStyleDeclaration);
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
});
