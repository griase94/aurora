/**
 * The reason's bubble. happy-dom has no popovers and no layout, so both are
 * stubbed: `data-open` says that the bubble is in the top layer.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { placeReason, segmentReasons } from "./segment-reason";

const box = (left: number, top: number, width = 60, height = 34) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  }) as DOMRect;

describe("placeReason", () => {
  const bubble = { width: 200, height: 40 };

  const wide = { left: 0, right: 1000 };

  it("stands above the segment, in its middle", () => {
    expect(placeReason(box(400, 300), bubble, wide, 1000)).toEqual({
      left: 330,
      top: 260,
    });
  });

  it("goes below without room above", () => {
    expect(placeReason(box(100, 32), bubble, wide, 1000).top).toBe(-8);
    expect(placeReason(box(100, 31), bubble, wide, 1000).top).toBe(65);
  });

  it("ends with the track at an outer segment, when it fits in there", () => {
    const track = { left: 100, right: 400 };
    expect(placeReason(box(104, 300), bubble, track, 1000).left).toBe(100);
    expect(placeReason(box(336, 300), bubble, track, 1000).left).toBe(200);
  });

  it("is wider than a short track on both sides, and keeps 8px from the screen's edges", () => {
    const track = { left: 100, right: 260 };
    expect(placeReason(box(104, 300), bubble, track, 1000).left).toBe(34);
    expect(placeReason(box(4, 300), bubble, { left: 0, right: 130 }, 390).left).toBe(8);
    expect(placeReason(box(325, 300), bubble, { left: 260, right: 390 }, 390).left).toBe(182);
  });
});

describe("segmentReasons", () => {
  const view = document.defaultView!;
  let bubble: HTMLElement;
  let reasons: ReturnType<typeof segmentReasons>;
  const seg = (id: string) => document.getElementById(id) as HTMLButtonElement;
  /** What the bubble says, or null while it is closed. */
  const said = () =>
    bubble.hasAttribute("data-open") ? bubble.textContent : null;
  const pointer = (type: string, on: Element, init: PointerEventInit = {}) =>
    on.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerType: "mouse", ...init }),
    );
  /** The pointer goes from one element to the next, as a browser reports it. */
  const go = (from: Element, to: Element, pointerType = "mouse") => {
    pointer("pointerout", from, { relatedTarget: to, pointerType });
    pointer("pointerover", to, { relatedTarget: from, pointerType });
  };
  const press = (key: string, on: Element) => {
    const e = new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
    });
    on.dispatchEvent(e);
    return e;
  };

  function mount(popover = true) {
    const why = (text: string) =>
      `<span data-slot="segment-reason" hidden>${text}</span>`;
    document.body.innerHTML = `
      <p id="page">Page</p>
      <div id="track"><span id="bubble"><span></span></span>
        <button id="a"><i id="label">A</i>${why("Closed")}</button>
        <button id="b">B</button>
        <button id="c">C${why("Not yet")}</button>
      </div>`;
    bubble = document.getElementById("bubble")!;
    if (popover)
      Object.assign(bubble, {
        showPopover: () => {
          if (said() !== null) throw new Error("already open");
          bubble.dataset.open = "";
        },
        hidePopover: () => delete bubble.dataset.open,
      });
    reasons = segmentReasons(bubble);
  }
  const page = () => document.getElementById("page")!;

  beforeEach(() => mount());
  afterEach(() => {
    reasons.destroy();
    document.body.innerHTML = "";
  });

  it("shows for the hovered segment and stays while the pointer is on the bubble", () => {
    go(page(), seg("a"));
    expect(said()).toBe("Closed");
    go(seg("a"), bubble);
    expect(said()).toBe("Closed");
    go(bubble, page());
    expect(said()).toBeNull();
  });

  it("moves with the pointer, and closes on a segment without a reason", () => {
    go(page(), seg("a"));
    go(seg("a"), seg("c"));
    expect(said()).toBe("Not yet");
    go(seg("c"), seg("b"));
    expect(said()).toBeNull();
  });

  it("the focus wins over the pointer, and its loss closes the bubble", () => {
    seg("a").focus();
    go(page(), seg("c"));
    expect(said()).toBe("Closed");
    go(seg("c"), page());
    expect(said()).toBe("Closed");
    seg("a").blur();
    expect(said()).toBeNull();
  });

  it("a finger does not hover, a tap opens, and a tap elsewhere closes", () => {
    seg("b").focus();
    go(page(), seg("c"), "touch");
    expect(said()).toBeNull();
    pointer("click", seg("c"), { pointerType: "touch" });
    expect(said()).toBe("Not yet");
    expect(document.activeElement).toBe(seg("c"));
    pointer("pointerdown", page(), { pointerType: "touch" });
    expect(said()).toBeNull();
  });

  it("Escape closes it and reaches nothing else; the next one does", () => {
    const heard: string[] = [];
    const hear = (e: KeyboardEvent) => heard.push(e.key);
    document.addEventListener("keydown", hear, true);
    seg("a").focus();
    expect(press("Escape", seg("a")).defaultPrevented).toBe(true);
    expect(said()).toBeNull();
    expect(heard).toEqual([]);
    expect(press("Escape", seg("a")).defaultPrevented).toBe(false);
    expect(heard).toEqual(["Escape"]);
    document.removeEventListener("keydown", hear, true);
  });

  it("stays closed after Escape until the pointer was on another segment", () => {
    go(page(), seg("a"));
    press("Escape", document.body);
    go(seg("a"), document.getElementById("label")!);
    go(document.getElementById("label")!, document.getElementById("track")!);
    go(document.getElementById("track")!, seg("a"));
    expect(said()).toBeNull();
    go(seg("a"), seg("b"));
    go(seg("b"), seg("a"));
    expect(said()).toBe("Closed");
  });

  it("a scroll closes it, but not the one that brings the focus into view", async () => {
    seg("a").focus();
    document.dispatchEvent(new Event("scroll"));
    expect(said()).toBe("Closed");
    await new Promise((done) => view.requestAnimationFrame(done));
    page().dispatchEvent(new Event("scroll"));
    expect(said()).toBe("Closed");
    document.dispatchEvent(new Event("scroll"));
    expect(said()).toBeNull();
  });

  it("a resize closes it", () => {
    seg("a").focus();
    view.dispatchEvent(new Event("resize"));
    expect(said()).toBeNull();
  });

  it("refresh follows the reason and closes without one", () => {
    seg("a").focus();
    const why = seg("a").querySelector('[data-slot="segment-reason"]')!;
    why.textContent = "Locked";
    reasons.refresh();
    expect(said()).toBe("Locked");
    why.remove();
    reasons.refresh();
    expect(said()).toBeNull();
  });

  it("destroy closes it and stops listening", () => {
    seg("a").focus();
    reasons.destroy();
    expect(said()).toBeNull();
    go(page(), seg("c"));
    expect(said()).toBeNull();
  });

  it("does nothing, and throws nothing, without popovers", () => {
    reasons.destroy();
    mount(false);
    seg("a").focus();
    go(page(), seg("c"));
    expect(bubble.textContent).toBe("");
    expect(press("Escape", seg("a")).defaultPrevented).toBe(false);
  });
});
