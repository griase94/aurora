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
const { claimInsets, keyboardHeld } = await import("./shell-state.js");

const at = (path: string) => new URL(path, "https://app.example.test");
let shellWidth = 390;
/** The raised action's top edge, relative to the bar's top edge at 0. */
let actionTop = 0;
const observers: Array<() => void> = [];

beforeEach(() => {
  shellWidth = 390;
  actionTop = 0;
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
    const top = this.dataset.testid === "action" ? actionTop : 0;
    return { width: w, height: h, top, left: 0, right: w, bottom: top + h, x: 0, y: top, toJSON() {} } as DOMRect;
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

  it("publishes --tabbar-h and --fab-overhang while the bar shows, 0px otherwise, and removes them on destroy", async () => {
    actionTop = -20;
    const { unmount } = render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(css("--tabbar-h")).toBe("64px");
    expect(css("--fab-overhang")).toBe("20px");
    expect(css("--au-app-shell-inset-bottom")).toBe("84px");
    shellWidth = 1280;
    observers.forEach((fn) => fn());
    flushSync();
    expect(css("--tabbar-h")).toBe("0px");
    expect(css("--fab-overhang")).toBe("0px");
    unmount();
    expect(css("--tabbar-h")).toBe("");
    expect(css("--fab-overhang")).toBe("");
  });

  it("measures --fab-overhang again when the centre action is added or removed after mount", async () => {
    actionTop = -20;
    const { rerender } = render(Host, {
      props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"], withAction: false },
    });
    await tick();
    expect(css("--fab-overhang")).toBe("0px");
    await rerender({ withAction: true });
    flushSync();
    expect(css("--fab-overhang")).toBe("20px");
    await rerender({ withAction: false });
    flushSync();
    expect(css("--fab-overhang")).toBe("0px");
  });

  it("keeps one ResizeObserver while the keyboard state changes", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const built = observers.length;
    const field = document.querySelector<HTMLInputElement>('[data-testid="field"]')!;
    field.focus();
    flushSync();
    expect(document.querySelector('[data-slot="app-shell-bottom-bar"]')!.hasAttribute("data-hidden")).toBe(true);
    field.remove();
    document.dispatchEvent(new FocusEvent("focusin"));
    flushSync();
    expect(observers.length).toBe(built);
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
    expect(css("--tabbar-h")).toBe("0px");
    field.blur();
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    vi.advanceTimersByTime(100);
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(false);
    vi.useRealTimers();
  });

  it("navigation=sidebar with bottomItems on a phone renders no bottom bar and no More", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), navigation: "sidebar", bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(shell().dataset.navigation).toBe("rail");
    expect(shell().hasAttribute("data-bottom")).toBe(false);
    expect(document.querySelector('[data-slot="app-shell-bottom-bar"]')).toBeNull();
    expect(document.querySelector('[data-cell="more"]')).toBeNull();
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
  });

  it("names the drawer dialog apart from the navigation inside it, and More controls the panel", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const more = document.querySelector<HTMLButtonElement>('[data-cell="more"]')!;
    const panel = document.querySelector<HTMLElement>('[data-slot="app-shell-nav-panel"]')!;
    expect(more.getAttribute("aria-controls")).toBe(panel.id);
    more.click();
    flushSync();
    expect(panel.getAttribute("aria-label")).toBe("Navigation menu");
    expect(panel.querySelector("nav")!.getAttribute("aria-label")).toBe("Main");
  });

  it("hands the slot state to the banner, the notice and the bar's action", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    for (const id of ["banner", "notice"])
      expect(document.querySelector(`[data-testid="${id}"]`)!.getAttribute("data-layout")).toBe("topbar");
    expect(document.querySelector('[data-testid="action"]')!.getAttribute("data-layout")).toBe("drawer");
  });

  it("keeps the latest shell's insets when an earlier one is destroyed", () => {
    const root = document.documentElement;
    const a = claimInsets(root);
    const b = claimInsets(root);
    a.publish({ top: 10, bottom: 0, start: 0 });
    b.publish({ top: 20, bottom: 5, start: 7 });
    expect(css("--au-app-shell-inset-top")).toBe("20px");
    a.release();
    expect(css("--au-app-shell-inset-top")).toBe("20px");
    expect(css("--au-app-shell-inset-start")).toBe("7px");
    const c = claimInsets(root);
    c.publish({ top: 30, bottom: 0, start: 0 });
    b.release();
    expect(css("--au-app-shell-inset-top")).toBe("30px");
    c.release();
    expect(css("--au-app-shell-inset-top")).toBe("");
  });

  it("a writer that leaves hands the properties back to the one below it", () => {
    const root = document.documentElement;
    const a = claimInsets(root);
    const b = claimInsets(root);
    a.publish({ top: 10, bottom: 1, start: 2 });
    b.publish({ top: 20, bottom: 5, start: 7 });
    b.release();
    expect(css("--au-app-shell-inset-top")).toBe("10px");
    a.release();
    expect(css("--au-app-shell-inset-top")).toBe("");
  });

  it("recomputes whether a field in main holds the keyboard", () => {
    const main = document.createElement("main");
    const field = document.createElement("input");
    const outside = document.createElement("input");
    main.append(field);
    document.body.append(main, outside);
    expect(keyboardHeld(field, main)).toBe(true);
    expect(keyboardHeld(outside, main)).toBe(false);
    field.remove();
    expect(keyboardHeld(document.body, main)).toBe(false);
    expect(keyboardHeld(null, main)).toBe(false);
    main.remove();
    outside.remove();
  });

  it("clears the hidden bar when the focused field is removed without a focusout", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const bar = document.querySelector<HTMLElement>('[data-slot="app-shell-bottom-bar"]')!;
    const field = document.querySelector<HTMLInputElement>('[data-testid="field"]')!;
    field.focus();
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    field.remove();
    document.dispatchEvent(new FocusEvent("focusin"));
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(false);
  });
});
