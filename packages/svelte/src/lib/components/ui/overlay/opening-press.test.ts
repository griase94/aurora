/**
 * The press that opened a surface, and the rest of it: a counted double click,
 * a double tap that Safari on iOS reports as two single taps, a held key.
 * And what always works: a press elsewhere, a press after a pause, a click
 * without a pointer, a double click that began inside the open surface.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { createOpeningPress, type OpeningPress } from "./opening-press.js";

let surface: HTMLElement;
let act: HTMLButtonElement;
let opener: HTMLButtonElement;
let acted: Mock<() => void>;
let guard: OpeningPress;
let release: () => void;
let clock = 0;

const at = (el: Element, type: string, init: Record<string, unknown>) => {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  if (init.pointerType) Object.defineProperty(e, "pointerType", { value: init.pointerType });
  return el.dispatchEvent(e);
};

/** One press as a browser sends it. */
function press(
  el: Element,
  { ms, type = "touch", x = 100, y = 700, detail = 1 }: { ms: number; type?: string; x?: number; y?: number; detail?: number },
) {
  vi.spyOn(performance, "now").mockReturnValue(clock + ms);
  const spot = { clientX: x, clientY: y };
  at(el, "pointerdown", { ...spot, pointerType: type });
  at(el, "pointerup", { ...spot, pointerType: type });
  at(el, "mousedown", { ...spot, detail });
  at(el, "click", { ...spot, detail });
}
const open = (ms: number) => {
  vi.spyOn(performance, "now").mockReturnValue(clock + ms);
  release = guard.hold(surface);
};
const key = (init: KeyboardEventInit) =>
  act.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...init }));

beforeEach(() => {
  // Each test is long after the last one: the presses are module state.
  clock += 100_000;
  acted = vi.fn<() => void>();
  opener = document.body.appendChild(document.createElement("button"));
  surface = document.body.appendChild(document.createElement("div"));
  act = surface.appendChild(document.createElement("button"));
  act.addEventListener("click", () => acted());
  guard = createOpeningPress();
  release = () => {};
});
afterEach(() => {
  release();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("the press that opened a surface", () => {
  it("the second tap of a double tap does not reach the act under it", () => {
    press(opener, { ms: 0 });
    open(20);
    press(act, { ms: 250, x: 110, y: 690 });
    expect(guard.goesOn()).toBe(true);
    expect(acted).not.toHaveBeenCalled();
    // A third tap of the same run neither; one after a pause does.
    press(act, { ms: 480 });
    expect(acted).not.toHaveBeenCalled();
    press(act, { ms: 1000 });
    expect(acted).toHaveBeenCalledOnce();
    expect(guard.goesOn()).toBe(false);
  });

  it("a tap elsewhere is a new press, however soon it comes", () => {
    press(opener, { ms: 0 });
    open(20);
    press(act, { ms: 150, y: 600 });
    expect(acted).toHaveBeenCalledOnce();
  });

  it("a mouse counts its clicks itself: two single clicks are two presses", () => {
    press(opener, { ms: 0, type: "mouse" });
    open(20);
    press(act, { ms: 200, type: "mouse", detail: 2 });
    expect(acted).not.toHaveBeenCalled();
    press(act, { ms: 300, type: "mouse", detail: 1 });
    expect(acted).toHaveBeenCalledOnce();
  });

  it("a double press that began in the open surface keeps both", () => {
    press(opener, { ms: 0 });
    open(20);
    press(act, { ms: 2000 });
    press(act, { ms: 2200, detail: 2 });
    expect(acted).toHaveBeenCalledTimes(2);
  });

  it("a click without a pointer always works", () => {
    press(opener, { ms: 0 });
    press(opener, { ms: 100, detail: 2 });
    open(120);
    act.click();
    expect(acted).toHaveBeenCalledOnce();
  });

  it.each(["Enter", " "])("a held key (%j) counts for the opener only; a fresh one works", (name) => {
    open(0);
    // dispatchEvent returns false when the default (the click) was prevented.
    expect(key({ key: name, repeat: true })).toBe(false);
    expect(key({ key: name, repeat: true })).toBe(false);
    expect(key({ key: name })).toBe(true);
    expect(key({ key: name, repeat: true })).toBe(true);
  });

  it("a control that acts as the finger comes down does not hear the second tap", () => {
    const down = vi.fn();
    for (const type of ["pointerdown", "pointerup"]) act.addEventListener(type, down);
    press(opener, { ms: 0 });
    open(20);
    press(act, { ms: 250 });
    expect(down).not.toHaveBeenCalled();
    press(act, { ms: 1000 });
    expect(down).toHaveBeenCalled();
  });

  it("a pencil that reports single taps is a finger", () => {
    press(opener, { ms: 0, type: "pen" });
    open(20);
    press(act, { ms: 250, type: "pen" });
    expect(acted).not.toHaveBeenCalled();
  });

  it("the click brings a mouse's count where the control cancelled its pointerdown", () => {
    press(opener, { ms: 0, type: "mouse" });
    open(20);
    vi.spyOn(performance, "now").mockReturnValue(clock + 200);
    at(act, "pointerdown", { pointerType: "mouse" });
    at(act, "click", { detail: 2 });
    expect(acted).not.toHaveBeenCalled();
  });

  it("a quick row of taps at one place works after the surface's first second", () => {
    press(opener, { ms: 0 });
    open(20);
    for (const ms of [400, 800]) press(act, { ms });
    expect(acted).not.toHaveBeenCalled();
    for (const ms of [1200, 1600]) press(act, { ms });
    expect(acted).toHaveBeenCalledTimes(2);
  });

  it("listens no longer once the surface has closed", () => {
    press(opener, { ms: 0 });
    open(20);
    release();
    press(act, { ms: 200 });
    expect(acted).toHaveBeenCalledOnce();
  });
});
