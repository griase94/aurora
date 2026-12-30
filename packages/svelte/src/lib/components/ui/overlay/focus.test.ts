/**
 * Focus return: to the trigger, else `[data-focus-fallback]`, else `main`,
 * never `body`; and never into a subtree that is still `aria-hidden`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { focusable, focusFallback, returnFocus } from "./focus.js";
import { hideOutside } from "./hide-outside.js";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("returnFocus", () => {
  it("returns focus to a trigger that is still there", () => {
    document.body.innerHTML = `<main><button id="t">Open</button></main>`;
    const t = document.getElementById("t")!;
    expect(returnFocus(t)).toBe(t);
    expect(document.activeElement).toBe(t);
  });

  it("falls back to [data-focus-fallback] when the trigger is gone", () => {
    document.body.innerHTML = `<main><h1 id="f" tabindex="-1" data-focus-fallback>Bookings</h1></main>`;
    const gone = document.createElement("button");
    expect(returnFocus(gone)).toBe(document.getElementById("f"));
  });

  it("falls back to main, making it focusable, when there is no fallback", () => {
    document.body.innerHTML = `<main id="m"><p>Rows</p></main>`;
    const m = document.getElementById("m")!;
    expect(returnFocus(null)).toBe(m);
    expect(m.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(m);
  });

  it("skips a disabled trigger", () => {
    document.body.innerHTML = `<main id="m"><button id="t" disabled>Open</button></main>`;
    expect(returnFocus(document.getElementById("t"))).toBe(document.getElementById("m"));
  });

  it("never moves focus to body", () => {
    document.body.innerHTML = `<div><p>No main here</p></div>`;
    expect(focusFallback()).toBeNull();
    expect(returnFocus(null)).toBeNull();
  });

  it("takes body as no opener: the fallback gets focus, and the page does not scroll", () => {
    document.body.innerHTML = `<main id="m"><p>Rows</p></main>`;
    const m = document.getElementById("m")!;
    const focus = vi.spyOn(m, "focus");
    expect(focusable(document.body)).toBe(false);
    expect(focusable(document.documentElement)).toBe(false);
    expect(returnFocus(document.body)).toBe(m);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.body.hasAttribute("tabindex")).toBe(false);
  });

  it("does not scroll the page for a trigger in sight in pinned chrome, unless told to", () => {
    document.body.innerHTML = `<div style="position: sticky; top: 0px"><button id="t">More</button></div>`;
    const t = document.getElementById("t")!;
    const focus = vi.spyOn(t, "focus");
    returnFocus(t);
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: false });
    t.parentElement!.setAttribute("data-stuck", "");
    returnFocus(t);
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    returnFocus(t, { preventScroll: false });
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: false });
  });

  it("scrolls to a trigger whose pinned head stands off its line", () => {
    document.body.innerHTML = `<div data-stuck="" style="position: sticky"><button id="t">More</button></div>`;
    const t = document.getElementById("t")!;
    const head = t.parentElement!;
    const focus = vi.spyOn(t, "focus");
    const height = window.innerHeight;
    for (const [edge, top, preventScroll] of [
      ["top: 60px", 60, true],
      // The end of its group has pushed it under what is pinned above it.
      ["top: 60px", 40, false],
      ["bottom: 20px", height - 64, true],
      ["bottom: 20px", height - 50, false],
    ] as const) {
      head.style.cssText = `position: sticky; ${edge}`;
      for (const el of [head, t])
        el.getBoundingClientRect = () => ({ top, bottom: top + 44 }) as DOMRect;
      returnFocus(t);
      expect(focus, `${edge} at ${top}`).toHaveBeenLastCalledWith({ preventScroll });
    }
  });

  it("does not land in an aria-hidden subtree; released first, it does", () => {
    document.body.innerHTML = `<main id="m"><button id="t">Open</button></main><div id="portal"></div>`;
    const t = document.getElementById("t")!;
    const restore = hideOutside(document.getElementById("portal")!);
    // still hidden: neither the trigger nor main is a target
    expect(returnFocus(t)).toBeNull();
    restore();
    expect(returnFocus(t)).toBe(t);
  });
});
