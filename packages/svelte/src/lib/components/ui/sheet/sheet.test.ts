/**
 * Sheet on the overlay foundation: logical sides that mirror under `dir`,
 * the deprecated physical sides and props that still map, Back and the
 * history entry, Esc and focus return with the X first in tab order, the
 * grabber on the bottom side under each policy, and the arrival spring that
 * never passes its rest.
 */
import { render, cleanup, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { tick } from "svelte";
import Harness from "./sheet.test.svelte";
import { physicalSheetEdge, resolveSheetSide } from "./side.js";
import { FRAMED } from "../overlay-motion/framed.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";
import { memoryRouter } from "../_shared/aurora-router.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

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
  fire() {
    this.onclose?.(new Event("close"));
  }
}

const css = readFileSync(join(__dirname, "sheet.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\( /g, "(")
  .replace(/,? \)/g, ")");

beforeEach(() => resetPresentationQueries());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetPresentationQueries();
  FakeWatcher.live = [];
  setAuroraFallback();
});

function content(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="sheet-content"]');
}
const grabber = () => document.querySelector<HTMLElement>('[data-slot="sheet-grabber"]');

async function openWith(props: Record<string, unknown> = {}): Promise<HTMLElement> {
  render(Harness, { props });
  const opener = screen.getByTestId("sheet-opener");
  opener.focus();
  await fireEvent.click(opener);
  await waitFor(() => expect(content()).toBeTruthy());
  return opener;
}

describe("ui/sheet — logical sides", () => {
  it("resolves the side to a logical edge, end by default", () => {
    expect(resolveSheetSide(undefined)).toBe("end");
    for (const side of ["start", "end", "top", "bottom"] as const) expect(resolveSheetSide(side)).toBe(side);
  });

  it("lands start and end on the physical edge of the writing direction", () => {
    expect(physicalSheetEdge("start", "ltr")).toBe("left");
    expect(physicalSheetEdge("end", "ltr")).toBe("right");
    expect(physicalSheetEdge("start", "rtl")).toBe("right");
    expect(physicalSheetEdge("end", "rtl")).toBe("left");
    expect(physicalSheetEdge("bottom", "rtl")).toBe("bottom");
  });

  it.each(["ltr", "rtl"] as const)("stamps the logical side in %s", async (dir) => {
    await openWith({ dir, content: { side: "start" } });
    expect(content()!.dataset.side).toBe("start");
    expect(content()!.closest(`[dir="${dir}"]`)).toBeTruthy();
    cleanup();
    await openWith({ dir });
    expect(content()!.dataset.side, "default").toBe("end");
  });

  it("places start and end with logical insets, and RTL flips only the travel", () => {
    expect(css).toContain('[data-slot="sheet-content"][data-side="start"] { inset-inline-start: 0;');
    expect(css).toContain('[data-slot="sheet-content"][data-side="end"] { inset-inline-end: 0;');
    expect(css).toContain('[dir="rtl"] [data-slot="sheet-content"]:not([dir="ltr"]), [data-slot="sheet-content"][dir="rtl"] { --_sheet-dir: -1; }');
    expect(css).toContain('[data-side="end"] { --_ov-from-translate: calc(100% * var(--_sheet-dir)) 0; }');
    expect(css).toContain('[data-side="start"] { --_ov-from-translate: calc(-100% * var(--_sheet-dir)) 0; }');
    // Never a physical property for a side.
    expect(css).not.toMatch(/(?:^|[\s;{])(?:left|right|margin-left|margin-right|padding-left|padding-right)\s*:/);
  });

  it("keeps a 3rem strip of page beside a start or end sheet, and caps a bottom one at 40rem", () => {
    expect(css).toContain("inline-size: min(var(--au-sheet-size, var(--_sheet-inline)), calc(100% - min(3rem, 48px)));");
    expect(css).toContain("max-inline-size: 40rem;");
  });

  // At 200 % text a rem strip and a rem inset left a docked side sheet's
  // buttons a few letters per line; both stop growing with the text.
  it("stops the page strip at 48px and the docked inset at 20px", () => {
    expect(css).toContain("calc(100% - min(3rem, 48px))");
    expect(css).toContain("--sheet-pad: min(1.25rem, 20px);");
  });

  it("reduced motion empties the travel after the sides (it wins)", () => {
    const sides = css.indexOf('[data-side="start"] { --_ov-from-translate');
    const reduced = css.indexOf("@media (prefers-reduced-motion: reduce) { [data-slot=\"sheet-content\"][data-side] { --_ov-from-translate: none; --_ov-from-opacity: 0;");
    expect(sides).toBeGreaterThan(0);
    expect(reduced).toBeGreaterThan(sides);
  });

  it("stamps size, and Title takes a heading level", async () => {
    await openWith({ titleLevel: 3, content: { size: "lg" } });
    expect(content()!.dataset.size).toBe("lg");
    expect(screen.getByRole("heading", { level: 3, name: "Filters" }).dataset.slot).toBe("sheet-title");
  });
});

describe("ui/sheet — deprecated aliases still map", () => {
  it.each([
    ["left", "start"],
    ["right", "end"],
  ] as const)('side="%s" maps to %s and warns once', async (legacy, logical) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({ dir: "rtl", content: { side: legacy } });
    expect(content()!.dataset.side).toBe(logical);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`side="${legacy}"`));
  });

  it("motion warns and does nothing; onOpenAutoFocus still runs", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onOpenAutoFocus = vi.fn();
    await openWith({ content: { motion: "overshoot", onOpenAutoFocus } });
    expect(content()!.className).not.toMatch(/overshoot/);
    expect(onOpenAutoFocus).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Sheet.Content `motion` is deprecated"));
    // One warning for the prop, not a second from the shared overlay helper.
    expect(warn.mock.calls.filter(([m]) => String(m).includes("motion"))).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Sheet.Content `onOpenAutoFocus` is deprecated"));
  });

  it("a spread FRAMED still makes the sheet a picture: not modal, Esc keeps it", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onEscapeKeydown = vi.fn();
    const onDismiss = vi.fn();
    await openWith({ content: { ...FRAMED, onEscapeKeydown, onDismiss } });
    expect(content()!.getAttribute("aria-modal")).toBe("false");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(onEscapeKeydown).toHaveBeenCalled());
    await tick();
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it.each([
    ["trapFocus", { trapFocus: false }],
    ["preventScroll", { preventScroll: false }],
    ["interactOutsideBehavior", { interactOutsideBehavior: "ignore" }],
  ] as const)("%s alone keeps the sheet modal: Esc still closes it", async (_name, legacy) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onDismiss = vi.fn();
    await openWith({ content: { ...legacy, onDismiss } });
    expect(content()!.getAttribute("aria-modal")).toBe("true");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
  });

  it('interactOutsideBehavior="ignore" alone keeps the sheet on a press outside', async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onInteractOutside = vi.fn();
    const onDismiss = vi.fn();
    await openWith({ content: { interactOutsideBehavior: "ignore", onInteractOutside, onDismiss } });
    const outside = screen.getByTestId("sheet-opener");
    await fireEvent.pointerDown(outside, { button: 0, pointerType: "mouse" });
    await fireEvent.pointerUp(outside, { button: 0, pointerType: "mouse" });
    await fireEvent.click(outside);
    await tick();
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("a finger beside the sheet whose click was taken inside leaves nothing that closes it", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    // bits-ui waits for the click of this press, which a sheet on its way in
    // keeps to itself; the next click it hears is one inside.
    await fireEvent.pointerDown(screen.getByTestId("sheet-opener"), { button: 0, pointerType: "touch" });
    await new Promise((done) => setTimeout(done, 40));
    await fireEvent.click(screen.getByRole("heading", { name: "Filters" }));
    await tick();
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('escapeKeydownBehavior="ignore" alone keeps the sheet modal and open on Esc', async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onEscapeKeydown = vi.fn();
    const onDismiss = vi.fn();
    await openWith({ content: { escapeKeydownBehavior: "ignore", onEscapeKeydown, onDismiss } });
    expect(content()!.getAttribute("aria-modal")).toBe("true");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(onEscapeKeydown).toHaveBeenCalled());
    await tick();
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("portalProps={{ disabled: true }} still renders in place", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await openWith({ dir: "ltr", content: { portal: undefined, portalProps: { disabled: true } } });
    expect(content()!.closest('[dir="ltr"]')).toBeTruthy();
  });
});

