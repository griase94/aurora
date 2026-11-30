/**
 * Toaster stacking (feedback family): `deck` is today's sonner
 * deck; `responsive` is a deck on a phone and a readable list from 48rem up.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushSync, tick } from "svelte";
import { toast } from "svelte-sonner";
import Toaster, { toasterStacking, TOASTER_WIDE_QUERY } from "./sonner.svelte";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubMatchMedia(wide: boolean) {
  const calls: string[] = [];
  vi.stubGlobal("matchMedia", (query: string) => {
    calls.push(query);
    return {
      matches: query === TOASTER_WIDE_QUERY ? wide : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  });
  return calls;
}

describe("toasterStacking", () => {
  it("deck implies nothing: sonner's own defaults stay", () => {
    expect(toasterStacking("deck", true)).toEqual({});
    expect(toasterStacking("deck", false)).toEqual({});
  });

  it("responsive is a capped deck on a phone and an expanded list from 48rem", () => {
    expect(toasterStacking("responsive", false)).toEqual({ expand: false, visibleToasts: 3, gap: 14 });
    expect(toasterStacking("responsive", true)).toEqual({ expand: true, visibleToasts: 3, gap: 14 });
  });
});

describe("<Toaster stacking>", () => {
  it("deck (default) never asks the media query", () => {
    const calls = stubMatchMedia(true);
    render(Toaster);
    expect(calls.filter((q) => q === TOASTER_WIDE_QUERY)).toHaveLength(0);
  });

  it("responsive reads the 48rem media query", () => {
    const calls = stubMatchMedia(true);
    render(Toaster, { props: { stacking: "responsive" } });
    expect(calls).toContain(TOASTER_WIDE_QUERY);
  });

  it("marks an expanded-by-default list, so the meter knows which pause signal to trust", async () => {
    stubMatchMedia(true);
    render(Toaster, { props: { stacking: "responsive" } });
    toast("Eintrag gelöscht");
    await tick();
    flushSync();
    expect(document.querySelector("ol[data-sonner-toaster]")?.hasAttribute("data-expand-default")).toBe(true);
    toast.dismiss();
    cleanup();
    stubMatchMedia(true);
    render(Toaster); // deck: collapsed by default
    toast("Eintrag gelöscht");
    await tick();
    flushSync();
    expect(document.querySelector("ol[data-sonner-toaster]")?.hasAttribute("data-expand-default")).toBe(false);
    toast.dismiss();
  });
});

/** The meter rules, read from the component's stylesheet. */
function meterRules() {
  const src = readFileSync(resolve(__dirname, "sonner.svelte"), "utf8");
  const css = src.slice(src.indexOf("<style>"));
  const rules = [...css.matchAll(/((?::global\([^{]+?\)\s*,?\s*)+)\{([^}]*)\}/g)].map((m) => ({
    selectors: [...(m[1] ?? "").matchAll(/:global\(\s*([^]+?)\s*\)\s*(?:,|$)/g)].map((s) => (s[1] ?? "").trim()),
    body: m[2] ?? "",
  }));
  return { css, rules };
}

describe("undo meter stylesheet", () => {
  const fixtures: HTMLElement[] = [];
  afterEach(() => {
    for (const el of fixtures.splice(0)) el.remove();
  });

  function toast(attrs: Record<string, string>, toasterAttrs: Record<string, string> = {}) {
    const ol = document.createElement("ol");
    ol.setAttribute("data-sonner-toaster", "");
    for (const [k, v] of Object.entries(toasterAttrs)) ol.setAttribute(k, v);
    const li = document.createElement("li");
    li.setAttribute("data-sonner-toast", "");
    li.className = "toast-undo-meter";
    for (const [k, v] of Object.entries(attrs)) li.setAttribute(k, v);
    ol.append(li);
    document.body.append(ol);
    fixtures.push(ol);
    return li;
  }

  it("uses longhands only and never matches a toast that is swiping out", () => {
    const { rules } = meterRules();
    const base = rules.find((r) => r.body.includes("animation-name: toast-undo-drain"))!;
    expect(base).toBeDefined();
    expect(base.body).not.toMatch(/\banimation:/);
    const sel = base.selectors[0]!;
    expect(toast({ "data-swipe-out": "false" }).matches(sel)).toBe(true);
    expect(toast({ "data-swipe-out": "true" }).matches(sel)).toBe(false);
  });

  it("pauses on sonner's own expanded flag (hover or Alt+T), not on it when the list is expanded by default", () => {
    const { rules } = meterRules();
    const pause = rules.find((r) => r.body.includes("animation-play-state: paused"))!;
    const expandedSel = pause.selectors.find((s) => s.includes('data-expanded="true"'))!;
    expect(expandedSel).toBeDefined();
    expect(toast({ "data-expanded": "true" }).matches(expandedSel)).toBe(true);
    expect(toast({ "data-expanded": "false" }).matches(expandedSel)).toBe(false);
    expect(toast({ "data-expanded": "true" }, { "data-expand-default": "" }).matches(expandedSel)).toBe(false);
    // The by-default list falls back to hover, and a press pauses everywhere.
    expect(pause.selectors.some((s) => s.includes("[data-expand-default]:hover"))).toBe(true);
    expect(pause.selectors.some((s) => s.includes("[data-sonner-toaster]:active"))).toBe(true);
  });

  it("hides the meter under reduced motion without touching sonner's own animations", () => {
    const { css } = meterRules();
    const reduced = css.slice(css.indexOf("prefers-reduced-motion: reduce"));
    expect(reduced).toMatch(/background-image: none;\s*animation-name: none;/);
    expect(reduced).toMatch(/:not\(\[data-swipe-out="true"\]\)/);
  });
});
