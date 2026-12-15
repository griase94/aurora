import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import { ITEMS } from "../bottom-nav/bottom-nav.test.fixtures.js";

const trap = vi.hoisted(() => ({ attach: vi.fn(), destroy: vi.fn() }));
vi.mock("../../../actions/focus-trap.js", () => ({
  focusTrap: (node: HTMLElement) => {
    trap.attach(node);
    return { destroy: trap.destroy };
  },
}));

const { default: Host } = await import("./app-shell.test.svelte");

const at = (path: string) => new URL(path, "https://app.example.test");
let shellWidth = 390;
const observers: Array<() => void> = [];

beforeEach(() => {
  shellWidth = 390;
  trap.attach.mockClear();
  trap.destroy.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private cb: () => void) {
        observers.push(() => this.cb());
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const slot = this.getAttribute("data-slot");
    const w = slot === "app-shell" ? shellWidth : slot === "app-shell-nav-panel" ? 96 : 0;
    const h = slot === "app-shell-topbar" ? 56 : slot === "app-shell-bottom-bar" ? 64 : 0;
    return { width: w, height: h, top: 0, left: 0, right: w, bottom: h, x: 0, y: 0, toJSON() {} } as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  observers.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const shell = () => document.querySelector<HTMLElement>('[data-slot="app-shell"]')!;
const css = (name: string) => document.documentElement.style.getPropertyValue(name);

describe("AppShell in the browser", () => {
  it("measures its width into the mode and the slot state", async () => {
    shellWidth = 420;
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(shell().dataset.navigation).toBe("bottom");
    expect(document.querySelector('[data-testid="actions"]')!.getAttribute("data-max")).toBe("2");
    expect(document.querySelector('[data-testid="search"]')!.getAttribute("data-icon-only")).toBe("true");
    shellWidth = 380;
    observers.forEach((fn) => fn());
    flushSync();
    expect(document.querySelector('[data-testid="actions"]')!.getAttribute("data-max")).toBe("1");
    shellWidth = 900;
    observers.forEach((fn) => fn());
    flushSync();
    expect(shell().dataset.navigation).toBe("rail");
    expect(document.querySelector('[data-testid="foot"]')!.getAttribute("data-layout")).toBe("rail");
    shellWidth = 1280;
    observers.forEach((fn) => fn());
    flushSync();
    expect(shell().dataset.navigation).toBe("sidebar");
  });

  it("writes the insets to html and removes them on destroy", async () => {
    const { unmount } = render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(css("--au-app-shell-inset-top")).toBe("56px");
    expect(css("--au-app-shell-inset-bottom")).toBe("64px");
    expect(css("--au-app-shell-inset-start")).toBe("0px");
    shellWidth = 900;
    observers.forEach((fn) => fn());
    flushSync();
    expect(css("--au-app-shell-inset-start")).toBe("96px");
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
    unmount();
    expect(css("--au-app-shell-inset-top")).toBe("");
    expect(css("--au-app-shell-inset-start")).toBe("");
  });

  it("with scroll=main the bar is in flow and publishes no bottom inset", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"], scroll: "main" } });
    await tick();
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
  });

  it("opens the drawer from More: a modal dialog, the rest inert, the trap attached only while open", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const panel = document.querySelector<HTMLElement>('[data-slot="app-shell-nav-panel"]')!;
    expect(panel.getAttribute("role")).toBeNull();
    expect(trap.attach).not.toHaveBeenCalled();
    document.querySelector<HTMLButtonElement>('[data-cell="more"]')!.click();
    flushSync();
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(panel.getAttribute("aria-modal")).toBe("true");
    expect(shell().dataset.drawer).toBe("open");
    expect(trap.attach).toHaveBeenCalledWith(panel);
    for (const slot of ["app-shell-column", "app-shell-bottom-bar"])
      expect(document.querySelector(`[data-slot="${slot}"]`)!.hasAttribute("inert")).toBe(true);
    expect(document.querySelector('[data-testid="foot"]')!.getAttribute("data-layout")).toBe("drawer");
    panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    flushSync();
    expect(shell().dataset.drawer).toBe("closed");
    expect(trap.destroy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-slot="app-shell-column"]')!.hasAttribute("inert")).toBe(false);
  });

  it("closes the drawer on a scrim click", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), navOpen: true } });
    await tick();
    expect(shell().dataset.navigation).toBe("drawer");
    expect(shell().dataset.drawer).toBe("open");
    document.querySelector<HTMLElement>('[data-slot="app-shell-scrim"]')!.click();
    flushSync();
    expect(shell().dataset.drawer).toBe("closed");
  });

  it("hides the bottom bar while a field in main has focus under a coarse pointer", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await vi.runOnlyPendingTimersAsync();
    const bar = document.querySelector<HTMLElement>('[data-slot="app-shell-bottom-bar"]')!;
    const field = document.querySelector<HTMLInputElement>('[data-testid="field"]')!;
    field.focus();
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    expect(bar.hasAttribute("inert")).toBe(true);
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
    field.blur();
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    vi.advanceTimersByTime(100);
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(false);
    vi.useRealTimers();
  });
});
