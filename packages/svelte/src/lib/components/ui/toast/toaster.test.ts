/**
 * The Toaster: one per document, placement from the overlay family's
 * compact switch and the writing direction, the inset, toasts queued before
 * it mounts, and the undo meter's stylesheet.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { tick } from "svelte";
import Toaster, {
  CLEAR_TAB_BAR_INSET,
  CLEAR_TAB_BAR_WARNING,
  physicalPosition,
  SECOND_TOASTER_WARNING,
  TOAST_BOTTOM_OFFSET,
} from "./Toaster.svelte";
import { toast } from "./toast.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";

function stubMatchMedia(compact = false) {
  resetPresentationQueries();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: compact && query === "(width < 40rem)",
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await tick();
    await new Promise((r) => setTimeout(r, 0));
  }
};

afterEach(async () => {
  toast.dismiss();
  await settle();
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetPresentationQueries();
});

const list = () => document.querySelector<HTMLOListElement>("ol[data-sonner-toaster]");

describe("<Toaster>", () => {
  it("is a wrapper with data-slot, class and rest", async () => {
    stubMatchMedia();
    render(Toaster, { props: { class: "my-toasts", id: "toasts" } });
    const root = document.querySelector('[data-slot="toaster"]')!;
    expect(root.id).toBe("toasts");
    expect(root.classList.contains("my-toasts")).toBe(true);
  });

  it("shows a toast raised before it mounted", async () => {
    stubMatchMedia();
    toast.success("Saved early");
    render(Toaster);
    await settle();
    expect(document.querySelector("[data-sonner-toast] [data-title]")?.textContent).toBe("Saved early");
  });

  it("a second Toaster warns and renders nothing", async () => {
    stubMatchMedia();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Toaster);
    render(Toaster);
    toast("One toast");
    await settle();
    expect(warn).toHaveBeenCalledWith(SECOND_TOASTER_WARNING);
    expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
    expect(document.querySelectorAll('[data-slot="toaster"]')).toHaveLength(2);
  });

  it("sits at the bottom end, mirrored in RTL, and at the bottom centre when compact", async () => {
    expect(physicalPosition("bottom-end", "ltr")).toBe("bottom-right");
    expect(physicalPosition("bottom-end", "rtl")).toBe("bottom-left");
    expect(physicalPosition("top-end", "rtl")).toBe("top-left");
    expect(physicalPosition("bottom-center", "rtl")).toBe("bottom-center");

    stubMatchMedia(true);
    render(Toaster);
    toast("Compact");
    await settle();
    expect(list()?.getAttribute("data-x-position")).toBe("center");
    expect(list()?.getAttribute("data-y-position")).toBe("bottom");
  });

  it("reads the writing direction of the place it stands in", async () => {
    stubMatchMedia();
    const host = document.createElement("div");
    host.setAttribute("dir", "rtl");
    document.body.append(host);
    render(Toaster, { target: host });
    await settle();
    toast("RTL");
    await settle();
    expect(list()?.getAttribute("dir")).toBe("rtl");
    expect(list()?.getAttribute("data-x-position")).toBe("left");
    host.remove();
  });

  it("offsets the stack by --au-toast-inset, which defaults to the shell's bottom inset", async () => {
    expect(TOAST_BOTTOM_OFFSET).toContain(
      "var(--au-toast-inset, var(--toaster-inset, var(--au-app-shell-inset-bottom, 0px)))",
    );
    expect(TOAST_BOTTOM_OFFSET).toContain("var(--_au-toast-kb, 0px)");
    stubMatchMedia();
    render(Toaster);
    toast("Inset");
    await settle();
    expect(list()?.style.getPropertyValue("--offset-bottom")).toBe(TOAST_BOTTOM_OFFSET);
  });

  it("maps the deprecated clearTabBar to the inset in a compact box, and warns", async () => {
    expect(CLEAR_TAB_BAR_INSET).toContain("--au-toast-inset: calc(var(--tabbar-h, var(--au-app-shell-inset-bottom, 0px))");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stubMatchMedia(true);
    render(Toaster, { props: { clearTabBar: true, style: "color: red" } });
    await settle();
    const root = document.querySelector<HTMLElement>('[data-slot="toaster"]')!;
    expect(root.getAttribute("style")).toContain("--au-toast-inset");
    expect(root.style.color).toBe("red");
    expect(warn).toHaveBeenCalledWith(CLEAR_TAB_BAR_WARNING);
  });

  it("speaks a critical toast once, through the announcer; the toast list holds no live region", async () => {
    stubMatchMedia();
    render(Toaster);
    toast.critical("Disk full");
    await settle();
    await new Promise((r) => setTimeout(r, 200));
    const toaster = document.querySelector('[data-slot="toaster"]')!;
    expect(toaster.querySelectorAll("[data-sonner-toast]").length).toBeGreaterThan(0);
    expect(toaster.querySelectorAll('[aria-live]:not([aria-live="off"])')).toHaveLength(0);
    const speaking = [...document.querySelectorAll('[aria-live]:not([aria-live="off"])')].filter((el) =>
      el.textContent?.includes("Disk full"),
    );
    expect(speaking).toHaveLength(1);
    expect(speaking[0]!.getAttribute("data-slot")).toBe("announcer");
    expect(speaking[0]!.getAttribute("aria-live")).toBe("assertive");
  });

  it("caps the visible toasts at `limit`", async () => {
    stubMatchMedia();
    render(Toaster, { props: { limit: 2 } });
    for (let i = 0; i < 5; i++) toast(`Toast ${i}`);
    await settle();
    expect(document.querySelectorAll('[data-sonner-toast][data-visible="true"]')).toHaveLength(2);
  });
});

/** The rules of the component's stylesheet. */
function stylesheet() {
  const src = readFileSync(resolve(__dirname, "Toaster.svelte"), "utf8");
  const css = src.slice(src.indexOf("<style>"));
  const rules = [...css.matchAll(/((?::global\([^{]+?\)\s*,?\s*)+)\{([^}]*)\}/g)].map((m) => ({
    selectors: [...(m[1] ?? "").matchAll(/:global\(\s*([^]+?)\s*\)\s*(?:,|$)/g)].map((s) => (s[1] ?? "").trim()),
    body: m[2] ?? "",
  }));
  return { css, rules };
}

