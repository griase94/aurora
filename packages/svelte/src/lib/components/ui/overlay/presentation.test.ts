/**
 * The overlay family's one phone switch: `sheetFor` for every combination of
 * the inputs under each sheet rule, the viewport path through stubbed media
 * queries, the scope path through a measured box, and the server (all false).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import {
  overlayPresentation,
  resetPresentationQueries,
  sheetFor,
  type OverlayPresentationInputs,
} from "./presentation.svelte.js";
import type { OverlaySheetRule } from "./policy.js";
import { ScopeBox, scopeOf } from "./scope.svelte.js";
import Harness from "./presentation.test.svelte";

const bools = [false, true] as const;
const combos: OverlayPresentationInputs[] = bools.flatMap((compact) =>
  bools.flatMap((short) =>
    bools.flatMap((coarse) => bools.map((narrow) => ({ compact, short, coarse, narrow }))),
  ),
);

describe("sheetFor", () => {
  it.each(combos)("touch-small: coarse and (compact or short) %o", (i) => {
    expect(sheetFor("touch-small", i)).toBe(i.coarse && (i.compact || i.short));
  });
  it.each(combos)("never: always anchored %o", (i) => {
    expect(sheetFor("never", i)).toBe(false);
  });
  it.each(combos)("narrow-viewport: under 768px only %o", (i) => {
    expect(sheetFor("narrow-viewport", i)).toBe(i.narrow);
  });
});

/** A matchMedia whose answers the test sets, by query. */
function stubMedia(matches: Record<string, boolean>) {
  const fn = vi.fn((query: string) => ({
    matches: matches[query] ?? false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
  vi.stubGlobal("matchMedia", fn);
  window.matchMedia = fn as unknown as typeof window.matchMedia;
  return fn;
}

const real = window.matchMedia;
beforeEach(() => resetPresentationQueries());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.matchMedia = real;
  resetPresentationQueries();
});

describe("overlayPresentation on the viewport", () => {
  const rules: OverlaySheetRule[] = ["touch-small", "never", "narrow-viewport"];
  const cases = bools.flatMap((compact) =>
    bools.flatMap((short) => bools.map((coarse) => ({ compact, short, coarse }))),
  );
  for (const rule of rules)
    it.each(cases)(`${rule}: %o`, ({ compact, short, coarse }) => {
      stubMedia({
        "(width < 40rem)": compact,
        "(height < 30rem)": short,
        "(pointer: coarse)": coarse,
        "(width < 768px)": compact,
      });
      const p = overlayPresentation(undefined, { sheetRule: rule });
      expect(p.compact).toBe(compact);
      expect(p.short).toBe(short);
      expect(p.coarse).toBe(coarse);
      expect(p.sheet).toBe(sheetFor(rule, { compact, short, coarse, narrow: compact }));
    });

  it("creates each media query once, lazily, on first read", () => {
    const media = stubMedia({});
    const p = overlayPresentation();
    expect(media).not.toHaveBeenCalled();
    void p.compact;
    void p.compact;
    void overlayPresentation().compact;
    expect(media).toHaveBeenCalledTimes(1);
    expect(media).toHaveBeenCalledWith("(width < 40rem)");
  });
});

describe("overlayPresentation in an OverlayScope", () => {
  it("measures the scope's box for compact and short; coarse stays the device's", () => {
    stubMedia({ "(pointer: coarse)": true });
    const scope = document.createElement("div");
    scope.setAttribute("data-overlay-scope", "");
    const surface = document.createElement("div");
    scope.append(surface);
    document.body.append(scope);
    const box = new ScopeBox();
    const stop = box.observe(scope);
    try {
      expect(scopeOf(surface)).toBe(box);
      box.measure(320, 800); // a 20rem preview
      const p = overlayPresentation(surface);
      expect(p).toMatchObject({ compact: true, short: false, coarse: true, sheet: true });
      box.measure(1200, 400); // wide and short
      expect(p).toMatchObject({ compact: false, short: true, sheet: true });
      box.measure(1200, 800);
      expect(p).toMatchObject({ compact: false, short: false, sheet: false });
      // narrow-viewport reads the scope's width too
      box.measure(700, 800);
      expect(overlayPresentation(surface, { sheetRule: "narrow-viewport" }).sheet).toBe(true);
      expect(overlayPresentation(surface, { sheetRule: "never" }).sheet).toBe(false);
    } finally {
      stop();
      scope.remove();
    }
  });

  it("counts rem like the media queries do, whatever the page's root font size", () => {
    const scope = document.createElement("div");
    document.body.append(scope);
    document.documentElement.style.fontSize = "18px";
    // The browser's own text size: what the hidden probe on the root computes.
    let textSize = 20;
    const computed = window.getComputedStyle.bind(window);
    vi.stubGlobal("getComputedStyle", (el: Element, pseudo?: string | null) =>
      el instanceof HTMLSpanElement && el.parentElement === document.documentElement
        ? ({ fontSize: `${textSize}px` } as CSSStyleDeclaration)
        : computed(el, pseudo),
    );
    let resized!: (inline: number, block: number) => void;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: ResizeObserverCallback) {
          resized = (inlineSize, blockSize) =>
            callback(
              [{ borderBoxSize: [{ inlineSize, blockSize }] } as unknown as ResizeObserverEntry],
              this as unknown as ResizeObserver,
            );
        }
        observe() {}
        disconnect() {}
      },
    );
    const box = new ScopeBox();
    const stop = box.observe(scope);
    try {
      // 40 and 30 rem are 800 and 600px here, 720 and 540 by the root.
      box.measure(790, 590);
      expect({ compact: box.compact, short: box.short }).toEqual({ compact: true, short: true });
      box.measure(810, 610);
      expect({ compact: box.compact, short: box.short }).toEqual({ compact: false, short: false });
      // The person raised the text size: the next resize counts in it.
      textSize = 24;
      resized(810, 610);
      expect({ compact: box.compact, short: box.short }).toEqual({ compact: true, short: true });
    } finally {
      stop();
      scope.remove();
      document.documentElement.removeAttribute("style");
    }
  });

  it("reads the scope and the policy from context during component initialisation", () => {
    stubMedia({ "(pointer: coarse)": true });
    const { getByTestId } = render(Harness, { width: 320 });
    flushSync();
    expect(getByTestId("in-scope").dataset).toMatchObject({
      compact: "true",
      sheet: "false", // the harness's policy says never
    });
    expect(getByTestId("scope").hasAttribute("data-compact")).toBe(true);
  });
});

describe("overlayPresentation on the server", () => {
  it("answers false for everything without a window", () => {
    vi.stubGlobal("window", undefined);
    const p = overlayPresentation(undefined, { sheetRule: "narrow-viewport" });
    expect({ ...p, compact: p.compact, short: p.short, coarse: p.coarse, sheet: p.sheet }).toEqual({
      compact: false,
      short: false,
      coarse: false,
      sheet: false,
    });
  });
});
