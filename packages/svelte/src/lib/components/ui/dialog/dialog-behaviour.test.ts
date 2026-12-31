/**
 * Dialog on the overlay foundation: how it was dismissed (and that the first
 * reason wins), the pending refusal and its one announcement, where focus
 * returns once the background is released, the nesting warning, the
 * presentation it stamps, and the deprecated props that still map.
 */
import { render, cleanup, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import Harness from "./dialog.test.svelte";
import PortalHarness from "./dialog-portal.test.svelte";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";
import { UNNESTED_MODAL_WARNING } from "../overlay/modal-stack.js";
import { memoryRouter } from "../_shared/aurora-router.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";

const announced = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce.js", () => ({
  announce: (message: string) => announced.push(message),
}));

/** A CloseWatcher stand-in: the test fires `close` on the live one. */
class FakeWatcher {
  static live: FakeWatcher[] = [];
  onclose: ((e: Event) => void) | null = null;
  constructor() {
    FakeWatcher.live.push(this);
  }
  destroy() {
    FakeWatcher.live = FakeWatcher.live.filter((w) => w !== this);
  }
  /** A closed watcher is spent, as the real one is. */
  fire() {
    FakeWatcher.live = FakeWatcher.live.filter((w) => w !== this);
    this.onclose?.(new Event("close"));
  }
}

function stubMedia(matches: Record<string, boolean>) {
  const fn = vi.fn((query: string) => ({
    matches: matches[query] ?? false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
  vi.stubGlobal("matchMedia", fn);
  window.matchMedia = fn as unknown as typeof window.matchMedia;
}

const realMedia = window.matchMedia;
beforeEach(() => {
  announced.length = 0;
  resetPresentationQueries();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.matchMedia = realMedia;
  resetPresentationQueries();
  FakeWatcher.live = [];
  document.querySelectorAll("[data-test-fallback]").forEach((n) => n.remove());
});

type Props = Record<string, unknown>;

function content(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
}

async function openWith(props: Props = {}): Promise<HTMLElement> {
  render(Harness, { props });
  const opener = screen.getByTestId("dialog-opener");
  opener.focus();
  await fireEvent.click(opener);
  await waitFor(() => expect(content()).toBeTruthy());
  return opener;
}

describe("ui/dialog — dismiss reasons", () => {
  it("reports escape", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
  });

  it("reports close-button for the X", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    await fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "close-button" });
  });

  it("reports cancel for a Close part marked data-dialog-cancel", async () => {
    const onDismiss = vi.fn();
    await openWith({ footer: true, content: { onDismiss } });
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "cancel" });
  });

  it("reports back through a CloseWatcher, and the first reason wins", async () => {
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.live[0]!.fire();
    // An Esc arriving in the same moment dismisses nothing more.
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "back" });
  });

  it("is not dismissed by Back with closeOnBack={false}", async () => {
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    await openWith({ content: { closeOnBack: false } });
    expect(FakeWatcher.live).toHaveLength(0);
  });
});

