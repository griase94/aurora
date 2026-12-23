/**
 * The dismissal every modal Content shares, driven through Dialog and Sheet:
 * a controlled `open` that stays true refuses every gesture inside the guard
 * (the surface stays, the refuse motion plays, nothing is announced, the next
 * attempt reports again, Back stays armed), and an accepted close calls
 * `onOpenChange` exactly once.
 */
import { render, cleanup, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, type Component } from "svelte";
import type { Dismissal, DismissalRoot } from "./dismissal.svelte.js";
import Probe from "./dismissal-probe.test.svelte";
import DialogHarness from "../dialog/dialog.test.svelte";
import SheetHarness from "../sheet/sheet.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { memoryRouter } from "../_shared/aurora-router.js";
import { resetPresentationQueries } from "./presentation.svelte.js";

const announced = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce.js", () => ({
  announce: (message: string) => announced.push(message),
}));

/** A CloseWatcher stand-in: a closed watcher is spent, as the real one is. */
class FakeWatcher {
  static live: FakeWatcher[] = [];
  onclose: ((e: Event) => void) | null = null;
  constructor() {
    FakeWatcher.live.push(this);
  }
  destroy() {
    FakeWatcher.live = FakeWatcher.live.filter((w) => w !== this);
  }
  fire() {
    this.destroy();
    this.onclose?.(new Event("close"));
  }
}

/**
 * A router whose entries sit in browser history: `history.back()` lands
 * later, as a real traversal does.
 */
function historyLikeRouter() {
  const router = memoryRouter();
  let index = 0;
  const stack: Record<string, unknown>[] = [{}];
  const push = router.pushState;
  router.pushState = (href, state) => {
    push(href, state);
    stack.splice(++index, Infinity, state);
  };
  router.historyIndex = () => index;
  router.hasShallowEntry = () => index > 0;
  const land = () => {
    index = Math.max(0, index - 1);
    router.replaceState("", stack[index]!);
  };
  vi.spyOn(history, "back").mockImplementation(() => void setTimeout(land, 20));
  return { router, land };
}

const settle = () => new Promise((r) => setTimeout(r, 50));

beforeEach(() => {
  announced.length = 0;
  resetPresentationQueries();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetPresentationQueries();
  FakeWatcher.live = [];
  setAuroraFallback();
});

const SURFACES = [
  { name: "Dialog", slot: "dialog", harness: DialogHarness, keep: "keep", docked: { presentation: "docked" } },
  { name: "Sheet", slot: "sheet", harness: SheetHarness, keep: "refuseClose", docked: { side: "bottom" } },
] as const;

