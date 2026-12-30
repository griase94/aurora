/**
 * BottomSheet as a preset over `Sheet side="bottom"`: `bind:open`, the
 * grabber under each policy, Back and `historyEntry` from the foundation,
 * one dismissal when Esc and a drag race, the named X, and the deprecated
 * props that still map (the getter `isOpen` with its history pop, `onclose`,
 * `dismiss`). SheetTile's `aria-label` and `chipProps`, and their old names.
 */
import { render, cleanup, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeEach, vi, type MockInstance } from "vitest";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { memoryRouter, type AuroraRouter } from "../_shared/aurora-router.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";
import Harness from "./BottomSheet.test.svelte";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

let router: AuroraRouter;
let ownsEntry = true;
let replaceState: MockInstance<AuroraRouter["replaceState"]>;

beforeEach(() => {
  ownsEntry = true;
  router = memoryRouter();
  router.hasShallowEntry = () => ownsEntry;
  replaceState = vi.spyOn(router, "replaceState");
  setAuroraFallback({ router });
  resetPresentationQueries();
});

afterEach(() => {
  cleanup();
  setAuroraFallback();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function sheet(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-testid="test-sheet"]');
}
const grabber = () => document.querySelector<HTMLElement>('[data-slot="sheet-grabber"]');
const closeX = () => screen.getByRole("button", { name: "Close" });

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

describe("ui/bottom-sheet — a preset over Sheet", () => {
  it("bind:open opens it and a dismissal writes false back", async () => {
    const onOpenChange = vi.fn();
    render(Harness, { props: { sheet: { onOpenChange } } });
    expect(sheet()).toBeNull();
    await fireEvent.click(screen.getByTestId("bs-opener"));
    await waitFor(() => expect(sheet()).toBeTruthy());
    expect(sheet()!.dataset.slot).toBe("sheet-content");
    expect(sheet()!.dataset.side).toBe("bottom");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(sheet()).toBeNull());
    expect(screen.getByTestId("bs-state").textContent).toBe("closed");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("the X is the first tab stop and closes with reason close-button", async () => {
    const onDismiss = vi.fn();
    render(Harness, { props: { open: true, sheet: { onDismiss } } });
    const first = sheet()!.querySelector("button");
    expect(first).toBe(closeX());
    await fireEvent.click(closeX());
    await waitFor(() => expect(sheet()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "close-button" });
  });

  it("titles itself with titleLevel, and srOnlyHeader hides the header visually only", async () => {
    render(Harness, { props: { open: true, sheet: { titleLevel: 3, srOnlyHeader: true, description: "Pick one" } } });
    const title = screen.getByRole("heading", { level: 3, name: "Create" });
    expect(title.closest('[data-slot="sheet-header"]')!.classList).toContain("sr-only");
    expect(sheet()!.getAttribute("aria-labelledby")).toBe(title.id);
  });

  it("scrolls its content alone: the title, the grabber and the X stand outside the scroll region", () => {
    render(Harness, { props: { open: true } });
    const region = sheet()!.querySelector<HTMLElement>('[data-slot="sheet-body"]')!;
    expect(region.contains(screen.getByRole("button", { name: "Expense" }))).toBe(true);
    for (const part of [screen.getByRole("heading", { name: "Create" }), grabber(), closeX()])
      expect(region.contains(part)).toBe(false);
  });

  it("a plain Sheet side=\"bottom\" nested in its content is no bottom sheet", async () => {
    render(Harness, { props: { open: true, nested: true, policy: { grabber: "bottom-sheet" } } });
    await waitFor(() => expect(document.querySelector('[data-testid="nested-sheet"]')).toBeTruthy());
    expect(sheet()!.querySelector('[data-slot="sheet-grabber"]')).toBeTruthy();
    const nestedSheet = document.querySelector<HTMLElement>('[data-testid="nested-sheet"]')!;
    expect(nestedSheet.querySelector('[data-slot="sheet-grabber"]')).toBeNull();
  });

  it("wears a grabber under the `all` and `bottom-sheet` policies, never under `none`", async () => {
    render(Harness, { props: { open: true } });
    expect(grabber()).toBeTruthy();
    cleanup();
    render(Harness, { props: { open: true, policy: { grabber: "bottom-sheet" } } });
    expect(grabber()).toBeTruthy();
    cleanup();
    render(Harness, { props: { open: true, policy: { grabber: "none" } } });
    expect(grabber()).toBeNull();
  });

  it("Esc and a drag racing close it once", async () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    render(Harness, { props: { open: true, sheet: { onDismiss, onOpenChange } } });
    pull(120);
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(sheet()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "drag" });
    expect(onOpenChange.mock.calls.filter(([v]) => v === false)).toHaveLength(1);
  });

  it("historyEntry: Back closes it, and Esc plus a drag pop history once", async () => {
    let index = 0;
    const stack: Record<string, unknown>[] = [{}];
    const push = router.pushState;
    router.pushState = (href, state) => {
      push(href, state);
      stack.splice(++index, Infinity, state);
    };
    router.historyIndex = () => index;
    router.hasShallowEntry = () => index > 0;
    const back = vi.spyOn(history, "back").mockImplementation(() => {
      setTimeout(() => {
        index = Math.max(0, index - 1);
        router.replaceState("", stack[index]!);
      }, 20);
    });
    const onDismiss = vi.fn();
    render(Harness, { props: { sheet: { historyEntry: "create", onDismiss } } });
    await fireEvent.click(screen.getByTestId("bs-opener"));
    await waitFor(() => expect(router.state).toEqual({ create: true }));
    await fireEvent.keyDown(document.body, { key: "Escape" });
    pull(120);
    await waitFor(() => expect(sheet()).toBeNull());
    await waitFor(() => expect(router.state).toEqual({}));
    await new Promise((r) => setTimeout(r, 50));
    expect(sheet()).toBeNull();
    expect(back).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
  });

  it("closeButton='focus' keeps the X but hides it until keyboard focus", async () => {
    render(Harness, { props: { open: true, sheet: { closeButton: "focus" } } });
    expect(closeX()).toBeTruthy();
    expect(sheet()!.className).toContain("[&_[data-overlay-close]:not(:focus-visible)]:sr-only");
  });
});