describe("ui/dialog — historyEntry", () => {
  afterEach(() => setAuroraFallback());

  /**
   * A router whose entries sit in browser history: `history.back()` lands
   * later, as a real traversal does (popstate after the call returns).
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
    vi.spyOn(history, "back").mockImplementation(() => {
      setTimeout(() => {
        index = Math.max(0, index - 1);
        router.replaceState("", stack[index]!);
      }, 20);
    });
    return router;
  }

  it("Esc closes once with reason escape, and the pending Back does not reopen it", async () => {
    const router = historyLikeRouter();
    setAuroraFallback({ router });
    const onDismiss = vi.fn();
    await openWith({ content: { historyEntry: "rename", onDismiss } });
    expect(router.state).toEqual({ rename: true });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    // Let the traversal land, then give a reopen every chance to happen.
    await waitFor(() => expect(router.state).toEqual({}));
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeNull();
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
    expect(history.back).toHaveBeenCalledTimes(1);
  });

  it("a drag a controlled open refuses keeps the entry, and Back over it still reports", async () => {
    stubMedia({ "(width < 40rem)": true });
    const router = historyLikeRouter();
    setAuroraFallback({ router });
    const onDismiss = vi.fn();
    await openWith({ keep: true, content: { historyEntry: "rename", onDismiss } });
    const el = document.querySelector<HTMLElement>('[data-slot="dialog-grabber"]')!;
    const at = (type: string, y: number, t: number) => {
      const e = new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientY: y });
      Object.defineProperty(e, "timeStamp", { value: t });
      el.dispatchEvent(e);
    };
    at("pointerdown", 10, 1);
    at("pointermove", 110, 200);
    at("pointermove", 210, 400);
    at("pointerup", 210, 400);
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    // Refused before Back popped: the entry was never left.
    expect(history.back).not.toHaveBeenCalled();
    expect(router.state).toEqual({ rename: true });
    // The person presses Back: the browser leaves the entry.
    router.replaceState("", {});
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(3));
    expect(onDismiss.mock.calls.map(([d]) => d.reason)).toEqual(["drag", "escape", "back"]);
    // Refused again: the entry is put back, the dialog stays.
    await waitFor(() => expect(router.state).toEqual({ rename: true }));
    expect(content()).toBeTruthy();
  });
});

describe("ui/dialog — a controlled open that refuses", () => {
  it("Esc refused by the controlled open stays and reports again on the next Esc, without the pending announcement", async () => {
    const onDismiss = vi.fn();
    await openWith({ keep: true, content: { onDismiss } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    expect(onDismiss.mock.calls).toEqual([[{ reason: "escape" }], [{ reason: "escape" }]]);
    expect(announced).toEqual([]);
  });

  it("the X refused by the controlled open stays and reports again", async () => {
    const onDismiss = vi.fn();
    await openWith({ keep: true, content: { onDismiss } });
    await fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });
});

describe("ui/dialog — pending and dismissible", () => {
  it("refuses while pending, keeps the X focusable, and announces once", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { pending: true, onDismiss } });
    const x = screen.getByRole("button", { name: "Close" });
    expect(x.getAttribute("aria-disabled")).toBe("true");
    expect(x.hasAttribute("disabled")).toBe(false);
    expect(content()!.hasAttribute("data-pending")).toBe(true);

    await fireEvent.keyDown(document.body, { key: "Escape" });
    await fireEvent.click(x);
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(announced).toEqual(["Still working. This closes when it is done."]);
    await waitFor(() => expect(content()!.hasAttribute("data-refused")).toBe(true));
  });

  it("dismissible={false}: no X, Esc does nothing, no pending look", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({ content: { dismissible: false, pending: true } });
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    expect(content()!.hasAttribute("data-pending")).toBe(false);
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(content()).toBeTruthy();
    expect(announced).toEqual([]);
  });
});

describe("ui/dialog — focus", () => {
  it("moves into the dialog and the X is the first tab stop", async () => {
    await openWith({ field: true });
    const c = content()!;
    // Under a fine pointer `auto` lands on the first field.
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("dialog-field")));
    const first = c.querySelector("button, input");
    expect(first?.closest('[data-slot="dialog-close-anchor"]')).toBeTruthy();
  });

  it("initialFocus='title' focuses the title", async () => {
    await openWith({ field: true, content: { initialFocus: "title" } });
    const title = document.querySelector<HTMLElement>('[data-slot="dialog-title"]')!;
    await waitFor(() => expect(document.activeElement).toBe(title));
  });

  it("returns focus to the opener only after the background is released", async () => {
    const opener = await openWith();
    let hiddenWhenFocused: boolean | null = null;
    opener.addEventListener("focus", () => {
      hiddenWhenFocused = !!opener.closest('[aria-hidden="true"]');
    });
    await waitFor(() => expect(content()!.contains(document.activeElement)).toBe(true));
    expect(opener.closest('[aria-hidden="true"]'), "the background is hidden while open").toBeTruthy();
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(opener));
    expect(hiddenWhenFocused).toBe(false);
  });

  it("falls back to [data-focus-fallback] when the opener is gone, never body", async () => {
    const fallback = document.createElement("section");
    fallback.setAttribute("data-focus-fallback", "");
    fallback.setAttribute("data-test-fallback", "");
    document.body.prepend(fallback);
    await openWith({ removeOpener: true });
    await waitFor(() => expect(screen.queryByTestId("dialog-opener")).toBeNull());
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(fallback));
    expect(fallback.closest('[aria-hidden="true"]')).toBeNull();
  });

  it("returnFocus wins when the opener is still there but disabled", async () => {
    const target = document.createElement("button");
    target.setAttribute("data-test-fallback", "");
    document.body.append(target);
    await openWith({ disableOpener: true, content: { returnFocus: () => target } });
    await waitFor(() => expect(screen.getByTestId("dialog-opener").hasAttribute("disabled")).toBe(true));
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(target));
  });

  it("returnFocus wins when the opener is gone", async () => {
    const target = document.createElement("button");
    target.setAttribute("data-test-fallback", "");
    document.body.append(target);
    await openWith({ removeOpener: true, content: { returnFocus: () => target } });
    await waitFor(() => expect(screen.queryByTestId("dialog-opener")).toBeNull());
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(target));
  });

  it("mounted open, with no opener: closing asks returnFocus", async () => {
    const target = document.createElement("button");
    target.setAttribute("data-test-fallback", "");
    document.body.append(target);
    const returnFocus = vi.fn(() => target);
    render(Harness, { props: { open: true, content: { returnFocus } } });
    await waitFor(() => expect(content()!.contains(document.activeElement)).toBe(true));
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(target));
    expect(returnFocus).toHaveBeenCalled();
    target.remove();
  });

  it("mounted open, without returnFocus: body stays as it was", async () => {
    render(Harness, { props: { open: true } });
    await waitFor(() => expect(content()!.contains(document.activeElement)).toBe(true));
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(document.body.hasAttribute("tabindex")).toBe(false);
  });

  it("without a field the title takes focus, and draws no ring", async () => {
    render(Harness, { props: { open: true } });
    const title = document.querySelector<HTMLElement>('[data-slot="dialog-title"]')!;
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(title.tabIndex).toBe(-1);
    expect(title.classList).toContain("focus-visible:outline-hidden");
  });
});

describe("ui/dialog — nesting", () => {
  it("a dialog opened inside the parent's Content nests: no warning, the parent steps back", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({ nested: true });
    await fireEvent.click(screen.getByTestId("open-inner"));
    await waitFor(() =>
      expect(document.querySelectorAll('[data-slot="dialog-content"]')).toHaveLength(2),
    );
    const [parent, child] = document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]');
    expect(child!.hasAttribute("data-nested")).toBe(true);
    await waitFor(() => expect(parent!.hasAttribute("data-nested-open")).toBe(true));
    expect(warn).not.toHaveBeenCalledWith(UNNESTED_MODAL_WARNING);
  });

  it("a dialog opened beside another warns once in development", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({ sibling: true });
    await fireEvent.click(screen.getByTestId("open-beside"));
    await waitFor(() => expect(warn).toHaveBeenCalledWith(UNNESTED_MODAL_WARNING));
  });
});

describe("ui/dialog — presentation", () => {
  it("auto docks in a compact box and stamps it", async () => {
    stubMedia({ "(width < 40rem)": true });
    await openWith();
    expect(content()!.dataset.presentation).toBe("docked");
    expect(content()!.hasAttribute("data-overlay-surface")).toBe(true);
    expect(document.querySelector('[data-slot="dialog-overlay"]')!.hasAttribute("data-overlay-scrim")).toBe(true);
  });

  it("fullscreen fills a compact box and centres in a wide one", async () => {
    stubMedia({ "(width < 40rem)": true });
    await openWith({ content: { presentation: "fullscreen" } });
    expect(content()!.dataset.presentation).toBe("fullscreen");
    // A column even without a Body, so the footer's auto margin pins it to the block end.
    expect(content()!.classList).toContain("flex-col");
    expect(content()!.classList).not.toContain("grid");
    // It drops the overlay's light film, so its tints are the page's.
    expect(content()!.dataset.auroraPlane).toBe("page");
    cleanup();
    stubMedia({});
    resetPresentationQueries();
    await openWith({ content: { presentation: "fullscreen" } });
    expect(content()!.dataset.presentation).toBe("centered");
    expect(content()!.dataset.auroraPlane).toBe("overlay");
  });

  it("a forced presentation and a short box are stamped as given", async () => {
    stubMedia({ "(height < 30rem)": true });
    await openWith({ content: { presentation: "docked" } });
    expect(content()!.dataset.presentation).toBe("docked");
    expect(content()!.hasAttribute("data-short")).toBe(true);
  });

  it("alert sets role alertdialog and focuses the cancel", async () => {
    await openWith({ alert: true, footer: true });
    expect(content()!.getAttribute("role")).toBe("alertdialog");
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" })),
    );
  });
});

describe("ui/dialog — grabber and drag to dismiss", () => {
  const grabber = () => document.querySelector<HTMLElement>('[data-slot="dialog-grabber"]');

  /** Pull the grabber down `px` over 400 ms. */
  function pull(px: number): void {
    const el = grabber()!;
    const at = (type: string, y: number, t: number) => {
      const e = new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientY: y });
      Object.defineProperty(e, "timeStamp", { value: t });
      el.dispatchEvent(e);
    };
    at("pointerdown", 10, 1);
    at("pointermove", 10 + px / 2, 200);
    at("pointermove", 10 + px, 400);
    at("pointerup", 10 + px, 400);
  }

  it("a docked dialog wears an aria-hidden grabber titled from the messages", async () => {
    stubMedia({ "(width < 40rem)": true });
    await openWith();
    const g = grabber();
    expect(g).toBeTruthy();
    expect(g!.getAttribute("aria-hidden")).toBe("true");
    expect(g!.title).toBe("Drag down to close");
    expect(content()!.hasAttribute("data-has-grabber")).toBe(true);
  });

  it("is absent when centred, fullscreen, kiosk, not dismissible, opted out or under another policy", async () => {
    stubMedia({});
    await openWith();
    expect(grabber()).toBeNull();
    for (const props of [
      { content: { presentation: "fullscreen" } },
      { content: { density: "kiosk" } },
      { content: { dismissible: false } },
      { content: { dragToDismiss: false } },
      { policy: { grabber: "bottom-sheet" } },
      { policy: { grabber: "none" } },
    ]) {
      cleanup();
      stubMedia({ "(width < 40rem)": true });
      resetPresentationQueries();
      vi.spyOn(console, "warn").mockImplementation(() => {});
      await openWith(props);
      expect(grabber(), JSON.stringify(props)).toBeNull();
    }
  });

  it("a pull past the threshold dismisses once with reason drag, and an Esc racing it adds nothing", async () => {
    stubMedia({ "(width < 40rem)": true });
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    pull(120);
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "drag" });
  });

  it("resist: the grabber stays without its hint, and a pull never dismisses", async () => {
    stubMedia({ "(width < 40rem)": true });
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss, dragToDismiss: "resist" } });
    expect(grabber()!.title).toBe("");
    expect(grabber()!.hasAttribute("data-resist")).toBe(true);
    pull(300);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(content()).toBeTruthy();
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
  });

  it("an Esc mid-drag closes with reason escape", async () => {
    stubMedia({ "(width < 40rem)": true });
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    const el = grabber()!;
    const surface = content()!;
    const at = (type: string, y: number, t: number) => {
      const e = new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientY: y });
      Object.defineProperty(e, "timeStamp", { value: t });
      el.dispatchEvent(e);
    };
    at("pointerdown", 10, 1);
    at("pointermove", 60, 100);
    expect(surface.style.getPropertyValue("transition")).toBe("none");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" }));
    // The drag's inline styles are not asserted here: the unmount clears them
    // anyway. The drag-dismiss unit test covers the observer path.
    at("pointerup", 200, 120);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("a short pull settles back and keeps the dialog open", async () => {
    stubMedia({ "(width < 40rem)": true });
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    pull(40);
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("an alert dialog never wears a grabber, so a typed reason cannot be pulled away", async () => {
    stubMedia({ "(width < 40rem)": true });
    await openWith({ alert: true, footer: true });
    expect(content()!.getAttribute("role")).toBe("alertdialog");
    expect(content()!.getAttribute("data-presentation")).toBe("docked");
    expect(grabber()).toBeNull();
    expect(content()!.hasAttribute("data-has-grabber")).toBe(false);
  });

  it("a controlled open that refuses the close refuses the drag: it settles back, stays and reports once per attempt", async () => {
    stubMedia({ "(width < 40rem)": true });
    const onDismiss = vi.fn();
    await openWith({ keep: true, content: { onDismiss } });
    pull(200);
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "drag" });
    // The refuse motion only: nothing is in flight, so nothing is announced.
    await waitFor(() => expect(content()!.hasAttribute("data-refused")).toBe(true));
    expect(announced).toEqual([]);
    // The refused attempt does not use up the cycle: the next one reports too,
    // so the app can ask again.
    pull(200);
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onDismiss).toHaveBeenLastCalledWith({ reason: "drag" });
    expect(announced).toEqual([]);
  });

  it("a controlled open that refuses: a refused drag and Esc leave Back (CloseWatcher) armed, and Back reports", async () => {
    stubMedia({ "(width < 40rem)": true });
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    const onDismiss = vi.fn();
    await openWith({ keep: true, content: { onDismiss } });
    pull(200);
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.live[0]!.fire();
    await new Promise((r) => setTimeout(r, 50));
    expect(onDismiss.mock.calls.map(([d]) => d.reason)).toEqual(["drag", "escape", "back"]);
    // Refused again: Back stays armed for the next press.
    expect(FakeWatcher.live).toHaveLength(1);
  });

  it("while pending a pull refuses: the dialog stays and the refusal is announced", async () => {
    stubMedia({ "(width < 40rem)": true });
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss, pending: true } });
    pull(200);
    await new Promise((r) => setTimeout(r, 50));
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(announced).toHaveLength(1);
  });
});

