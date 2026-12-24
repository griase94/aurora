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
import { AURORA_CONTEXT_KEY, createAuroraContext } from "../_shared/aurora-context.js";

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
    expect(res.props).toEqual({ limit: 5, face: "tint", position: "bottom-end", id: "toasts" });
    expect(res.ignored).toEqual(["richColors", "theme"]);
    expect(res.movedPosition).toBe("bottom-left");
    expect(res.limitFromVisibleToasts).toBe(true);
    expect(res.loud).toBe(true);
  });

  it("maps a physical position to its logical corner; a left one moves to the end", () => {
    expect(mapDeprecatedToasterProps({ position: "top-right" })).toEqual({
      props: { position: "top-end" },
      ignored: [],
      limitFromVisibleToasts: false,
      loud: false,
    });
    expect(mapDeprecatedToasterProps({ position: "bottom-right" }).props.position).toBe("bottom-end");
    const left = mapDeprecatedToasterProps({ position: "top-left" });
    expect(left.props.position).toBe("top-end");
    expect(left.movedPosition).toBe("top-left");
    expect(mapDeprecatedToasterProps({ position: "middle" }).ignored).toEqual(["position"]);
  });

  it("passes dir through to the new Toaster", () => {
    const res = mapDeprecatedToasterProps({ dir: "rtl" });
    expect(res.props).toEqual({ dir: "rtl" });
    expect(res.ignored).toEqual([]);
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

  it("keeps the tint face unless the Toaster or the app names one", async () => {
    stubMatchMedia();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const faceOf = async (own?: "quiet", app?: "panel") => {
      const context = new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ toastFace: app })]]);
      render(Toaster, { props: own ? { face: own } : {}, context });
      toast.success("Saved");
      for (let i = 0; i < 4; i++) {
        await tick();
        await new Promise((r) => setTimeout(r, 0));
      }
      const face = document.querySelector("ol[data-sonner-toaster]")?.getAttribute("data-face");
      cleanup();
      return face;
    };
    expect(await faceOf()).toBe("tint");
    expect(await faceOf(undefined, "panel")).toBe("panel");
    expect(await faceOf("quiet", "panel")).toBe("quiet");
  });

  it("puts dir on the root element and warns once for a left position", async () => {
    stubMatchMedia();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Toaster, { props: { dir: "rtl", position: "bottom-left" } });
    toast("Saved");
    for (let i = 0; i < 4; i++) {
      await tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    const root = document.querySelector('[data-slot="toaster"]')!;
    expect(root.getAttribute("dir")).toBe("rtl");
    expect(root.hasAttribute("position")).toBe(false);
    // bottom-end in a right-to-left page is svelte-sonner's bottom-left corner.
    const list = document.querySelector("ol[data-sonner-toaster]")!;
    expect(list.getAttribute("data-y-position")).toBe("bottom");
    expect(list.getAttribute("data-x-position")).toBe("left");
    const texts = warn.mock.calls.map((c) => String(c[0]));
    expect(texts.filter((t) => t.includes('position="bottom-left"'))).toHaveLength(1);
  });
});
