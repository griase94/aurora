/**
 * The Back controller: a CloseWatcher per open cycle where the API exists
 * (stubbed here), re-armed after a refusal; a history entry through the
 * Aurora router when `historyEntry` is set; one dismissal per open cycle.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync } from "svelte";
import { memoryRouter } from "../_shared/aurora-router.js";
import { createOverlayBack as create, type OverlayBack } from "./back.svelte.js";
import { leaveSurface, popEntry } from "./traversal.js";
import type { OverlayDismissReason } from "./types.js";

/** The surfaces of a test, destroyed after it: one left open would take part in the next test's Back. The suites that load the module anew see to their own. */
const made: OverlayBack[] = [];
const createOverlayBack: typeof create = (options) => {
  const back = create(options);
  made.push(back);
  return back;
};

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

/**
 * A router whose entries sit in browser history. `history.back()` is queued:
 * `land()` applies it, `cancel()` drops it as a host's navigation guard does.
 */
function historyLikeRouter() {
  const router = memoryRouter();
  const stack: Record<string, unknown>[] = [{}];
  let index = 0;
  let queued = 0;
  const push = router.pushState;
  router.pushState = (href, state) => {
    push(href, state);
    stack.splice(++index, Infinity, state);
  };
  router.historyIndex = () => index;
  router.hasShallowEntry = () => index > 0;
  const back = vi.spyOn(history, "back").mockImplementation(() => void queued++);
  /** The browser goes one entry back (the person's Back). */
  const goBack = (react = true) => {
    index = Math.max(0, index - 1);
    router.replaceState("", stack[index]!);
    if (react) flushSync();
  };
  return {
    router,
    back,
    goBack,
    index: () => index,
    land: (react = true) => {
      for (; queued > 0; queued--) goBack(react);
    },
    cancel: () => void (queued = 0),
  };
}

function stubWatcher() {
  FakeWatcher.live = [];
  FakeWatcher.created = 0;
  vi.stubGlobal("CloseWatcher", FakeWatcher);
}

afterEach(async () => {
  vi.useRealTimers();
  for (const back of made.splice(0)) back.destroy();
  // A Back ends with the next task: let it, so it arms nothing in a later test.
  await new Promise((r) => setTimeout(r));
  vi.restoreAllMocks();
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
    const { router } = historyLikeRouter();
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

describe("historyEntry: the traversal of a dismissal", () => {
  function setup() {
    const h = historyLikeRouter();
    const reasons: OverlayDismissReason[] = [];
    const ctl = createOverlayBack({
      router: h.router,
      historyEntry: "edit",
      onDismiss: (d) => void reasons.push(d.reason),
    });
    /** Dismiss and end the cycle, as a surface does. */
    const close = (reason: OverlayDismissReason) => {
      ctl.dismiss(reason);
      ctl.end();
      flushSync();
    };
    ctl.start();
    flushSync();
    return { ...h, ctl, reasons, close };
  }

  it("cancelled by the host: the reopened surface owns the entry that stayed, and Back closes it", () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    const { ctl, reasons, close, cancel, goBack, index } = setup();
    close("escape");
    cancel();
    vi.advanceTimersByTime(5000);
    ctl.start();
    flushSync();
    expect(index()).toBe(1); // no second entry
    goBack();
    expect(reasons).toEqual(["escape", "back"]);
    ctl.end();
    ctl.destroy();
  });

  it("cancelled by the host: the next dismissal pops again", () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    const { ctl, close, cancel, back, land, index } = setup();
    close("escape");
    cancel();
    vi.advanceTimersByTime(5000);
    ctl.start();
    flushSync();
    close("escape");
    expect(back).toHaveBeenCalledTimes(2);
    land();
    expect(index()).toBe(0);
    ctl.destroy();
  });

  it("reopened before it lands: the surface stays, gets its entry back, and Back closes it", () => {
    const { router, ctl, reasons, close, land, goBack, index } = setup();
    close("escape");
    ctl.start();
    flushSync();
    land();
    expect(ctl.open).toBe(true);
    expect(reasons).toEqual(["escape"]);
    expect(router.state).toEqual({ edit: true });
    expect(index()).toBe(1);
    goBack();
    expect(reasons).toEqual(["escape", "back"]);
    ctl.end();
    ctl.destroy();
  });

  it("reopened and dismissed again before it lands: history is popped once", () => {
    const { router, ctl, close, land, back, index } = setup();
    close("escape");
    ctl.start();
    flushSync();
    close("close-button");
    expect(back).toHaveBeenCalledTimes(1);
    land();
    expect(index()).toBe(0);
    expect(router.state).toEqual({});
    ctl.destroy();
  });

  it("reopened after it landed, before anything reacted: Back closes it", () => {
    const { ctl, reasons, land, goBack } = setup();
    ctl.dismiss("escape");
    ctl.end();
    land(false);
    ctl.start();
    flushSync();
    goBack();
    expect(reasons).toEqual(["escape", "back"]);
    ctl.destroy();
  });

  it("unmounted before it lands: the entry is left once and nothing reopens", () => {
    const h = historyLikeRouter();
    const onRestore = vi.fn();
    const ctl = createOverlayBack({ router: h.router, historyEntry: "edit", onDismiss: () => {}, onRestore });
    ctl.start();
    flushSync();
    ctl.dismiss("escape");
    ctl.end();
    ctl.destroy();
    h.land();
    expect(h.back).toHaveBeenCalledTimes(1);
    expect(h.index()).toBe(0);
    expect(h.router.state).toEqual({});
    expect(onRestore).not.toHaveBeenCalled();
  });
});