describe("ui/bottom-sheet — deprecated aliases still map", () => {
  beforeEach(() => vi.spyOn(console, "warn").mockImplementation(() => {}));

  it("isOpen: Esc pops the caller's history entry exactly once", async () => {
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    render(Harness, { props: { sheet: { isOpen: () => true } } });
    expect(sheet()).toBeTruthy();
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(back).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("BottomSheet `isOpen` is deprecated"));
  });

  it("isOpen: a close that lands with the traversal is no refusal", async () => {
    vi.spyOn(history, "back").mockImplementation(() => {});
    render(Harness, { props: { sheet: { isOpen: () => true } } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await new Promise((r) => setTimeout(r, 50));
    expect(sheet()!.hasAttribute("data-refused")).toBe(false);
  });

  it("isOpen: a committed drag pops once, and a second dismissal finds the guard", async () => {
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    // A plain variable: flipping it does not re-run the getter's derived, so
    // the content stays mounted while the getter already answers "closed".
    let openValue = true;
    render(Harness, { props: { sheet: { isOpen: () => openValue } } });
    pull(120);
    expect(back).toHaveBeenCalledTimes(1);
    openValue = false;
    expect(grabber()).toBeTruthy();
    await fireEvent.click(closeX());
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("isOpen without an entry of the router's on top: onclose, never history.back()", async () => {
    ownsEntry = false;
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    const onclose = vi.fn();
    render(Harness, { props: { sheet: { isOpen: () => true, onclose } } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(back).not.toHaveBeenCalled();
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("isOpen without an entry and without onclose clears the router's state", async () => {
    ownsEntry = false;
    const back = vi.spyOn(history, "back").mockImplementation(() => {});
    render(Harness, { props: { sheet: { isOpen: () => true } } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(back).not.toHaveBeenCalled();
    expect(replaceState).toHaveBeenCalledWith("", {});
  });

  it("isOpen arms no CloseWatcher: Back is the caller's history entry", async () => {
    const live: unknown[] = [];
    vi.stubGlobal(
      "CloseWatcher",
      class {
        onclose = null;
        constructor() {
          live.push(this);
        }
        destroy() {}
      },
    );
    render(Harness, { props: { sheet: { isOpen: () => true } } });
    expect(sheet()).toBeTruthy();
    expect(live).toHaveLength(0);
  });

  it("onclose with bind:open is called on close, like onOpenChange(false)", async () => {
    const onclose = vi.fn();
    render(Harness, { props: { open: true, sheet: { onclose } } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(sheet()).toBeNull());
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it('dismiss="focus" maps to closeButton="focus", dismiss="button" to "always"', async () => {
    render(Harness, { props: { open: true, sheet: { dismiss: "focus" } } });
    expect(sheet()!.className).toContain(":sr-only");
    cleanup();
    render(Harness, { props: { open: true, sheet: { dismiss: "button" } } });
    expect(sheet()!.className).not.toContain(":sr-only");
    expect(closeX()).toBeTruthy();
  });

  it("portalProps.to as a selector reaches the portal unresolved, as before", async () => {
    const target = document.createElement("div");
    target.id = "late-target";
    document.body.append(target);
    try {
      render(Harness, { props: { sheet: { portalProps: { to: "#late-target" } } } });
      await fireEvent.click(screen.getByTestId("bs-opener"));
      await waitFor(() => expect(sheet()).toBeTruthy());
      expect(target.contains(sheet())).toBe(true);
    } finally {
      target.remove();
    }
  });

  it("contentProps still land on the surface", async () => {
    render(Harness, { props: { open: true, sheet: { contentProps: { "data-extra": "yes" } } } });
    expect(sheet()!.dataset.extra).toBe("yes");
  });
});

describe("ui/bottom-sheet — SheetTile", () => {
  it("takes aria-label and chipProps, and merges class on its root", async () => {
    render(Harness, {
      props: { open: true, tile: { "aria-label": "Expense, two drafts", chipProps: { class: "bg-sky-100" }, class: "extra" } },
    });
    const tile = screen.getByTestId("tile");
    expect(tile.dataset.slot).toBe("sheet-tile");
    expect(tile.getAttribute("aria-label")).toBe("Expense, two drafts");
    expect(tile.classList).toContain("extra");
    expect(tile.querySelector("span")!.classList).toContain("bg-sky-100");
  });

  it("the old ariaLabel and chip still map, and warn", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Harness, { props: { open: true, tile: { ariaLabel: "Expense, old", chip: "bg-rose-100" } } });
    const tile = screen.getByTestId("tile");
    expect(tile.getAttribute("aria-label")).toBe("Expense, old");
    expect(tile.querySelector("span")!.classList).toContain("bg-rose-100");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("SheetTile `ariaLabel` is deprecated"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("SheetTile `chip` is deprecated"));
  });

  it("a press navigates out of the sheet, and one with a modifier key is the browser's", async () => {
    const goto = vi.spyOn(router, "goto").mockResolvedValue(undefined);
    render(Harness, { props: { open: true, tile: {} } });
    await fireEvent.click(screen.getByTestId("tile"));
    expect(goto).toHaveBeenCalledExactlyOnceWith("/expenses/new");
    const stop = (e: Event) => e.preventDefault();
    window.addEventListener("click", stop);
    for (const key of ["metaKey", "ctrlKey", "shiftKey", "altKey"])
      await fireEvent.click(screen.getByTestId("tile"), { [key]: true });
    window.removeEventListener("click", stop);
    expect(goto).toHaveBeenCalledTimes(1);
  });
});
