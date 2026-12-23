import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FRESH_DELAY_MS, resetAnnouncer } from "../../../a11y/announce";
import Harness from "./IconSwap.test.svelte";

afterEach(() => {
  cleanup();
  resetAnnouncer();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const announcer = () => document.querySelector<HTMLElement>('[data-slot="announcer"]');

const root = () => document.querySelector<HTMLElement>('[data-slot="icon-swap"]')!;
const layer = (k: "a" | "b") => root().querySelector<HTMLElement>(`[data-layer="${k}"]`)!;

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce && query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        onchange: null,
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  );
}

describe("IconSwap", () => {
  it("keeps both glyphs mounted in one cell and hides the inactive one from AT and focus", () => {
    render(Harness, { props: { swapped: false } });
    expect(screen.getByTestId("glyph-a")).toBeTruthy();
    expect(screen.getByTestId("glyph-b")).toBeTruthy();
    expect(root().dataset["state"]).toBe("a");
    expect(layer("a").getAttribute("aria-hidden")).toBeNull();
    expect(layer("a").hasAttribute("inert")).toBe(false);
    expect(layer("b").getAttribute("aria-hidden")).toBe("true");
    expect(layer("b").hasAttribute("inert")).toBe(true);
  });

  it("swapped flips data-state and which layer is hidden", async () => {
    const { rerender } = render(Harness, { props: { swapped: false } });
    await rerender({ swapped: true });
    expect(root().dataset["state"]).toBe("b");
    expect(layer("a").getAttribute("aria-hidden")).toBe("true");
    expect(layer("a").hasAttribute("inert")).toBe(true);
    expect(layer("b").getAttribute("aria-hidden")).toBeNull();
  });

  it("draw gives b's stroked shapes pathLength=1 and leaves a alone", () => {
    render(Harness, { props: { draw: true } });
    expect(root().hasAttribute("data-draw")).toBe(true);
    expect(layer("b").querySelector("path")!.getAttribute("pathLength")).toBe("1");
    expect(layer("a").querySelector("rect")!.getAttribute("pathLength")).toBeNull();
  });

  it("draw re-marks b's shapes when b's markup changes after mount", async () => {
    const { rerender } = render(Harness, { props: { draw: true } });
    await rerender({ draw: true, alt: true });
    // MutationObserver callbacks run as microtasks
    await Promise.resolve();
    expect(screen.getByTestId("alt-shape").getAttribute("pathLength")).toBe("1");
  });

  it("speaks the label through the shared region outside the host, only on a → b", async () => {
    vi.useFakeTimers();
    const { rerender } = render(Harness, { props: { label: "Kopiert", inButton: true } });
    vi.runAllTimers();
    expect(announcer()?.textContent ?? "").toBe("");
    await rerender({ label: "Kopiert", inButton: true, swapped: true });
    // the region is created on this first message, so it waits the fresh delay
    vi.advanceTimersByTime(FRESH_DELAY_MS + 10);
    const region = announcer()!;
    expect(region.textContent).toBe("Kopiert");
    expect(region.getAttribute("aria-live")).toBe("polite");
    // the region is not inside the control
    expect(screen.getByRole("button").contains(region)).toBe(false);
    // and it clears itself, so a virtual cursor never re-reads a stale message
    vi.advanceTimersByTime(2000);
    expect(region.textContent).toBe("");
  });

  it("keeps the host button's accessible name before and after the swap", async () => {
    const { rerender } = render(Harness, { props: { label: "Kopiert", inButton: true } });
    expect(screen.getByRole("button", { name: "Kopieren" })).toBeTruthy();
    await rerender({ label: "Kopiert", inButton: true, swapped: true });
    expect(screen.getByRole("button", { name: "Kopieren" })).toBeTruthy();
    expect(root().querySelector("[aria-live]")).toBeNull();
  });

  it("does not speak on mount when it starts swapped", () => {
    vi.useFakeTimers();
    render(Harness, { props: { label: "Kopiert", swapped: true } });
    vi.runAllTimers();
    expect(announcer()?.textContent ?? "").toBe("");
  });

  it("keeps the fade under prefers-reduced-motion, without scale or blur", () => {
    stubReducedMotion(true);
    render(Harness);
    expect(root().hasAttribute("data-instant")).toBe(false);
    const src = readFileSync(join(__dirname, "IconSwap.svelte"), "utf8");
    const reduce = src.slice(src.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduce).toMatch(/transition-property: opacity !important;/);
    expect(reduce).toMatch(/scale: none !important;/);
    expect(reduce).toMatch(/filter: none !important;/);
  });

  it("animates when motion is allowed", () => {
    stubReducedMotion(false);
    render(Harness);
    expect(root().hasAttribute("data-instant")).toBe(false);
  });
});