describe("historyEntry: a parent and a child that each own an entry", () => {
  function pair() {
    const h = historyLikeRouter();
    const onRestore = vi.fn();
    const own = (historyEntry: string) =>
      createOverlayBack({ router: h.router, historyEntry, onDismiss: () => {}, onRestore });
    const parent = own("edit");
    const child = own("discard");
    parent.start();
    flushSync();
    child.start();
    flushSync();
    expect(h.index()).toBe(2);
    return { ...h, onRestore, parent, child };
  }
  type Pair = ReturnType<typeof pair>;

  const orders: [string, (p: Pair) => void][] = [
    ["the child ends first", ({ parent, child }) => (child.end(), parent.end())],
    ["the parent ends first", ({ parent, child }) => (parent.end(), child.end())],
    [
      "only the parent is dismissed and unmounts the child",
      ({ parent, child }) => {
        parent.dismiss("escape");
        parent.end();
        flushSync();
        child.end();
        child.destroy();
      },
    ],
  ];
  it.each(orders)("closing together, %s: both entries are left and neither reopens", (_name, close) => {
    const p = pair();
    close(p);
    flushSync();
    p.land();
    expect(p.index()).toBe(0);
    expect(p.router.state).toEqual({});
    expect(p.back).toHaveBeenCalledTimes(2);
    expect(p.onRestore).not.toHaveBeenCalled();
    p.parent.destroy();
    p.child.destroy();
  });

  it("both restored on the child's entry: one Back closes the child only, the next one the parent", () => {
    const h = historyLikeRouter();
    h.router.pushState("", { edit: true });
    h.router.pushState("", { edit: true, discard: true });
    const closed: string[] = [];
    const [parent, child] = ["edit", "discard"].map((historyEntry) =>
      createOverlayBack({
        router: h.router,
        historyEntry,
        onDismiss: () => void closed.push(historyEntry),
        onRestore: () => {},
      }),
    );
    parent!.start();
    child!.start();
    flushSync();
    h.goBack();
    expect(closed).toEqual(["discard"]);
    child!.end();
    h.goBack();
    expect(closed).toEqual(["discard", "edit"]);
    parent!.end();
    h.land();
    expect(h.index()).toBe(0);
    expect(h.back).not.toHaveBeenCalled();
  });

  it("only the child closes: the parent keeps its entry and stays open", () => {
    const p = pair();
    p.child.dismiss("escape");
    p.child.end();
    flushSync();
    p.land();
    expect(p.index()).toBe(1);
    expect(p.router.state).toEqual({ edit: true });
    expect(p.parent.open).toBe(true);
    expect(p.back).toHaveBeenCalledTimes(1);
    p.parent.destroy();
    p.child.destroy();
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
    const { router } = historyLikeRouter();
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

  it("a child on an entry its caller pushed (a calendar): Back is that entry's, then the parent's", () => {
    stubWatcher();
    const { router, goBack } = historyLikeRouter();
    // The page had an entry before either opened.
    router.pushState("", { details: true });
    const parentReasons: OverlayDismissReason[] = [];
    const parent = createOverlayBack({ router, onDismiss: (d) => void parentReasons.push(d.reason) });
    const child = createOverlayBack({ router, closeOnBack: false, onDismiss: () => {} });
    parent.start();
    router.pushState("", { ...router.state, calendar: true });
    child.start();
    expect(FakeWatcher.live).toHaveLength(0);
    // The browser leaves the entry, and the caller closes the child.
    goBack();
    child.end();
    expect(parentReasons).toEqual([]);
    expect(router.state).toEqual({ details: true });
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.back();
    expect(parentReasons).toEqual(["back"]);
    parent.destroy();
    child.destroy();
  });

  it("a parent that opened while a Back was on its way counts from where that lands", () => {
    stubWatcher();
    const { router, goBack } = historyLikeRouter();
    // A row of a sheet: the sheet's entry is popped, and the row opens a dialog before that has landed.
    router.pushState("", { more: true });
    const parent = createOverlayBack({ router, onDismiss: () => {} });
    parent.start();
    goBack();
    window.dispatchEvent(new PopStateEvent("popstate"));
    router.pushState("", { calendar: true });
    const child = createOverlayBack({ router, closeOnBack: false, onDismiss: () => {} });
    child.start();
    expect(FakeWatcher.live).toHaveLength(0);
    child.end();
    expect(FakeWatcher.live).toHaveLength(1);
    parent.destroy();
    child.destroy();
  });

  it("a child that opened while a Back was on its way gives it back to the parent once that lands", () => {
    stubWatcher();
    const { router, goBack } = historyLikeRouter();
    const parentReasons: OverlayDismissReason[] = [];
    const parent = createOverlayBack({ router, onDismiss: (d) => void parentReasons.push(d.reason) });
    parent.start();
    // A sheet over the parent is closed, and what it opens comes before its entry is left.
    router.pushState("", { more: true });
    const child = createOverlayBack({ router, closeOnBack: false, onDismiss: () => {} });
    child.start();
    expect(FakeWatcher.live).toHaveLength(0);
    goBack();
    window.dispatchEvent(new PopStateEvent("popstate"));
    // No entry is left above the parent: Back is its own again.
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.back();
    expect(parentReasons).toEqual(["back"]);
    child.destroy();
    parent.destroy();
  });

  it("a child that takes no Back and has no entry leaves the parent its own", () => {
    stubWatcher();
    const { router } = historyLikeRouter();
    router.pushState("", { details: true });
    const parent = createOverlayBack({ router, onDismiss: () => {} });
    const child = createOverlayBack({ router, closeOnBack: false, onDismiss: () => {} });
    parent.start();
    child.start();
    expect(FakeWatcher.live).toHaveLength(1);
    expect(FakeWatcher.created).toBe(1);
    parent.destroy();
    child.destroy();
  });

  it("re-arms below in stack order, so the top watcher still gets Back first", () => {
    stubWatcher();
    const { router } = historyLikeRouter();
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

  it("a memory-only router: the child takes Back through a CloseWatcher, the parent keeps its own", () => {
    stubWatcher();
    const router = memoryRouter();
    const order: string[] = [];
    let allow = false;
    const parent = createOverlayBack({ router, onDismiss: () => void order.push("parent") });
    const child = createOverlayBack({
      router,
      historyEntry: "edit",
      onDismiss: () => {
        order.push("child");
        return allow;
      },
    });
    parent.start();
    child.start();
    flushSync();
    expect(FakeWatcher.live).toHaveLength(2);
    FakeWatcher.back(); // refused
    flushSync();
    expect(router.state).toEqual({ edit: true });
    expect(FakeWatcher.live).toHaveLength(2);
    allow = true;
    FakeWatcher.back();
    child.end();
    flushSync();
    expect(order).toEqual(["child", "child"]);
    expect(router.state.edit).toBeUndefined();
    expect(FakeWatcher.live).toHaveLength(1);
    parent.destroy();
    child.destroy();
  });
});

describe("CloseWatchers Chromium groups", () => {
  let createOverlayBack: typeof import("./back.svelte.js").createOverlayBack;
  beforeEach(async () => {
    vi.resetModules();
    ({ createOverlayBack } = await import("./back.svelte.js"));
  });

  /** One Back closes every live watcher, newest first: they were armed without a user activation. */
  const groupedBack = () => {
    for (const w of [...FakeWatcher.live].reverse()) {
      w.destroy();
      w.onclose?.(new Event("close"));
    }
  };
  const nextTask = () => new Promise((r) => setTimeout(r));

  it("one Back closes the top layer only, and the next one the layer below", async () => {
    stubWatcher();
    const order: string[] = [];
    const router = memoryRouter();
    const parent = createOverlayBack({ router, onDismiss: () => void order.push("parent") });
    const child = createOverlayBack({ router, onDismiss: () => void order.push("child") });
    parent.start();
    child.start();
    groupedBack();
    child.end();
    expect(order).toEqual(["child"]);
    await nextTask();
    expect(FakeWatcher.live).toHaveLength(1);
    groupedBack();
    expect(order).toEqual(["child", "parent"]);
    parent.destroy();
    child.destroy();
  });

  it("a refused Back keeps every layer, armed again in stack order", async () => {
    stubWatcher();
    const order: string[] = [];
    const router = memoryRouter();
    const parent = createOverlayBack({ router, onDismiss: () => void order.push("parent") });
    const child = createOverlayBack({
      router,
      onDismiss: () => {
        order.push("child");
        return false;
      },
    });
    parent.start();
    child.start();
    groupedBack();
    await nextTask();
    expect(FakeWatcher.live).toHaveLength(2);
    FakeWatcher.back();
    expect(order).toEqual(["child", "child"]);
    parent.destroy();
    child.destroy();
  });
});

describe("historyEntry: a navigation that starts from the surface", () => {
  function setup(onRestore?: () => void) {
    const h = historyLikeRouter();
    const ctl = createOverlayBack({ router: h.router, historyEntry: "menu", onDismiss: () => {}, onRestore });
    ctl.start();
    flushSync();
    return { ...h, ctl };
  }

  it("afterBack waits until the Back of the dismissal has landed", async () => {
    const { ctl, land, index } = setup();
    const at: number[] = [];
    ctl.dismiss("back");
    ctl.afterBack(() => at.push(index()));
    expect(at).toEqual([]);
    land();
    window.dispatchEvent(new PopStateEvent("popstate"));
    await vi.waitFor(() => expect(at).toEqual([0]));
    window.dispatchEvent(new PopStateEvent("popstate"));
    await new Promise((r) => setTimeout(r));
    expect(at).toEqual([0]);
  });

  /** The queued Back lands, and the browser tells of it. */
  const arrive = (land: () => void) => {
    land();
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  it("a link out of it goes over its entry first, which closes it, and then opens the page", async () => {
    const h = historyLikeRouter();
    const onDismiss = vi.fn();
    const ctl = createOverlayBack({ router: h.router, historyEntry: "menu", onDismiss });
    ctl.start();
    flushSync();
    leaveSurface(h.router, "/next");
    expect(h.back).toHaveBeenCalledTimes(1);
    expect(h.router.calls.some((c) => c.kind === "goto")).toBe(false);
    arrive(h.land);
    await vi.waitFor(() => expect(h.router.calls.at(-1)).toEqual({ kind: "goto", href: "/next", options: {} }));
    expect(h.index()).toBe(0);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "back" });
  });

  it.each([
    ["the close comes first", ["close", "leave"]],
    ["the link comes first", ["leave", "close"]],
  ] as const)("closed and left in one step it goes over one entry only: %s", async (_name, steps) => {
    const { ctl, router, back, land, index } = setup();
    router.pushState = () => expect.unreachable();
    for (const step of steps) {
      if (step === "close") ctl.end();
      else leaveSurface(router, "/next");
    }
    expect(back).toHaveBeenCalledTimes(1);
    arrive(land);
    await vi.waitFor(() => expect(router.url.pathname).toBe("/next"));
    expect(index()).toBe(0);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("a link waits for each Back: after a reload the close goes over two entries", async () => {
    const { router, back, index } = reloaded(() => {});
    const gone = vi.spyOn(router, "goto");
    back.mockImplementation(() => void setTimeout(step, 20));
    const step = () => {
      router.historyIndex = () => at;
      at--;
      router.replaceState("", at > 0 ? { menu: true } : {});
      window.dispatchEvent(new PopStateEvent("popstate"));
      flushSync();
    };
    let at = index();
    expect(at).toBe(2);
    leaveSurface(router, "/next");
    await vi.waitFor(() => expect(gone).toHaveBeenCalledTimes(1));
    expect(at).toBe(0);
    expect(back).toHaveBeenCalledTimes(2);
  });

  it("a link after a Back the app's own sheet has asked for goes over nothing more", async () => {
    const { router, back, land, index } = historyLikeRouter();
    router.pushState("", { flag: true });
    popEntry(router);
    leaveSurface(router, "/next");
    expect(back).toHaveBeenCalledTimes(1);
    arrive(land);
    await vi.waitFor(() => expect(router.url.pathname).toBe("/next"));
    expect(index()).toBe(0);
  });

  it("a surface that refuses to close is left all the same, without a new entry", async () => {
    const h = historyLikeRouter();
    const ctl = createOverlayBack({ router: h.router, historyEntry: "menu", onDismiss: () => false });
    ctl.start();
    flushSync();
    leaveSurface(h.router, "/next");
    arrive(h.land);
    await vi.waitFor(() => expect(h.router.url.pathname).toBe("/next"));
    expect(h.index()).toBe(0);
    expect(h.router.state).toEqual({});
  });

  it("pressed twice, the last link opens, once", async () => {
    const { router, back, land } = setup();
    const gone = vi.spyOn(router, "goto");
    leaveSurface(router, "/one");
    leaveSurface(router, "/two");
    arrive(land);
    await vi.waitFor(() => expect(gone).toHaveBeenCalledExactlyOnceWith("/two"));
    await new Promise((r) => setTimeout(r));
    expect(gone).toHaveBeenCalledTimes(1);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("pressed again just as the Back lands, it does not go Back off the page", async () => {
    const { router, back, land, index } = setup();
    leaveSurface(router, "/one");
    arrive(land);
    leaveSurface(router, "/two");
    await vi.waitFor(() => expect(router.url.pathname).toBe("/two"));
    expect(back).toHaveBeenCalledTimes(1);
    expect(index()).toBe(0);
  });

  it("a link never goes Back over the page's own entry, whatever state that carries", () => {
    const { router, back } = historyLikeRouter();
    // A page that has called `replaceState` with state: its router reports a shallow entry there too.
    router.replaceState("", { step: 2 });
    router.hasShallowEntry = () => Object.keys(router.state).length > 0;
    const plain = createOverlayBack({ router, onDismiss: () => {} });
    plain.start();
    leaveSurface(router, "/next");
    expect(router.url.pathname).toBe("/next");
    expect(back).not.toHaveBeenCalled();
  });

  it("an entry the app pushed stays, unless the caller says that it is its own", async () => {
    const { router, back, land } = historyLikeRouter();
    router.pushState("", { flag: true });
    leaveSurface(router, "/next");
    expect(router.url.pathname).toBe("/next");
    expect(back).not.toHaveBeenCalled();
    leaveSurface(router, "/own", true);
    expect(back).toHaveBeenCalledTimes(1);
    arrive(land);
    await vi.waitFor(() => expect(router.url.pathname).toBe("/own"));
  });

  it("over a second surface a link goes over the upper one's entry alone", async () => {
    const { router, back, land, index } = historyLikeRouter();
    const lower = vi.fn();
    const upper = vi.fn();
    const sheet = createOverlayBack({ router, historyEntry: "sheet", onDismiss: lower });
    const dialog = createOverlayBack({ router, historyEntry: "dialog", onDismiss: upper });
    sheet.start();
    dialog.start();
    flushSync();
    leaveSurface(router, "/next");
    arrive(land);
    await vi.waitFor(() => expect(router.url.pathname).toBe("/next"));
    expect(back).toHaveBeenCalledTimes(1);
    expect(index()).toBe(1);
    expect(upper).toHaveBeenCalledExactlyOnceWith({ reason: "back" });
    expect(lower).not.toHaveBeenCalled();
  });

  it("a link opens the page at once where no entry lies on top", () => {
    const { router, back } = historyLikeRouter();
    leaveSurface(router, "/next");
    expect(router.url.pathname).toBe("/next");
    const memory = memoryRouter();
    memory.pushState("", { menu: true });
    leaveSurface(memory, "/next");
    expect(memory.url.pathname).toBe("/next");
    expect(back).not.toHaveBeenCalled();
  });

  it("mounted anew while the Back of its close is under way it stays closed", () => {
    const { ctl, router, back, land, goBack } = setup();
    ctl.end();
    ctl.destroy();
    const onRestore = vi.fn();
    const onDismiss = vi.fn();
    const anew = createOverlayBack({ router, historyEntry: "menu", onDismiss, onRestore });
    flushSync();
    expect(anew.restored()).toBe(false);
    land();
    expect(onRestore).not.toHaveBeenCalled();
    // And it works as any other afterwards.
    anew.start();
    flushSync();
    goBack();
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "back" });
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("another surface mounted meanwhile still finds its own entry", () => {
    const { ctl, router } = setup();
    router.replaceState("", { menu: true, page: true });
    ctl.end();
    const other = createOverlayBack({ router, historyEntry: "page", onDismiss: () => {} });
    expect(other.restored()).toBe(true);
  });

  /** Reloaded with the surface open: the browser's entry holds the key, the router starts without it. */
  function reloaded(onDismiss: () => boolean | void, onRestore?: () => void, times = 1) {
    const h = historyLikeRouter();
    for (let i = 0; i < times; i++) {
      h.router.pushState("", { menu: true });
      h.router.replaceState("", {});
    }
    const ctl = createOverlayBack({ router: h.router, historyEntry: "menu", onDismiss, onRestore });
    ctl.start();
    flushSync();
    return { ...h, ctl };
  }

  it.each([
    ["a surface that reopens", true],
    ["one that does not", false],
  ])("after a reload Back closes %s and goes over the entry from before it", (_name, restores) => {
    const onDismiss = vi.fn();
    const onRestore = vi.fn();
    const { ctl, goBack, land, index, back } = reloaded(onDismiss, restores ? onRestore : undefined);
    expect(index()).toBe(2);
    goBack();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    ctl.end();
    expect(back).toHaveBeenCalledTimes(1);
    land();
    expect(index()).toBe(0);
    expect(back).toHaveBeenCalledTimes(1);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it("after several reloads one Back goes over every entry they left", () => {
    const onDismiss = vi.fn();
    const onRestore = vi.fn();
    const { ctl, goBack, land, index } = reloaded(onDismiss, onRestore, 3);
    expect(index()).toBe(4);
    goBack();
    ctl.end();
    land();
    expect(index()).toBe(0);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it("after a reload a refused Back gives the surface its entry again", () => {
    const { goBack, index, back } = reloaded(() => false);
    goBack();
    expect(index()).toBe(2);
    expect(back).not.toHaveBeenCalled();
  });

  it("afterBack runs at once without a Back under way, and in the end where a host cancelled it", async () => {
    const { ctl, cancel } = setup();
    const next = vi.fn();
    ctl.afterBack(next);
    expect(next).toHaveBeenCalledTimes(1);
    ctl.dismiss("back");
    cancel();
    ctl.afterBack(next);
    expect(next).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(next).toHaveBeenCalledTimes(2), { timeout: 2000 });
  });

  it.each([
    ["with onRestore Back from a page opened from code finds the surface again", true, 1],
    ["without it Back goes over the entry", false, 0],
  ] as const)("%s", (_name, restores, at) => {
    const onRestore = vi.fn();
    const { router, ctl, goBack, land, index } = setup(restores ? onRestore : undefined);
    router.pushState("/next", {});
    flushSync();
    ctl.end();
    goBack();
    land();
    expect(onRestore).toHaveBeenCalledTimes(restores ? 1 : 0);
    expect(index()).toBe(at);
  });
});