describe.each(SURFACES)("$name — dismissal", ({ slot, harness, keep, docked }) => {
  const content = () => document.querySelector<HTMLElement>(`[data-slot="${slot}-content"]`);

  /** Open the surface, docked so it wears a grabber. */
  async function open(props: Record<string, unknown> = {}, contentProps: Record<string, unknown> = {}) {
    render(harness as Component<Record<string, unknown>>, {
      props: { ...props, content: { ...docked, ...contentProps } },
    });
    await fireEvent.click(screen.getByTestId(`${slot}-opener`));
    await waitFor(() => expect(content()).toBeTruthy());
    // The outside-press listener is armed a moment after the surface opens.
    await settle();
  }

  const gestures = {
    escape: async () => void (await fireEvent.keyDown(document.body, { key: "Escape" })),
    "close-button": async () => void (await fireEvent.click(screen.getByRole("button", { name: "Close" }))),
    outside: async () => {
      const scrim = document.querySelector<HTMLElement>("[data-overlay-scrim]")!;
      // Off the surface, whose box jsdom measures as an empty one at 0, 0.
      const press = { button: 0, pointerType: "mouse", clientX: 5, clientY: 5 };
      await fireEvent.pointerDown(scrim, press);
      await fireEvent.pointerUp(scrim, press);
    },
    drag: async () => {
      const el = document.querySelector<HTMLElement>(`[data-slot="${slot}-grabber"]`)!;
      const at = (type: string, y: number, t: number) => {
        const e = new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientY: y });
        Object.defineProperty(e, "timeStamp", { value: t });
        el.dispatchEvent(e);
      };
      at("pointerdown", 10, 1);
      at("pointermove", 110, 200);
      at("pointermove", 210, 400);
      at("pointerup", 210, 400);
    },
  };
  const reasons = Object.keys(gestures) as (keyof typeof gestures)[];

  it.each(reasons)("%s: a controlled open that stays true refuses, plays the motion only, and is asked again", async (reason) => {
    const onDismiss = vi.fn();
    await open({ [keep]: true }, { onDismiss });
    await gestures[reason]();
    await waitFor(() => expect(content()!.hasAttribute("data-refused")).toBe(true));
    await settle();
    await gestures[reason]();
    await settle();
    expect(content()).toBeTruthy();
    expect(onDismiss.mock.calls).toEqual([[{ reason }], [{ reason }]]);
    expect(announced).toEqual([]);
  });

  it.each(reasons)("%s: an accepted close calls onOpenChange(false) exactly once", async (reason) => {
    const onOpenChange = vi.fn();
    const onDismiss = vi.fn();
    await open({ onOpenChange }, { onDismiss });
    onOpenChange.mockClear();
    await gestures[reason]();
    await waitFor(() => expect(content()).toBeNull());
    await settle();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason });
  });

  it("historyEntry: a refused close never leaves the entry, and Back over it still reports", async () => {
    const { router, land } = historyLikeRouter();
    setAuroraFallback({ router });
    const onDismiss = vi.fn();
    await open({ [keep]: true }, { onDismiss, historyEntry: "edit" });
    await gestures.escape();
    await gestures["close-button"]();
    await settle();
    expect(history.back).not.toHaveBeenCalled();
    expect(router.state).toEqual({ edit: true });
    land(); // the person presses Back
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(3));
    expect(onDismiss.mock.calls.map(([d]) => d.reason)).toEqual(["escape", "close-button", "back"]);
    await waitFor(() => expect(router.state).toEqual({ edit: true }));
    expect(content()).toBeTruthy();
  });

  it("CloseWatcher: a refused close leaves Back armed, and a refused Back arms it again", async () => {
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    const onDismiss = vi.fn();
    await open({ [keep]: true }, { onDismiss });
    await gestures.escape();
    await settle();
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.live[0]!.fire();
    await settle();
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.live[0]!.fire();
    await settle();
    expect(onDismiss.mock.calls.map(([d]) => d.reason)).toEqual(["escape", "back", "back"]);
    expect(content()).toBeTruthy();
    expect(announced).toEqual([]);
  });

  /** An `open` the caller keeps in the router; its close goes Back. */
  function routedOpen(close: () => void) {
    const { router } = historyLikeRouter();
    setAuroraFallback({ router });
    return {
      open: () => router.state.panel === true,
      setOpen: (next: boolean) => (next ? router.pushState("", { panel: true }) : close()),
    };
  }

  it("an open that closes through history.back() is asked once and never shakes", async () => {
    const onDismiss = vi.fn();
    await open({ routed: routedOpen(() => history.back()) }, { onDismiss });
    let shook = false;
    const watch = new MutationObserver(() => (shook ||= !!content()?.hasAttribute("data-refused")));
    watch.observe(content()!, { attributes: true });
    await gestures.escape();
    await gestures.escape(); // before the traversal lands
    await waitFor(() => expect(content()).toBeNull());
    await new Promise((r) => setTimeout(r, 200));
    watch.disconnect();
    expect(shook).toBe(false);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
    expect(history.back).toHaveBeenCalledTimes(1);
  });

  it("an open kept in the router that refuses shakes after the wait, and is asked again", async () => {
    const onDismiss = vi.fn();
    await open({ routed: routedOpen(() => {}) }, { onDismiss });
    await gestures.escape();
    await waitFor(() => expect(content()!.hasAttribute("data-refused")).toBe(true));
    await gestures.escape();
    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(content()).toBeTruthy();
  });
});

describe("the exit", () => {
  function probe() {
    const onDismiss = vi.fn();
    let found!: { root: DismissalRoot; dismissal: Dismissal };
    render(Probe, { props: { onDismiss, found: (r: typeof found) => (found = r) } });
    flushSync();
    return { ...found, onDismiss };
  }

  it("a gesture after the app closed the surface reports nothing", () => {
    const { root, dismissal, onDismiss } = probe();
    root.setOpen(false);
    flushSync();
    expect(dismissal.attempt("close-button")).toBe(true);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("a refusal still queued, or playing, ends with the close", async () => {
    const queued = probe();
    queued.dismissal.refuse();
    queued.root.setOpen(false);
    flushSync();
    await settle();
    expect(queued.dismissal.refused).toBe(false);

    const playing = probe();
    playing.dismissal.refuse();
    await waitFor(() => expect(playing.dismissal.refused).toBe(true));
    playing.root.setOpen(false);
    flushSync();
    expect(playing.dismissal.refused).toBe(false);
  });
});