describe("stylesheet", () => {
  it("stacks on the toast layer, never on a literal", () => {
    const { css } = stylesheet();
    expect(css).toMatch(/z-index: var\(--au-toast-layer, 60\)/);
    expect(css).not.toMatch(/--tabbar-h|--fab-overhang/);
  });

  it("builds the icon on two hooks: size and alignment", () => {
    const { rules } = stylesheet();
    const icon = rules.find((r) => r.body.includes("--au-toast-icon-size"))!;
    expect(icon.body).toMatch(/var\(--au-toast-icon-size, 28px\)/);
    expect(icon.body).toMatch(/align-self: var\(--au-toast-icon-align, center\)/);
  });

  it("insets the close X at the inline end", () => {
    const { rules } = stylesheet();
    const close = rules.find((r) => r.selectors.some((s) => s.endsWith("[data-close-button]")) && r.body.includes("inset-inline-end"))!;
    expect(close.body).toMatch(/left: auto;\s*right: auto;\s*inset-inline-end: 12px;/);
    expect(close.body).toMatch(/transform: none/);
  });

  it("the undo meter uses longhands only, pauses with sonner's timer and hides under reduced motion", () => {
    const { css, rules } = stylesheet();
    const base = rules.find((r) => r.body.includes("animation-name: toast-undo-drain"))!;
    expect(base.body).not.toMatch(/\banimation:/);
    expect(base.selectors[0]).toContain(':not([data-swipe-out="true"])');
    const pause = rules.find((r) => r.body.includes("animation-play-state: paused"))!;
    expect(pause.selectors.some((s) => s.includes('data-expanded="true"'))).toBe(true);
    expect(pause.selectors.some((s) => s.includes("[data-expand-default]:hover"))).toBe(true);
    expect(pause.selectors.some((s) => s.includes("[data-focus-hold]"))).toBe(true);
    const reduced = css.slice(css.indexOf("prefers-reduced-motion: reduce"));
    expect(reduced).toMatch(/background-image: none;\s*animation-name: none;/);
  });
});
