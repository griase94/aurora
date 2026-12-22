import { afterEach, describe, expect, it, vi } from "vitest";
import { readEdges, scrollMemory, scrollerOf } from "./scroll-state.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("scrollMemory", () => {
  it("starts a pushed page at 0 and restores the entry on back", () => {
    history.replaceState(null, "", "/one");
    const memory = scrollMemory();
    memory.save(1800);
    history.pushState(null, "", "/two");
    expect(memory.turn(false)).toBe(0);
    memory.save(40);
    history.replaceState(null, "", "/one");
    memory.pop();
    expect(memory.turn(false)).toBe(1800);
  });

  it("leaves a changed query of the same page alone, and starts at 0 for an unknown entry", () => {
    history.replaceState(null, "", "/one");
    const memory = scrollMemory();
    history.pushState(null, "", "/one?open");
    expect(memory.turn(true)).toBeNull();
    history.pushState(null, "", "/three");
    memory.pop();
    expect(memory.turn(false)).toBe(0);
  });

  it("tells two entries of one address apart where the browser gives each a key", () => {
    const entry = { key: "a" };
    vi.stubGlobal("navigation", { currentEntry: entry });
    const memory = scrollMemory();
    memory.save(500);
    entry.key = "b";
    expect(memory.turn(false)).toBe(0);
    entry.key = "a";
    memory.pop();
    expect(memory.turn(false)).toBe(500);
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