describe("ui/sheet — dismissal, Back and history", () => {
  it("Esc closes with reason escape", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
  });

  it("a Close part marked as cancel reports cancel", async () => {
    const onDismiss = vi.fn();
    await openWith({ footer: true, content: { onDismiss } });
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "cancel" });
  });

  it("Back closes through a CloseWatcher, and the first reason wins", async () => {
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    const onDismiss = vi.fn();
    await openWith({ content: { onDismiss } });
    expect(FakeWatcher.live).toHaveLength(1);
    FakeWatcher.live[0]!.fire();
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "back" });
  });

  it("closeOnBack={false} arms no CloseWatcher", async () => {
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    await openWith({ content: { closeOnBack: false } });
    expect(FakeWatcher.live).toHaveLength(0);
  });

  it("historyEntry: opening pushes the entry, Esc pops it once", async () => {
    // A router whose entries sit in browser history: `history.back()` lands
    // later, as a real traversal does.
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
    const back = vi.spyOn(history, "back").mockImplementation(() => {
      setTimeout(() => {
        index = Math.max(0, index - 1);
        router.replaceState("", stack[index]!);
      }, 20);
    });
    setAuroraFallback({ router });
    const onDismiss = vi.fn();
    await openWith({ content: { historyEntry: "filters", onDismiss } });
    expect(router.state).toEqual({ filters: true });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    await waitFor(() => expect(router.state).toEqual({}));
    await new Promise((r) => setTimeout(r, 30));
    expect(content()).toBeNull();
    expect(back).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "escape" });
  });
});

