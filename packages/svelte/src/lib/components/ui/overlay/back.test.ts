/**
 * The Back controller: a CloseWatcher per open cycle where the API exists
 * (stubbed here), re-armed after a refusal; a history entry through the
 * Aurora router when `historyEntry` is set; one dismissal per open cycle.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync } from "svelte";
import { memoryRouter } from "../_shared/aurora-router.js";
import { createOverlayBack } from "./back.svelte.js";
import type { OverlayDismissReason } from "./types.js";

/** A CloseWatcher stand-in: `back()` fires the newest live watcher's close. */
class FakeWatcher {
  static live: FakeWatcher[] = [];
  static created = 0;
  onclose: ((e: Event) => void) | null = null;
  constructor() {
    FakeWatcher.live.push(this);
    FakeWatcher.created++;
  }
  destroy() {
    FakeWatcher.live = FakeWatcher.live.filter((w) => w !== this);
  }
  static back() {
    const w = FakeWatcher.live.at(-1);
    if (!w) return false;
    w.destroy(); // a watcher is spent once it closes
    w.onclose?.(new Event("close"));
    return true;
  }
}

function stubWatcher() {
  FakeWatcher.live = [];
  FakeWatcher.created = 0;
  vi.stubGlobal("CloseWatcher", FakeWatcher);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("closeOnBack (CloseWatcher)", () => {
  it("arms a watcher on start and dismisses with reason back", () => {
    stubWatcher();
    const reasons: OverlayDismissReason[] = [];
    const back = createOverlayBack({ router: memoryRouter(), onDismiss: (d) => void reasons.push(d.reason) });
    back.start();
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.back();
    expect(reasons).toEqual(["back"]);
    back.end();
    expect(FakeWatcher.live).toHaveLength(0);
  });

  it("re-arms after a refusal, and a later Back still dismisses", () => {
    stubWatcher();
    let allow = false;
    const onDismiss = vi.fn(() => allow);
    const back = createOverlayBack({ router: memoryRouter(), onDismiss });
    back.start();
    FakeWatcher.back();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(FakeWatcher.live).toHaveLength(1); // re-armed
    expect(back.open).toBe(true);
    allow = true;
    FakeWatcher.back();
    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(FakeWatcher.live).toHaveLength(0);
  });

  it("re-arms on request after a prevented Esc", () => {
    stubWatcher();
    const back = createOverlayBack({ router: memoryRouter(), onDismiss: () => {} });
    back.start();
    FakeWatcher.live[0]!.destroy();
    back.rearm();
    expect(FakeWatcher.live).toHaveLength(1);
    back.destroy();
  });

  it("creates no watcher with closeOnBack false, or where the API is missing", () => {
    stubWatcher();
    const off = createOverlayBack({ router: memoryRouter(), closeOnBack: false, onDismiss: () => {} });
    off.start();
    expect(FakeWatcher.created).toBe(0);
    vi.unstubAllGlobals();
    const missing = createOverlayBack({ router: memoryRouter(), onDismiss: () => {} });
    expect(() => missing.start()).not.toThrow();
  });

  it("dismisses once per open cycle: the first reason wins", () => {
    stubWatcher();
    const reasons: OverlayDismissReason[] = [];
    const back = createOverlayBack({ router: memoryRouter(), onDismiss: (d) => void reasons.push(d.reason) });
    back.start();
    expect(back.dismiss("escape")).toBe(true);
    expect(back.dismiss("drag")).toBe(false);
    expect(FakeWatcher.back()).toBe(false); // the watcher went with the first dismissal
    expect(reasons).toEqual(["escape"]);
    back.end();
    // a new cycle dismisses again
    back.start();
    expect(back.dismiss("outside")).toBe(true);
    expect(reasons).toEqual(["escape", "outside"]);
  });

  it("does not dismiss before start or after end", () => {
    const onDismiss = vi.fn();
    const back = createOverlayBack({ router: memoryRouter(), onDismiss });
    expect(back.dismiss("escape")).toBe(false);
    back.start();
    back.end();
    expect(back.dismiss("escape")).toBe(false);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe("historyEntry (the Aurora router)", () => {
  it("pushes its key on open and creates no CloseWatcher", () => {
    stubWatcher();
    const router = memoryRouter();
    const back = createOverlayBack({ router, historyEntry: "filters", onDismiss: () => {} });
    back.start();
    expect(router.calls).toEqual([{ kind: "pushState", href: "", state: { filters: true } }]);
    expect(FakeWatcher.created).toBe(0);
    back.destroy();
  });

  it("a dismissal replaces the state when the entry cannot be popped (memory router)", () => {
    const router = memoryRouter();
    const back = vi.spyOn(history, "back");
    const ctl = createOverlayBack({ router, historyEntry: "filters", onDismiss: () => {} });
    ctl.start();
    expect(ctl.dismiss("close-button")).toBe(true);
    expect(back).not.toHaveBeenCalled();
    expect(router.calls.at(-1)).toEqual({ kind: "replaceState", href: "", state: { filters: undefined } });
    // a second reason neither dismisses nor pops again
    expect(ctl.dismiss("escape")).toBe(false);
    ctl.end();
    expect(router.calls).toHaveLength(2);
    ctl.destroy();
  });

  it("goes Back only when the top entry is the one it pushed", () => {
    const router = memoryRouter();
    let index = 0;
    let shallow = false;
    router.historyIndex = () => index;
    router.hasShallowEntry = () => shallow;
    const push = router.pushState;
    router.pushState = (href, state) => {
      push(href, state);
      index++;
      shallow = true;
    };
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    const ctl = createOverlayBack({ router, historyEntry: "more", onDismiss: () => {} });
    ctl.start();
    ctl.dismiss("escape");
    expect(back).toHaveBeenCalledTimes(1);
    ctl.end();

    // another entry went on top meanwhile: replace, never Back
    back.mockClear();
    ctl.start();
    index++;
    ctl.dismiss("escape");
    expect(back).not.toHaveBeenCalled();
    ctl.destroy();
  });

  it("Back over its entry dismisses with reason back, and a refusal puts the entry back", () => {
    const router = memoryRouter();
    let allow = false;
    const reasons: OverlayDismissReason[] = [];
    const ctl = createOverlayBack({
      router,
      historyEntry: "more",
      onDismiss: (d) => {
        reasons.push(d.reason);
        return allow;
      },
    });
    ctl.start();
    flushSync();
    // the browser's Back: the entry's state is gone
    router.replaceState("", {});
    flushSync();
    expect(reasons).toEqual(["back"]);
    expect(router.state).toEqual({ more: true }); // re-pushed after the refusal
    allow = true;
    router.replaceState("", {});
    flushSync();
    expect(reasons).toEqual(["back", "back"]);
    const writes = router.calls.length;
    ctl.end();
    expect(router.calls).toHaveLength(writes); // nothing left to pop
    ctl.destroy();
  });

  it("restores: the entry present on mount or after Forward reopens the surface", () => {
    const router = memoryRouter();
    router.pushState("", { more: true });
    const onRestore = vi.fn();
    const ctl = createOverlayBack({ router, historyEntry: "more", onDismiss: () => {}, onRestore });
    expect(ctl.restored()).toBe(true);
    flushSync();
    expect(onRestore).toHaveBeenCalledTimes(1);
    ctl.start();
    // already ours: no second push
    expect(router.calls.filter((c) => c.kind === "pushState")).toHaveLength(1);
    ctl.destroy();
  });
});

describe("a nested pair with mixed Back mechanisms", () => {
  // The open cycles are module state: start from a fresh module, free of the
  // cycles the tests above leave open.
  let createOverlayBack: typeof import("./back.svelte.js").createOverlayBack;
  beforeEach(async () => {
    vi.resetModules();
    ({ createOverlayBack } = await import("./back.svelte.js"));
  });

  it("a parent's CloseWatcher is disarmed while a child owns a history entry, and re-armed after", () => {
    stubWatcher();
    const router = memoryRouter();
    const parentReasons: OverlayDismissReason[] = [];
    const parent = createOverlayBack({ router, onDismiss: (d) => void parentReasons.push(d.reason) });
    const child = createOverlayBack({ router, historyEntry: "edit", onDismiss: () => {} });
    parent.start();
    expect(FakeWatcher.live).toHaveLength(1);
    child.start();
    // Back must reach the child's entry, not the parent's watcher.
    expect(FakeWatcher.live).toHaveLength(0);
    expect(FakeWatcher.back()).toBe(false);
    expect(parentReasons).toEqual([]);
    child.dismiss("escape");
    child.end();
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.back();
    expect(parentReasons).toEqual(["back"]);
    parent.destroy();
    child.destroy();
  });

  it("re-arms below in stack order, so the top watcher still gets Back first", () => {
    stubWatcher();
    const router = memoryRouter();
    const order: string[] = [];
    const bottom = createOverlayBack({ router, onDismiss: () => void order.push("bottom") });
    const middle = createOverlayBack({ router, historyEntry: "m", onDismiss: () => {} });
    const top = createOverlayBack({ router, onDismiss: () => void order.push("top") });
    bottom.start();
    middle.start();
    top.start();
    expect(FakeWatcher.live).toHaveLength(1); // the top's only
    middle.end();
    expect(FakeWatcher.live).toHaveLength(2);
    FakeWatcher.back();
    expect(order).toEqual(["top"]);
    for (const c of [bottom, middle, top]) c.destroy();
  });
});
