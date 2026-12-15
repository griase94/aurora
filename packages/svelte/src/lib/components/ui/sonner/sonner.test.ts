/**
 * The deprecated Toaster of `@aurora/svelte/sonner`: svelte-sonner's props
 * are mapped or dropped (never on the DOM), each with one dev warning.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { Toaster } from "./index.js";
import { mapDeprecatedToasterProps } from "./sonner.svelte";
import { toast } from "../toast/index.js";

function stubMatchMedia() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

afterEach(async () => {
  toast.dismiss();
  await tick();
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("mapDeprecatedToasterProps", () => {
  it("maps visibleToasts to limit and loud to tint, and drops sonner's own props", () => {
    const res = mapDeprecatedToasterProps({
      visibleToasts: 5,
      face: "loud",
      richColors: true,
      theme: "dark",
      position: "bottom-left",
      id: "toasts",
    });
    expect(res.props).toEqual({ limit: 5, face: "tint", id: "toasts" });
    expect(res.ignored).toEqual(["richColors", "theme", "position"]);
    expect(res.limitFromVisibleToasts).toBe(true);
    expect(res.loud).toBe(true);
  });

  it("keeps an explicit limit and a logical position", () => {
    const res = mapDeprecatedToasterProps({ visibleToasts: 5, limit: 2, position: "top-end", face: "quiet" });
    expect(res.props).toEqual({ limit: 2, position: "top-end", face: "quiet" });
    expect(res.ignored).toEqual([]);
  });
});

describe("the deprecated <Toaster>", () => {
  it("keeps svelte-sonner's props off the DOM and warns once for each kind", async () => {
    stubMatchMedia();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Toaster, {
      props: { visibleToasts: 4, richColors: true, theme: "dark", expand: true, face: "loud", id: "toasts" },
    });
    toast("Saved");
    for (let i = 0; i < 4; i++) {
      await tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    const root = document.querySelector('[data-slot="toaster"]')!;
    expect(root.id).toBe("toasts");
    for (const name of ["richcolors", "theme", "expand", "visibletoasts", "face"])
      expect(root.hasAttribute(name)).toBe(false);
    expect(document.querySelector("ol[data-sonner-toaster]")?.getAttribute("data-face")).toBe("tint");
    const texts = warn.mock.calls.map((c) => String(c[0]));
    expect(texts.filter((t) => t.includes("`Toaster` from"))).toHaveLength(1);
    expect(texts.filter((t) => t.includes("visibleToasts"))).toHaveLength(1);
    expect(texts.filter((t) => t.includes('face="loud"'))).toHaveLength(1);
    expect(texts.filter((t) => t.includes("these props are ignored: richColors, theme, expand"))).toHaveLength(1);
    cleanup();
    render(Toaster);
    await tick();
    expect(warn.mock.calls.filter((c) => String(c[0]).includes("`Toaster` from"))).toHaveLength(1);
  });
});
