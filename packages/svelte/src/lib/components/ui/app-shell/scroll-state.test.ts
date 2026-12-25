import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readEdges, restoreScroll, scrollMemory, scrollerOf, watchEdges, watchEntries } from "./scroll-state.js";
import { RESTORE_HOLD_MS } from "./timing.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("scrollMemory", () => {
  /** A browser with the Navigation API, wired as the shell wires it; `top` is where main stands. */
  function browser() {
    const list = Object.assign(new EventTarget(), { currentEntry: { key: "a" } });
    vi.stubGlobal("navigation", list);
    const memory = scrollMemory();
    const main = { top: 0 };
    const unwatch = watchEntries((pushed) => memory.entry(pushed, main.top));
    const at = (key: string, navigationType: string) => {
      list.currentEntry = { key };
      list.dispatchEvent(Object.assign(new Event("currententrychange"), { navigationType }));
    };
    return {
      main,
      unwatch,
      scroll(top: number) {
        main.top = top;
        memory.save(top);
      },
      /** The browser cuts the place of a page that is short now; its scroll event comes a frame later. */
      cut(top: number) {
        main.top = top;
      },
      begin: () => memory.begin(main.top),
      push: (key: string) => at(key, "push"),
      back(key: string, stays = false) {
        at(key, "traverse");
        memory.pop(stays, main.top);
      },
      /** The router has drawn the page of the current address. */
      turn(samePath: boolean, samePage?: boolean) {
        const top = memory.turn(samePath, main.top, samePage);
        if (top !== null) main.top = top;
        return top;
      },
    };
  }

  it("starts a pushed page at 0 and restores the entry on back", () => {
    const b = browser();
    b.scroll(1800);
    b.push("b");
    expect(b.turn(false)).toBe(0);
    b.scroll(40);
    b.back("a");
    expect(b.turn(false)).toBe(1800);
  });

  it("a filter keeps the place, also for the way back to it without a scroll in between", () => {
    const b = browser();
    b.scroll(800);
    b.push("filtered");
    expect(b.turn(true)).toBeNull();
    b.push("row");
    expect(b.turn(false)).toBe(0);
    b.back("filtered");
    expect(b.turn(false)).toBe(800);
  });

  it("another path of the same page keeps the place, also where the page was drawn anew", () => {
    const b = browser();
    b.scroll(1800);
    b.push("form");
    // The new content is still short: the browser has cut the place, and has not said so yet.
    b.cut(200);
    expect(b.turn(false, true)).toBe(1800);
    b.push("list");
    b.cut(0);
    expect(b.turn(false, true)).toBe(1800);
    b.push("record");
    expect(b.turn(false, false)).toBe(0);
    b.back("list");
    expect(b.turn(false, false)).toBe(1800);
  });

  it("a page scrolled before the shell watched it keeps its place too", () => {
    const b = browser();
    b.main.top = 800;
    b.begin();
    b.push("form");
    b.cut(0);
    expect(b.turn(false, true)).toBe(800);
  });

  it("a query the app calls another page starts at the top", () => {
    const b = browser();
    b.scroll(800);
    b.push("page-2");
    expect(b.turn(true, false)).toBe(0);
  });

  it("a hash link's jump belongs to the new entry, though the router turned before the browser made it", () => {
    const b = browser();
    b.scroll(800);
    expect(b.turn(true)).toBeNull();
    b.push("hash");
    b.scroll(2400);
    b.back("a");
    expect(b.turn(true)).toBe(800);
    b.push("other");
    b.turn(false);
    b.back("hash");
    // Pushed over in a real browser; here it only proves whose place it was.
    expect(b.turn(false)).toBe(2400);
  });

  it("an entry without a page of its own (a sheet) has the page's place", () => {
    const b = browser();
    b.scroll(800);
    b.push("sheet");
    b.push("next");
    expect(b.turn(false)).toBe(0);
    b.back("sheet");
    expect(b.turn(false)).toBe(800);
  });

  it("a plain link after a closed sheet starts at the top", () => {
    const b = browser();
    b.scroll(800);
    b.push("sheet");
    b.back("a", true);
    b.push("next");
    expect(b.turn(false)).toBe(0);
    b.back("a");
    expect(b.turn(false)).toBe(800);
  });

  it("a link pressed while a way back still loads starts at the top", () => {
    const b = browser();
    b.scroll(300);
    b.push("b");
    b.turn(false);
    b.back("a");
    b.push("c");
    expect(b.turn(false)).toBe(0);
  });

  it("without the Navigation API the address is the key, and a hash change makes the entry", () => {
    vi.stubGlobal("navigation", undefined);
    history.replaceState(null, "", "/one");
    const memory = scrollMemory();
    let top = 800;
    const unwatch = watchEntries((pushed) => memory.entry(pushed, top));
    memory.save(top);
    history.replaceState(null, "", "/one#end");
    top = 2400;
    window.dispatchEvent(new Event("hashchange"));
    history.replaceState(null, "", "/two");
    expect(memory.turn(false, top)).toBe(0);
    history.replaceState(null, "", "/one#end");
    memory.pop(false, 0);
    expect(memory.turn(false, 0)).toBe(2400);
    history.replaceState(null, "", "/one");
    memory.pop(false, 2400);
    expect(memory.turn(true, 2400)).toBe(800);
    unwatch();
  });
});

