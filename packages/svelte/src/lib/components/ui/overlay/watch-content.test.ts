/**
 * watchContent: a scroll region hears about its own box, its children's boxes,
 * children that come later and text that changes, and stops hearing about any
 * of them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchContent } from "./watch-content.js";

/** A ResizeObserver that remembers what it watches; `resize` plays a change. */
class FakeSizes {
  static live: FakeSizes[] = [];
  seen = new Set<Element>();
  constructor(private callback: () => void) {
    FakeSizes.live.push(this);
  }
  observe(el: Element) {
    this.seen.add(el);
  }
  unobserve(el: Element) {
    this.seen.delete(el);
  }
  disconnect() {
    this.seen.clear();
  }
  static resize(el: Element) {
    for (const o of FakeSizes.live) if (o.seen.has(el)) o.callback();
  }
}

let region: HTMLElement;

beforeEach(() => {
  FakeSizes.live = [];
  vi.stubGlobal("ResizeObserver", FakeSizes);
  region = document.createElement("div");
  region.append(document.createElement("p"));
  document.body.append(region);
});
afterEach(() => {
  region.remove();
  vi.unstubAllGlobals();
});

describe("ui/overlay — watchContent", () => {
  it("hears the region's own box and a child's", () => {
    const update = vi.fn();
    const stop = watchContent(region, update);
    FakeSizes.resize(region);
    FakeSizes.resize(region.firstElementChild!);
    expect(update).toHaveBeenCalledTimes(2);
    stop();
  });

  it("hears a child that comes later, and its size from then on", async () => {
    const update = vi.fn();
    const stop = watchContent(region, update);
    const late = document.createElement("p");
    region.append(late);
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    FakeSizes.resize(late);
    expect(update).toHaveBeenCalledTimes(2);
    stop();
  });

  it("hears a text that changes, and lets go of a child that left", async () => {
    const update = vi.fn();
    const child = region.firstElementChild!;
    const text = document.createTextNode("short");
    child.append(text);
    const stop = watchContent(region, update);
    text.data = "a text that wraps onto more lines than the region is tall";
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    child.remove();
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    FakeSizes.resize(child);
    expect(update).toHaveBeenCalledTimes(2);
    stop();
  });

  it("hears nothing after it was stopped", async () => {
    const update = vi.fn();
    watchContent(region, update)();
    FakeSizes.resize(region);
    region.append(document.createElement("p"));
    await new Promise((resolve) => setTimeout(resolve));
    expect(update).not.toHaveBeenCalled();
  });
});
