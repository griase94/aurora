/**
 * The press that opened a surface, and the rest of it: a counted double click,
 * a double tap that Safari on iOS reports as two single taps, a held key, a
 * tap from before the surface was there that a busy page hears late, a tap
 * while the surface still travels. And what always works: a press elsewhere,
 * a press after a pause, a click without a pointer, a double click that began
 * inside the open surface.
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
  // The time of a real press, which the page may hear of later.
  if (init.timeStamp) {
    Object.defineProperty(e, "timeStamp", { value: init.timeStamp });
    Object.defineProperty(e, "isTrusted", { value: true });
  }
  return el.dispatchEvent(e);
};

interface Press {
  /** When the finger or the button went down. */
  ms: number;
  /** When the page hears of it; at once by default. */
  heard?: number;
  type?: string;
  x?: number;
  y?: number;
  detail?: number;
}

/** One press as a browser sends it. */
function press(el: Element, { ms, heard = ms, type = "touch", x = 100, y = 700, detail = 1 }: Press) {
  vi.spyOn(performance, "now").mockReturnValue(clock + heard);
  const spot = { clientX: x, clientY: y, timeStamp: clock + ms };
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
  vi.unstubAllGlobals();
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
    press(act, { ms: 1200 });
    expect(acted).toHaveBeenCalledOnce();
    expect(guard.goesOn()).toBe(false);
  });

  it.each([
    [600, 0],
    [750, 1],
  ])("a second tap %i ms after the first: a slow double tap up to 700", (ms, times) => {
    press(opener, { ms: 0 });
    open(20);
    press(act, { ms });
    expect(acted).toHaveBeenCalledTimes(times);
  });

  it("a finger that was down before the surface was there never meant it", () => {
    press(opener, { ms: 0 });
    // A slow phone: the surface takes its time, and the tap waits in the queue.
    open(900);
    press(act, { ms: 850, heard: 950, y: 600 });
    expect(acted).not.toHaveBeenCalled();
    press(act, { ms: 1000, heard: 1010, y: 600 });
    expect(acted).not.toHaveBeenCalled();
    press(act, { ms: 1100, y: 300 });
    expect(acted).toHaveBeenCalledOnce();
  });

  it("nor where the page hears of it after the first second", () => {
    press(opener, { ms: 0 });
    open(300);
    press(act, { ms: 250, heard: 2000, y: 600 });
    expect(acted).not.toHaveBeenCalled();
  });

  it("a clock that stands still, as in a test, tells two places apart", () => {
    press(opener, { ms: 0 });
    open(0);
    press(act, { ms: 0, y: 600 });
    expect(acted).toHaveBeenCalledOnce();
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
    press(act, { ms: 1200 });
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
    at(act, "pointerdown", { pointerType: "mouse", timeStamp: clock + 200 });
    at(act, "click", { detail: 2 });
    expect(acted).not.toHaveBeenCalled();
  });

  it("a tap that begins in the first second and ends after it still belongs to the opening press", () => {
    press(opener, { ms: 0 });
    open(20);
    press(act, { ms: 400 });
    vi.spyOn(performance, "now").mockReturnValue(clock + 950);
    const spot = { clientX: 100, clientY: 700, pointerType: "touch", timeStamp: clock + 950 };
    at(act, "pointerdown", spot);
    vi.spyOn(performance, "now").mockReturnValue(clock + 1080);
    at(act, "click", { ...spot, detail: 1 });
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

describe("a surface on its way in", () => {
  /** Where it comes to rest. */
  const REST = new DOMRect(40, 250, 300, 500);
  /** `offset` px from its place, in a running transition of `property`. */
  function travelling(offset: string, property = "translate") {
    surface.getAnimations = () => [{ transitionProperty: property } as unknown as Animation];
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ translate: offset } as CSSStyleDeclaration);
    const [x = 0, y = 0] = offset.split(" ").map(parseFloat);
    vi.spyOn(surface, "getBoundingClientRect").mockReturnValue(
      new DOMRect(REST.x + x, REST.y + y, REST.width, REST.height),
    );
  }
  function arrived() {
    surface.getAnimations = () => [];
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ translate: "none" } as CSSStyleDeclaration);
    vi.spyOn(surface, "getBoundingClientRect").mockReturnValue(REST);
  }
  beforeEach(() => {
    press(opener, { ms: 0 });
    open(20);
  });

  it.each(["0px 120px", "-90px", "90px 0px"])("takes no tap from a finger at %s", (offset) => {
    travelling(offset);
    press(act, { ms: 140, y: 500 });
    expect(acted).not.toHaveBeenCalled();
    // Neither does the tap close it.
    expect(guard.goesOn()).toBe(true);
    arrived();
    press(act, { ms: 400, y: 300 });
    expect(acted).toHaveBeenCalledOnce();
    expect(guard.goesOn()).toBe(false);
  });

  it("a finger that comes down beside it does not press what slides under it", () => {
    travelling("0px 120px");
    const spot = { clientX: 100, clientY: 400, timeStamp: clock + 140, pointerType: "touch" };
    vi.spyOn(performance, "now").mockReturnValue(clock + 140);
    at(document.body, "pointerdown", spot);
    arrived();
    vi.spyOn(performance, "now").mockReturnValue(clock + 1500);
    at(act, "click", { ...spot, detail: 1 });
    expect(acted).not.toHaveBeenCalled();
  });

  // Offset, then points on it, where it comes to rest and between; then points clear of all three.
  type Spot = [x: number, y: number];
  it.each<[offset: string, on: Spot[], clear: Spot[]]>([
    ["0px 200px", [[100, 900], [100, 300], [100, 760]], [[100, 100], [20, 500]]],
    ["250px 0px", [[500, 400], [60, 400], [345, 400]], [[20, 400], [100, 240]]],
    ["-250px 0px", [[-100, 400], [330, 400], [45, 400]], [[360, 400], [100, 240]]],
  ])("at %s a tap on the page behind it closes it, one where it comes to rest does not", (offset, on, clear) => {
    travelling(offset);
    let ms = 800;
    for (const [x, y] of on) {
      press(document.body, { ms: (ms += 20), x, y });
      expect(guard.goesOn(), `${x}, ${y}`).toBe(true);
    }
    for (const [x, y] of clear) {
      press(document.body, { ms: (ms += 20), x, y });
      expect(guard.goesOn(), `${x}, ${y}`).toBe(false);
    }
  });

  it("the second tap of a double tap does not close it, nor a finger that was down before", () => {
    travelling("0px 200px");
    press(document.body, { ms: 140, y: 100, x: 100 });
    expect(guard.goesOn()).toBe(false);
    release();
    clock += 10_000;
    press(opener, { ms: 0, y: 100 });
    open(20);
    press(document.body, { ms: 200, y: 110 });
    expect(guard.goesOn()).toBe(true);
    release();
    clock += 10_000;
    press(opener, { ms: 0, y: 700 });
    open(200);
    press(document.body, { ms: 150, heard: 210, y: 100 });
    expect(guard.goesOn()).toBe(true);
  });

  it("a tap on the page behind from before the first frame that shows the surface does not close it", () => {
    release();
    let frame = () => {};
    vi.stubGlobal("requestAnimationFrame", (next: () => void) => ((frame = next), 1));
    travelling("0px 200px");
    open(20);
    // The page is busy: the surface is in the document and nobody has seen it.
    press(document.body, { ms: 150, y: 100 });
    expect(guard.goesOn()).toBe(true);
    vi.spyOn(performance, "now").mockReturnValue(clock + 300);
    frame();
    press(document.body, { ms: 290, heard: 310, y: 100 });
    expect(guard.goesOn()).toBe(true);
    press(document.body, { ms: 1100, y: 100 });
    expect(guard.goesOn()).toBe(false);
  });

  it("knows a tap from the way in that a busy page hears after the arrival", () => {
    release();
    let frame = () => {};
    vi.stubGlobal("requestAnimationFrame", (next: () => void) => ((frame = next), 1));
    travelling("0px 120px");
    open(20);
    frame();
    // The page is busy: its next frame sees the surface at rest.
    arrived();
    vi.spyOn(performance, "now").mockReturnValue(clock + 500);
    frame();
    press(act, { ms: 200, heard: 510, y: 500 });
    expect(acted).not.toHaveBeenCalled();
    press(act, { ms: 520, y: 300 });
    expect(acted).toHaveBeenCalledOnce();
  });

  it("takes a tap over the last few pixels, and a mouse at any time", () => {
    travelling("0px 6px");
    press(act, { ms: 240, y: 500 });
    expect(acted).toHaveBeenCalledOnce();
    travelling("0px 120px");
    press(act, { ms: 300, y: 300, type: "mouse" });
    expect(acted).toHaveBeenCalledTimes(2);
  });

  describe("over its last few pixels", () => {
    let neighbour: HTMLButtonElement;
    let other: Mock<() => void>;
    /** A press at (100, 500), or `at`; the finger lifts over `over`, and the click goes there where the browser sends one. */
    function edge(
      ms: number,
      { on = act as Element, over = neighbour as Element, y = 500, lifted = y, type = "touch", held = 80, click = true } = {},
    ) {
      document.elementFromPoint = () => over;
      const spot = { clientX: 100, pointerType: type };
      vi.spyOn(performance, "now").mockReturnValue(clock + ms);
      at(on, "pointerdown", { ...spot, clientY: y, timeStamp: clock + ms });
      vi.spyOn(performance, "now").mockReturnValue(clock + ms + held);
      at(on, "pointerup", { ...spot, clientY: lifted, timeStamp: clock + ms + held });
      if (click) at(over, "click", { ...spot, clientY: lifted, detail: 1 });
    }
    beforeEach(() => {
      neighbour = surface.appendChild(document.createElement("button"));
      other = vi.fn<() => void>();
      neighbour.addEventListener("click", () => other());
      travelling("0px 6px");
    });
    afterEach(() => {
      Reflect.deleteProperty(document, "elementFromPoint");
    });

    it("a tap counts once for the button it came down on, whatever stands there as the finger lifts", () => {
      edge(240);
      edge(1040, { over: document.body });
      // Safari on iOS sends no click where the target has changed.
      edge(1840, { click: false });
      expect(acted).toHaveBeenCalledTimes(3);
      expect(other).not.toHaveBeenCalled();
      // Still over the button: the browser's own click does it.
      edge(2640, { over: act });
      expect(acted).toHaveBeenCalledTimes(4);
    });

    it("a menu's trigger, which acts on the lift itself and on a key's click, acts once", () => {
      const toggled = vi.fn();
      act.addEventListener("pointerup", () => toggled());
      act.addEventListener("click", (e) => e.detail === 0 && toggled());
      edge(240);
      expect(toggled).toHaveBeenCalledOnce();
    });

    it.each(["menuitem", "menuitemcheckbox", "menuitemradio"])("a tap on a row of a menu (%s) is for that row", (role) => {
      const row = surface.appendChild(document.createElement("div"));
      row.setAttribute("role", role);
      const picked = vi.fn();
      row.addEventListener("click", () => picked());
      edge(240, { on: row });
      expect(picked).toHaveBeenCalledOnce();
      expect(other).not.toHaveBeenCalled();
    });

    it("a tap at the edge of a text field takes the focus there", () => {
      const field = surface.appendChild(document.createElement("input"));
      edge(240, { on: field });
      expect(document.activeElement).toBe(field);
      expect(other).not.toHaveBeenCalled();
    });

    it("the browser's click that follows presses nothing in a surface the tap has closed", () => {
      act.addEventListener("click", () => release());
      edge(240);
      expect(acted).toHaveBeenCalledOnce();
      expect(other).not.toHaveBeenCalled();
    });

    it("the second tap of a double tap still answers nothing", () => {
      edge(240, { y: 700 });
      expect(acted).not.toHaveBeenCalled();
      expect(other).not.toHaveBeenCalled();
    });

    it("a tap between the buttons presses neither", () => {
      edge(240, { on: surface });
      edge(1040, { on: document.body });
      expect(acted).not.toHaveBeenCalled();
      expect(other).not.toHaveBeenCalled();
    });

    it("a finger that moves away or rests, and a mouse, press nothing they left", () => {
      edge(240, { lifted: 460, click: false });
      edge(1040, { held: 700, click: false });
      edge(2840, { type: "mouse" });
      // A pen is dragged off a button without scrolling the page.
      edge(3640, { type: "pen", lifted: 460 });
      expect(acted).not.toHaveBeenCalled();
      expect(other).toHaveBeenCalledTimes(2);
    });

    it("at rest the browser decides", () => {
      arrived();
      edge(240);
      expect(acted).not.toHaveBeenCalled();
      expect(other).toHaveBeenCalledOnce();
    });
  });

  it("a surface that an app moves for good, or that only fades, is at rest", () => {
    travelling("0px 120px", "opacity");
    press(act, { ms: 140, y: 500 });
    expect(acted).toHaveBeenCalledOnce();
  });

  it("its grabber takes hold of it on the way", () => {
    const grabber = surface.appendChild(document.createElement("div"));
    grabber.dataset.slot = "sheet-grabber";
    const grabbed = vi.fn();
    grabber.addEventListener("pointerdown", grabbed);
    travelling("0px 120px");
    press(grabber, { ms: 140, y: 400 });
    expect(grabbed).toHaveBeenCalledOnce();
  });
});