describe("ui/sheet — focus", () => {
  it("the X is the first tab stop, and auto focus lands on the first field", async () => {
    await openWith({ field: true });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("sheet-field")));
    const first = content()!.querySelector("button, input");
    expect(first?.closest('[data-slot="sheet-close-anchor"]')).toBeTruthy();
    expect(first?.getAttribute("aria-label")).toBe("Close");
  });

  it("returns focus to the opener on Esc", async () => {
    const opener = await openWith();
    await waitFor(() => expect(content()!.contains(document.activeElement)).toBe(true));
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it("returnFocus wins when the opener is gone", async () => {
    const target = document.createElement("button");
    document.body.append(target);
    await openWith({ removeOpener: true, content: { returnFocus: () => target } });
    await waitFor(() => expect(screen.queryByTestId("sheet-opener")).toBeNull());
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(target));
    target.remove();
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
    const title = document.querySelector<HTMLElement>('[data-slot="sheet-title"]')!;
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(title.tabIndex).toBe(-1);
    expect(title.classList).toContain("focus-visible:outline-hidden");
  });

  it("pending refuses Esc and keeps the X focusable but aria-disabled", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { pending: true, onDismiss } });
    const x = screen.getByRole("button", { name: "Close" });
    expect(x.getAttribute("aria-disabled")).toBe("true");
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(content()).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe("ui/sheet — grabber", () => {
  it("the bottom side wears an aria-hidden grabber titled from the messages", async () => {
    await openWith({ content: { side: "bottom" } });
    expect(grabber()).toBeTruthy();
    expect(grabber()!.getAttribute("aria-hidden")).toBe("true");
    expect(grabber()!.title).toBe("Drag down to close");
    expect(content()!.hasAttribute("data-has-grabber")).toBe(true);
  });

  it("no grabber on the other sides, opted out, not dismissible, in a kiosk, or under another policy", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const props of [
      { content: { side: "end" } },
      { content: { side: "start" } },
      { content: { side: "top" } },
      { content: { side: "bottom", dragToDismiss: false } },
      { content: { side: "bottom", dismissible: false } },
      { content: { side: "bottom", density: "kiosk" } },
      { content: { side: "bottom" }, policy: { grabber: "bottom-sheet" } },
      { content: { side: "bottom" }, policy: { grabber: "none" } },
    ]) {
      await openWith(props);
      expect(grabber(), JSON.stringify(props)).toBeNull();
      cleanup();
    }
  });

  it("a pull past the threshold dismisses once with reason drag", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { side: "bottom", onDismiss } });
    const el = grabber()!;
    const at = (type: string, y: number, t: number) => {
      const e = new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientY: y });
      Object.defineProperty(e, "timeStamp", { value: t });
      el.dispatchEvent(e);
    };
    at("pointerdown", 10, 1);
    at("pointermove", 70, 200);
    at("pointermove", 130, 400);
    at("pointerup", 130, 400);
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "drag" });
  });

  it("resist: the grabber stays without its hint, and a pull never dismisses", async () => {
    const onDismiss = vi.fn();
    await openWith({ content: { side: "bottom", dragToDismiss: "resist", onDismiss } });
    const el = grabber()!;
    expect(el.title).toBe("");
    for (const [type, y] of [["pointerdown", 10], ["pointermove", 200], ["pointerup", 200]] as const)
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientY: y }));
    expect(onDismiss).not.toHaveBeenCalled();
    expect(content()).toBeTruthy();
  });

  it("a pull a controlled open refuses settles back: the sheet stays, onDismiss saw the drag", async () => {
    const onDismiss = vi.fn();
    await openWith({ refuseClose: true, content: { side: "bottom", onDismiss } });
    const el = grabber()!;
    const at = (type: string, y: number, t: number) => {
      const e = new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, clientY: y });
      Object.defineProperty(e, "timeStamp", { value: t });
      el.dispatchEvent(e);
    };
    at("pointerdown", 10, 1);
    at("pointermove", 70, 200);
    at("pointermove", 130, 400);
    at("pointerup", 130, 400);
    await waitFor(() => expect(content()!.hasAttribute("data-refused")).toBe(true));
    expect(content()).toBeTruthy();
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "drag" });
  });
});

describe("ui/sheet — a short window", () => {
  /** happy-dom matches no media query; here only the short one. */
  const shortWindow = () =>
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: query === "(height < 30rem)",
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );

  it("stamps data-short under 30rem of height, and only there", async () => {
    await openWith({ body: true });
    expect(content()!.hasAttribute("data-short")).toBe(false);
    cleanup();
    resetPresentationQueries();
    shortWindow();
    await openWith({ body: true });
    expect(content()!.hasAttribute("data-short")).toBe(true);
  });

  it("scrolls as one there, past a caller that clips the surface", () => {
    expect(css).toMatch(/\[data-short\]:has\([^{]*sheet-body[^{]*\) \{ overflow-y: auto !important; \}/);
  });
});

describe("ui/sheet — motion", () => {
  it("has no curve of its own: it arrives and leaves on the overlay motion", () => {
    expect(css).not.toMatch(/linear\(/);
    expect(css).not.toMatch(/transition(-duration|-timing-function)?:[^;]*--(dur-overlay|ease-spring|ease-exit)/);
  });
});