describe("ui/dialog — deprecated props map and warn", () => {
  it("motion='overshoot' is a no-op that warns", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({ content: { motion: "overshoot" } });
    expect(content()!.classList).toContain("overlay-motion");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('motion="overshoot" is gone'));
  });

  it("portalProps={{ disabled: true }} renders in place, like portal={null}", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(Harness, {
      props: { open: true, content: { portalProps: { disabled: true } } },
    });
    await waitFor(() => expect(content()).toBeTruthy());
    expect(container.contains(content())).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("portalProps"));
  });

  it("the FRAMED props make the dialog a picture: not modal, Esc ignored", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({
      content: {
        trapFocus: false,
        preventScroll: false,
        interactOutsideBehavior: "ignore",
        escapeKeydownBehavior: "ignore",
      },
    });
    expect(content()!.getAttribute("aria-modal")).toBe("false");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(content()).toBeTruthy();
  });

  it.each([
    ["trapFocus", { trapFocus: false }],
    ["preventScroll", { preventScroll: false }],
    ["interactOutsideBehavior", { interactOutsideBehavior: "ignore" }],
  ] as const)("%s alone keeps the dialog modal: Esc still closes it", async (_name, legacy) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({ content: { ...legacy } });
    expect(content()!.getAttribute("aria-modal")).toBe("true");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
  });

  it('escapeKeydownBehavior="ignore" alone keeps the dialog modal and open on Esc', async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onEscapeKeydown = vi.fn();
    await openWith({ content: { escapeKeydownBehavior: "ignore", onEscapeKeydown } });
    expect(content()!.getAttribute("aria-modal")).toBe("true");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(onEscapeKeydown).toHaveBeenCalled());
    expect(content()).toBeTruthy();
  });

  it("onOpenAutoFocus still runs and can take over, with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onOpenAutoFocus = vi.fn((e: Event) => e.preventDefault());
    await openWith({ field: true, content: { onOpenAutoFocus } });
    await waitFor(() => expect(onOpenAutoFocus).toHaveBeenCalled());
    expect(document.activeElement).not.toBe(screen.getByTestId("dialog-field"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("onOpenAutoFocus"));
  });

  it("Dialog.Portal renders its children as they are, with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(PortalHarness);
    expect(screen.getByTestId("portal-child")).toBeTruthy();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Dialog.Portal is deprecated"));
  });

  it("Dialog.Portal's `to` still moves the Content: an element or a selector", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const target = document.createElement("div");
    target.id = "portal-target";
    target.setAttribute("data-test-fallback", "");
    document.body.append(target);
    render(PortalHarness, { props: { dialog: true, to: "#portal-target" } });
    await waitFor(() => expect(content()).toBeTruthy());
    expect(target.contains(content())).toBe(true);
    cleanup();
    render(PortalHarness, { props: { dialog: true, to: target } });
    await waitFor(() => expect(content()).toBeTruthy());
    expect(target.contains(content())).toBe(true);
  });

  it("Dialog.Portal reaches its own Content only: what opens inside keeps the page's target", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const target = document.createElement("div");
    target.setAttribute("data-test-fallback", "");
    document.body.append(target);
    for (const props of [{ to: target }, { disabled: true }]) {
      let found: { portal: () => HTMLElement | null } | undefined;
      const inside = (r: { portal: () => HTMLElement | null }) => (found = r);
      render(PortalHarness, { props: { dialog: true, nested: true, inside, ...props } });
      const host = "to" in props ? target : screen.getByTestId("portal-host");
      await waitFor(() => expect(screen.getByTestId("inner-sheet")).toBeTruthy());
      expect(host.contains(content())).toBe(true);
      expect(found!.portal()).toBe(document.body);
      expect(host.contains(screen.getByTestId("inner-dialog"))).toBe(false);
      expect(host.contains(screen.getByTestId("inner-sheet"))).toBe(false);
      cleanup();
    }
  });

  it("Dialog.Portal's `disabled` still renders the Content in place", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(PortalHarness, { props: { dialog: true, disabled: true } });
    await waitFor(() => expect(content()).toBeTruthy());
    expect(screen.getByTestId("portal-host").contains(content())).toBe(true);
  });
});
