/**
 * The overlay motion contract: every modal surface arrives on the one
 * interruptible spring and leaves on --ease-exit; the anchored menus fade and
 * scale out of their trigger; the overshoot is gone and its `motion` prop is a
 * no-op that warns in dev.
 */
import { render, cleanup, fireEvent } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, afterEach, vi } from "vitest";
import { springCss, SPRING_SHEET } from "../../../motion/spring";
import { OVERLAY_CURVES, overlayMotion } from "./index";

import Harness from "./overlay-motion.test.svelte";
import { AURORA_LAYER_ORDER } from "../../../styles/layers";

afterEach(() => cleanup());

const css = readFileSync(join(__dirname, "overlay-motion.css"), "utf8");
const flat = css
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\( /g, "(")
  .replace(/,? \)/g, ")");
const ladder = readFileSync(join(__dirname, "../../../styles/motion.css"), "utf8")
  .replace(/\s+/g, " ");

const SURFACE = {
  dialog: '[data-slot="dialog-content"]',
  sheet: '[data-slot="sheet-content"]',
  "bottom-sheet": '[data-testid="bs"]',
} as const;

describe("overlay motion", () => {
  it("has one curve: the spring", () => {
    expect(overlayMotion()).toBe("overlay-motion overlay-travel-zoom");
    expect(Object.keys(OVERLAY_CURVES)).not.toContain("overshoot");
  });

  it.each(Object.keys(SURFACE) as Array<keyof typeof SURFACE>)(
    "%s opens on the spring, and the removed overshoot is a no-op that warns",
    async (kind) => {
      render(Harness, { props: { kind } });
      const el = document.querySelector<HTMLElement>(SURFACE[kind])!;
      expect(el, "the surface is mounted").toBeTruthy();
      expect(el.classList).toContain("overlay-motion");
      cleanup();

      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      render(Harness, { props: { kind, motion: "overshoot" } });
      const o = document.querySelector<HTMLElement>(SURFACE[kind])!;
      expect(o.classList).toContain("overlay-motion");
      expect(o.className).not.toMatch(/overshoot/);
      // The sheets name their removal version in their own warning, and warn once.
      const motionWarnings = warn.mock.calls.filter(([m]) => /motion/.test(String(m)));
      expect(motionWarnings, "one motion warning").toHaveLength(1);
      if (kind === "dialog") expect(warn).toHaveBeenCalledWith(expect.stringContaining('motion="overshoot" is gone'));
      warn.mockRestore();
    },
  );

  it("travels from its edge (sheets), or docks while docked and zooms while centred (dialog)", () => {
    render(Harness, { props: { kind: "bottom-sheet" } });
    // A sheet's travel is keyed on its stamped side (sheet.css, logical).
    expect(document.querySelector(SURFACE["bottom-sheet"])!.getAttribute("data-side")).toBe("bottom");
    cleanup();
    render(Harness, { props: { kind: "dialog" } });
    expect(document.querySelector(SURFACE.dialog)!.classList).toContain(
      "overlay-travel-dock",
    );
    expect(flat).toMatch(
      /\.overlay-travel-dock:where\(\[data-presentation="docked"\], \[data-presentation="fullscreen"\]\) \{ --_ov-from-translate: 0 100%;/,
    );
  });

  it("the spring is the house spring, springCss(SPRING_SHEET), and the old names alias it", () => {
    const { easing, ms, peak } = springCss(SPRING_SHEET);
    expect(flat).toContain("--ease-overlay-spring: var(--ease-spring);");
    expect(flat).toContain("transition-timing-function: var(--ease-spring);");
    const motion = readFileSync(join(__dirname, "../../../styles/motion.css"), "utf8")
      .replace(/\s+/g, " ")
      .replace(/\( /g, "(")
      .replace(/,? \)/g, ")");
    expect(motion).toContain(`--ease-spring: ${easing};`);
    expect(motion).toContain(`--dur-overlay: ${ms}ms;`);
    expect(ms).toBe(OVERLAY_CURVES.spring.ms);
    // landing without a bounce is the spring's character; guard it, not just the string
    expect(peak).toBe(1);
  });

  it("a centred dialog rises and grows a little on the way in, and leaves in place", () => {
    expect(flat).toContain("--overlay-zoom-from: 0.98;");
    expect(flat).toContain("--overlay-zoom-to: 0.99;");
    expect(flat).toContain("--overlay-rise: 0.5rem;");
    // Leaving, `0 0` differs from the resting `none`, so a rise cut short
    // turns to the exit's timing (dialog-geometry.spec.ts measures it).
    expect(flat.replace(/\/\*.*?\*\/ /g, "")).toContain(
      ".overlay-travel-dock { --_ov-from-translate: 0 var(--overlay-rise); --_ov-to-translate: 0 0; }",
    );
    expect(flat).toMatch(
      /\.overlay-travel-zoom, \.overlay-travel-dock \{[^}]*--_ov-to-translate: none; --_ov-to-scale: var\(--overlay-zoom-to\);/,
    );
    // docked it leaves the way it came
    expect(flat).toMatch(
      /\.overlay-travel-dock:where\([^{]*\{[^}]*--_ov-to-translate: 0 100%; --_ov-to-scale: none;/,
    );
  });

  it("the scrim dims while the surface lands: a rung longer in than out", () => {
    expect(flat).toContain(
      ".overlay-scrim-motion { transition: opacity var(--dur-base) var(--ease-out); }",
    );
    expect(flat).toMatch(
      /\.overlay-scrim-motion:is\(\[data-closed\], \[data-state="closed"\]\) \{ opacity: 0; transition-duration: var\(--dur-fast\);/,
    );
  });

  it("closes and the anchored menus run on ladder rungs", () => {
    for (const curve of [OVERLAY_CURVES.exit, OVERLAY_CURVES.anchoredIn, OVERLAY_CURVES.anchoredOut])
      expect(ladder).toContain(`${curve.dur}: ${curve.ms}ms;`);
    expect(flat).toMatch(
      /\.overlay-motion:is\(\[data-closed\], \[data-state="closed"\]\) \{ transition-duration: var\(--dur-fast\); transition-timing-function: var\(--ease-exit\);/,
    );
    expect(flat).toMatch(
      /\.overlay-anchored \{ transition-property: scale, opacity; transition-duration: var\(--dur-fast\); transition-timing-function: var\(--ease-out-expo\);/,
    );
    expect(flat).toMatch(
      /\.overlay-anchored:is\(\[data-closed\], \[data-state="closed"\]\) \{ transition-duration: var\(--dur-instant\); transition-timing-function: var\(--ease-exit\); scale: var\(--overlay-anchored-from\); opacity: 0;/,
    );
    expect(flat).toContain("--overlay-anchored-from: 0.97;");
  });

  it("runs as transitions from a starting style (interruptible), never keyframes", () => {
    expect(flat).not.toMatch(/@keyframes|animation:/);
    expect(flat).toMatch(
      /\.overlay-motion \{[^}]*transition-property: translate, scale, opacity/,
    );
    expect(flat).toMatch(
      /@starting-style \{ \.overlay-motion \{ translate: var\(--_ov-from-translate, none\);/,
    );
    expect(flat).toMatch(/\.overlay-travel-bottom \{ --_ov-from-translate: 0 100%;/);
  });

  it("reduced motion (OS or data-motion-reduce) empties the travel and fades only", () => {
    const blocks = [
      flat.slice(flat.indexOf("@media (prefers-reduced-motion: reduce)")),
      flat.slice(flat.indexOf(":where([data-motion-reduce]) .overlay-motion {")),
    ].map((b) => b.slice(0, b.indexOf("}") + 1));
    for (const b of blocks) {
      expect(b).toMatch(/--_ov-from-translate: none;/);
      expect(b).toMatch(/--_ov-from-scale: none;/);
      expect(b).toMatch(/--_ov-from-opacity: 0;/);
      expect(b).toMatch(/--_ov-to-translate: none;/);
      expect(b).toMatch(/--_ov-to-scale: none;/);
      expect(b).toMatch(/transition-property: opacity;/);
    }
  });

  it("a grab reads a percentage translate against the sheet's height", async () => {
    render(Harness, { props: { kind: "bottom-sheet" } });
    const surface = document.querySelector<HTMLElement>(SURFACE["bottom-sheet"])!;
    const grabber = document.querySelector<HTMLElement>('[data-slot="sheet-grabber"]')!;
    Object.defineProperty(surface, "offsetHeight", { configurable: true, value: 400 });
    const real = window.getComputedStyle;
    const spy = vi
      .spyOn(window, "getComputedStyle")
      .mockImplementation((el: Element, pseudo?: string | null) => {
        const cs = real(el, pseudo);
        if (el !== surface) return cs;
        // Chromium reports a running translate from `0 100%` in percent
        return new Proxy(cs, {
          get: (t, k) => (k === "translate" ? "0px 25%" : Reflect.get(t, k)),
        });
      });
    await fireEvent.pointerDown(grabber, { clientY: 300, pointerId: 1 });
    spy.mockRestore();
    await fireEvent.pointerMove(grabber, { clientY: 300, pointerId: 1 });
    expect(surface.getAttribute("style")).toContain("translate: 0 100px");
    // released without travel: no dismissal, even 100px out of rest
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    await fireEvent.pointerUp(grabber, { clientY: 300, pointerId: 1 });
    expect(back).not.toHaveBeenCalled();
    back.mockRestore();
    expect(surface.style.getPropertyValue("translate")).toBe("");
  });

  it("declares the layer order before its first @layer block (it can load before app.css)", () => {
    const first = flat.indexOf("@layer ");
    expect(flat.slice(first).startsWith(`${AURORA_LAYER_ORDER} @layer aurora.components {`)).toBe(true);
  });

  it("a grab mid-open takes the BottomSheet from where the curve has it", async () => {
    render(Harness, { props: { kind: "bottom-sheet" } });
    const surface = document.querySelector<HTMLElement>(SURFACE["bottom-sheet"])!;
    const grabber = document.querySelector<HTMLElement>('[data-slot="sheet-grabber"]')!;
    const real = window.getComputedStyle;
    const spy = vi
      .spyOn(window, "getComputedStyle")
      .mockImplementation((el: Element, pseudo?: string | null) => {
        const cs = real(el, pseudo);
        if (el !== surface) return cs;
        // the open transition is 80px short of rest when the finger lands
        return new Proxy(cs, {
          get: (t, k) => (k === "translate" ? "0px 80px" : Reflect.get(t, k)),
        });
      });
    await fireEvent.pointerDown(grabber, { clientY: 300, pointerId: 1 });
    spy.mockRestore();
    await fireEvent.pointerMove(grabber, { clientY: 310, pointerId: 1 });
    // jsdom has no `translate` on CSSStyleDeclaration: read the attribute
    expect(
      surface.getAttribute("style"),
      "80px where it was + 10px of finger",
    ).toContain("translate: 0 90px");
    expect(surface.getAttribute("style")).toContain("transition: none");
    // released short of the threshold: the stylesheet takes it back to rest
    await fireEvent.pointerUp(grabber, { clientY: 310, pointerId: 1 });
    expect(surface.style.getPropertyValue("translate")).toBe("");
  });
});