describe("restoreScroll", () => {
  let height = 0;
  let grown: Array<() => void> = [];
  beforeEach(() => {
    height = 300;
    grown = [];
    vi.useFakeTimers();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private cb: () => void) {
          grown.push(() => this.cb());
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });
  /** A scroller that stops at its content's end, as a browser's does. */
  function main() {
    const el = document.createElement("main");
    let top = 0;
    Object.defineProperty(el, "scrollTop", { get: () => top, set: (v: number) => (top = Math.min(v, height)) });
    document.body.append(el);
    return el;
  }
  const grow = (to: number) => {
    height = to;
    grown.forEach((fn) => fn());
  };

  it("holds the place until content that comes later reaches it", () => {
    const el = main();
    const holding = vi.fn();
    restoreScroll(el, 1800, holding);
    expect(holding).toHaveBeenLastCalledWith(true);
    grow(900);
    expect(el.scrollTop).toBe(900);
    grow(4000);
    expect(el.scrollTop).toBe(1800);
    expect(holding).toHaveBeenLastCalledWith(false);
    el.scrollTop = 20;
    grow(5000);
    expect(el.scrollTop).toBe(20);
  });

  it.each(["wheel", "touchstart", "keydown"])("lets go when the person scrolls (%s)", (type) => {
    const el = main();
    const holding = vi.fn();
    restoreScroll(el, 1800, holding);
    el.dispatchEvent(new Event(type, { bubbles: true }));
    expect(holding).toHaveBeenLastCalledWith(false);
    grow(4000);
    expect(el.scrollTop).toBe(300);
  });

  it("keeps the place while someone types in a dialog over the page", () => {
    const el = main();
    const field = document.body.appendChild(document.createElement("div")).appendChild(document.createElement("input"));
    const holding = vi.fn();
    restoreScroll(el, 1800, holding);
    field.dispatchEvent(new Event("keydown", { bubbles: true }));
    expect(holding).toHaveBeenLastCalledWith(true);
    // A key that reaches nothing in particular scrolls the page.
    document.body.dispatchEvent(new Event("keydown", { bubbles: true }));
    expect(holding).toHaveBeenLastCalledWith(false);
  });

  it("lets go on a press on the scrollbar, not on one inside the page, and after its time", () => {
    const el = main();
    const inside = el.appendChild(document.createElement("button"));
    const holding = vi.fn();
    restoreScroll(el, 1800, holding);
    inside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(holding).toHaveBeenLastCalledWith(true);
    el.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(holding).toHaveBeenLastCalledWith(false);
    restoreScroll(el, 1800, holding);
    expect(holding).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(RESTORE_HOLD_MS);
    expect(holding).toHaveBeenLastCalledWith(false);
  });

  it("holds nothing when the content is there", () => {
    height = 4000;
    const holding = vi.fn();
    const el = main();
    restoreScroll(el, 1800, holding);
    expect(el.scrollTop).toBe(1800);
    expect(holding).not.toHaveBeenCalled();
  });
});

describe("the edges of a scroller", () => {
  it("reads what continues before and after, right to left included", () => {
    const el = document.createElement("div");
    const size = { scrollWidth: 400, clientWidth: 100, scrollLeft: 0 };
    for (const key of Object.keys(size) as (keyof typeof size)[])
      Object.defineProperty(el, key, { get: () => size[key] });
    expect(readEdges(el, "x")).toEqual({ before: false, after: true });
    size.scrollLeft = -150;
    expect(readEdges(el, "x")).toEqual({ before: true, after: true });
    size.scrollLeft = -300;
    expect(readEdges(el, "x")).toEqual({ before: true, after: false });
  });

  it("stops watching a child that has left", async () => {
    const watched = new Set<Element>();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe(el: Element) {
          watched.add(el);
        }
        unobserve(el: Element) {
          watched.delete(el);
        }
        disconnect() {}
      },
    );
    const el = document.createElement("div");
    const first = el.appendChild(document.createElement("p"));
    document.body.append(el);
    const stop = watchEdges(el, () => {});
    expect(watched.has(first)).toBe(true);
    const second = document.createElement("p");
    el.replaceChildren(second);
    await vi.waitFor(() => expect(watched.has(second)).toBe(true));
    expect(watched.has(first)).toBe(false);
    stop();
  });

  it("finds the scrolling ancestor, or none for the page", () => {
    const box = document.createElement("div");
    const inner = document.createElement("div");
    box.append(inner);
    document.body.append(box);
    expect(scrollerOf(inner)).toBeNull();
    box.style.overflowY = "auto";
    expect(scrollerOf(inner)).toBe(box);
  });
});
