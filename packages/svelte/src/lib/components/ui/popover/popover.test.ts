/**
 * Popover: one `open`, two surfaces. Which one shows (pointer, box, density,
 * OverlayScope), the trigger's ARIA in both, how each is left and where
 * focus goes, a flip while open, a refusing controlled `open`, and the
 * deprecated aliases.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Harness from "./popover.test.svelte";
import { loadPopoverSurface } from "./load-surface.svelte.js";
import InDialog from "./popover-in-dialog.test.svelte";
import { ScopeBox } from "../overlay/scope.svelte.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { FRAMED } from "../overlay-motion/framed.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

const real = window.matchMedia;
/** The device: a coarse pointer, a compact (under 40rem) or short viewport. */
function device(d: { coarse?: boolean; compact?: boolean; short?: boolean }) {
  const matches: Record<string, boolean | undefined> = {
    "(pointer: coarse)": d.coarse,
    "(width < 40rem)": d.compact,
    "(height < 30rem)": d.short,
    "(width < 768px)": d.compact,
  };
  window.matchMedia = ((query: string) => ({
    matches: matches[query] ?? false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  resetPresentationQueries();
}
const PHONE = { coarse: true, compact: true };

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
}

// There from the start; popover.surface-loading.test.ts is about the way there.
beforeAll(() => loadPopoverSurface());
beforeEach(() => resetPresentationQueries());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.matchMedia = real;
  resetPresentationQueries();
  setAuroraFallback();
  FakeWatcher.live = [];
});

const surface = () => document.querySelector<HTMLElement>("[data-popover-content]");
/** By slot: behind the sheet it is hidden from assistive technology, name and all. */
const trigger = () => document.querySelector<HTMLElement>('[data-slot="popover-trigger"]')!;
const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));

async function open(props: Record<string, unknown> = {}) {
  const view = render(Harness, { props });
  trigger().focus();
  await fireEvent.click(trigger());
  await waitFor(() => expect(surface()).toBeTruthy());
  await waitFor(() => expect(surface()!.contains(document.activeElement)).toBe(true));
  // bits-ui listens for a press outside a moment after it opens.
  await settle(20);
  return view;
}
const shown = () => (surface()!.dataset.slot === "sheet-content" ? "sheet" : "anchored");
const pressOutside = (el: Element) =>
  fireEvent.pointerDown(el, { clientX: 600, clientY: 600, button: 0, pointerType: "mouse" });

/**
 * The keydown of a Tab; true when the browser may move on from the element
 * that has focus then. A test DOM makes no such move: real Tab order across
 * a portal is a browser's to show.
 */
const tab = (back = false) =>
  fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: back });

// First in the file: the warning is said once per page.
describe("ui/popover: a content without a name", () => {
  it("warns, once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const said = () => warn.mock.calls.filter(([m]) => String(m).includes("has no name")).length;
    await open({ content: { "aria-label": "About the rate" } });
    expect(said()).toBe(0);
    cleanup();
    await open();
    expect(said()).toBe(1);
    cleanup();
    await open();
    expect(said()).toBe(1);
  });
});

describe("ui/popover: which surface", () => {
  it("stays anchored for a mouse in a narrow window", async () => {
    device({ compact: true });
    await open();
    expect(shown()).toBe("anchored");
    expect(surface()!.dataset.presentation).toBe("anchored");
  });
  it("stays anchored for a finger on a large screen", async () => {
    device({ coarse: true });
    await open();
    expect(shown()).toBe("anchored");
  });
  it.each([PHONE, { coarse: true, short: true }])("becomes a sheet for a finger on a small one %o", async (d) => {
    device(d);
    await open();
    expect(shown()).toBe("sheet");
    expect(surface()!.dataset.side).toBe("bottom");
    expect(surface()!.getAttribute("aria-modal")).toBe("true");
    expect(document.querySelector('[data-slot="sheet-grabber"]')).toBeTruthy();
  });
  it("stays anchored in a kiosk", async () => {
    device(PHONE);
    await open({ content: { density: "kiosk" } });
    expect(shown()).toBe("anchored");
  });
  it("measures the OverlayScope it sits in, not the window", async () => {
    device({ coarse: true });
    const scope = new ScopeBox();
    scope.measure(320, 600);
    await open({ scope });
    expect(shown()).toBe("sheet");
  });
  it.each(["anchored", "sheet"] as const)("presentation=%s forces it", async (presentation) => {
    device(presentation === "anchored" ? PHONE : {});
    await open({ content: { presentation } });
    expect(shown()).toBe(presentation);
  });
  it("keeps a FRAMED picture anchored", async () => {
    device(PHONE);
    render(Harness, { props: { open: true, content: { ...FRAMED } } });
    await waitFor(() => expect(surface()).toBeTruthy());
    expect(shown()).toBe("anchored");
  });
});

describe.each(["anchored", "sheet"] as const)("ui/popover: %s", (kind) => {
  beforeEach(() => device(kind === "sheet" ? PHONE : {}));

  it("tells the trigger's state and names the mounted surface", async () => {
    render(Harness);
    expect(trigger().getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().hasAttribute("aria-controls")).toBe(false);
    await fireEvent.click(trigger());
    await waitFor(() => expect(surface()).toBeTruthy());
    expect(shown()).toBe(kind);
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(trigger().getAttribute("aria-controls")).toBe(surface()!.id);
    expect(surface()!.getAttribute("role")).toBe("dialog");
  });

  it("takes its name from the Title and its description from the Description", async () => {
    await open({ parts: true });
    const title = screen.getByRole("heading", { level: 3, name: "Edit amount" });
    expect(surface()!.getAttribute("aria-labelledby")).toBe(title.id);
    expect(title.id).toBeTruthy();
    const described = surface()!.getAttribute("aria-describedby")!;
    expect(document.getElementById(described)?.textContent).toBe("Applies to this row.");
  });

  it("borrows the trigger's name without a Title", async () => {
    await open();
    expect(trigger().id).toBeTruthy();
    expect(surface()!.getAttribute("aria-labelledby")).toBe(trigger().id);
  });

  it("Esc closes it, reports once and returns focus to the trigger", async () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    await open({ onOpenChange, content: { onDismiss } });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(trigger());
    expect(onDismiss.mock.calls).toEqual([[{ reason: "escape" }]]);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("a press outside closes it and returns focus", async () => {
    const onDismiss = vi.fn();
    await open({ content: { onDismiss } });
    await pressOutside(screen.getByTestId("target"));
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(trigger());
    expect(onDismiss).toHaveBeenCalledWith({ reason: "outside" });
  });

  it("a press in a toast leaves it open", async () => {
    await open();
    await pressOutside(screen.getByTestId("undo"));
    await settle();
    expect(surface()?.dataset.state).toBe("open");
  });

  it("Close reports close-button, a cancel cancel", async () => {
    const onDismiss = vi.fn();
    await open({ parts: true, content: { onDismiss } });
    await fireEvent.click(screen.getByTestId("cancel"));
    await waitFor(() => expect(surface()).toBeNull());
    await fireEvent.click(trigger());
    await waitFor(() => expect(surface()).toBeTruthy());
    await fireEvent.click(screen.getByTestId("save"));
    await waitFor(() => expect(surface()).toBeNull());
    expect(onDismiss.mock.calls.map(([d]) => d.reason)).toEqual(["cancel", "close-button"]);
  });

  it("returnFocus wins over the trigger", async () => {
    await open({ content: { returnFocus: () => screen.getByTestId("after") } });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(screen.getByTestId("after"));
  });

  it("without a trigger focus returns to the anchor", async () => {
    render(Harness, { props: { open: true, noTrigger: true, cell: true, parts: true } });
    await waitFor(() => expect(surface()?.contains(document.activeElement)).toBe(true));
    await settle(20);
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(screen.getByTestId("cell"));
  });

  it("stays open when a controlled open refuses, and asks again", async () => {
    const onDismiss = vi.fn();
    await open({ refuse: true, content: { onDismiss } });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(onDismiss).toHaveBeenCalledTimes(1);
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it("completes a closing once", async () => {
    const onOpenChangeComplete = vi.fn();
    await open({ onOpenChangeComplete });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false));
    await settle();
    expect(onOpenChangeComplete.mock.calls.filter(([o]) => o === false)).toHaveLength(1);
  });

  it("onOpenAutoFocus and initialFocus place focus", async () => {
    await open({ parts: true, content: { initialFocus: () => screen.getByTestId("second") } });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("second")));
    cleanup();
    await open({
      parts: true,
      content: {
        onOpenAutoFocus: (e: Event) => {
          e.preventDefault();
          screen.getByTestId("second").focus();
        },
      },
    });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("second")));
  });
});

describe("ui/popover: focus goes in once per opening", () => {
  it("and stays where the person has moved it, also when a prop changes", async () => {
    const onOpenAutoFocus = vi.fn();
    const onCloseAutoFocus = vi.fn();
    const content = { onOpenAutoFocus, onCloseAutoFocus };
    const view = render(Harness, { props: { parts: true, content } });
    trigger().focus();
    await fireEvent.click(trigger());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("first")));
    // At once, as a fast Tab does: bits-ui has not marked its way in yet.
    const seen: unknown[] = [];
    screen.getByTestId("second").focus();
    const log = (e: FocusEvent) => seen.push(e.target);
    document.addEventListener("focusin", log);
    await settle();
    await view.rerender({ parts: true, content: { ...content, class: "w-80" } });
    await settle();
    document.removeEventListener("focusin", log);
    expect(seen).toEqual([]);
    expect(onOpenAutoFocus).toHaveBeenCalledTimes(1);
    expect(onCloseAutoFocus).not.toHaveBeenCalled();

    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(trigger()));
    await fireEvent.click(trigger());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("first")));
    expect(onOpenAutoFocus).toHaveBeenCalledTimes(2);
  });

  it("and stays inside when the pressed control goes with the content it swaps", async () => {
    await open({ drills: true });
    await fireEvent.click(screen.getByTestId("entry"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("back")));
    // A caller that places it itself keeps the last word.
    const place = () => requestAnimationFrame(() => screen.getByTestId("value").focus());
    await fireEvent.click(screen.getByTestId("back"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("entry")));
    screen.getByTestId("entry").addEventListener("click", place);
    await fireEvent.click(screen.getByTestId("entry"));
    await settle();
    expect(document.activeElement).toBe(screen.getByTestId("value"));
  });

  it("also where a press focuses no button (Safari)", async () => {
    await open({ drills: true });
    const entry = screen.getByTestId("entry");
    await fireEvent.pointerDown(entry);
    surface()!.focus();
    await fireEvent.click(entry);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("back")));
  });

  it("and is not fetched back from the page when nothing went away", async () => {
    const content = { interactOutsideBehavior: "ignore" };
    const view = await open({ parts: true, content });
    (document.activeElement as HTMLElement).blur();
    await view.rerender({ parts: true, content: { ...content, class: "w-80" } });
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("and goes back to the trigger after a closing the app first took back", async () => {
    await open({ parts: true, reverts: true });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });

  it("and back out when the app takes the open surface away", async () => {
    const view = await open({ parts: true });
    await view.rerender({ parts: true, removed: true });
    await waitFor(() => expect(surface()).toBeNull());
    await settle();
    expect(document.activeElement).toBe(trigger());
  });
});

describe("ui/popover: Tab leaves the anchored surface", () => {
  it("whose trigger is a dialog's last control: goes round to the dialog's first", async () => {
    render(InDialog);
    await fireEvent.click(await screen.findByRole("button", { name: "open" }));
    const inside = await screen.findByTestId("inside");
    inside.focus();
    expect(await tab()).toBe(false);
    expect(document.activeElement?.closest('[data-slot="dialog-close-anchor"]')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId("inside")).toBeNull());
    expect(document.activeElement?.closest('[data-slot="dialog-close-anchor"]')).toBeTruthy();
  });
  it("forward past the last control: closes, and the browser goes on from the trigger", async () => {
    const onDismiss = vi.fn();
    await open({ link: true, content: { onDismiss } });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("link")));
    expect(await tab()).toBe(true);
    expect(document.activeElement).toBe(trigger());
    screen.getByTestId("after").focus();
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(screen.getByTestId("after"));
    expect(onDismiss.mock.calls).toEqual([[{ reason: "outside" }]]);
  });
  it("backward from the first control: closes onto the trigger", async () => {
    await open({ link: true });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("link")));
    expect(await tab(true)).toBe(false);
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });
  it("between its own controls the browser moves", async () => {
    await open({ parts: true });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("first")));
    expect(await tab()).toBe(true);
    await settle();
    expect(document.activeElement).toBe(screen.getByTestId("first"));
    expect(surface()?.dataset.state).toBe("open");
  });
  it("a refusing open keeps focus inside", async () => {
    await open({ link: true, refuse: true });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("link")));
    expect(await tab()).toBe(false);
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    expect(document.activeElement).toBe(screen.getByTestId("link"));
  });
  it("focus placed on another control closes it and stays there", async () => {
    await open();
    screen.getByTestId("after").focus();
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(screen.getByTestId("after"));
  });
  it("onInteractOutside hears a focus move and can keep it open", async () => {
    const onInteractOutside = vi.fn((e: Event) => e.preventDefault());
    await open({ content: { onInteractOutside } });
    screen.getByTestId("after").focus();
    await settle();
    expect(onInteractOutside.mock.calls[0]![0].target).toBe(screen.getByTestId("after"));
    expect(surface()?.dataset.state).toBe("open");
  });
  it("focus in a toast or in an overlay opened from it is not outside", async () => {
    await open();
    screen.getByTestId("undo").focus();
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    const layer = document.createElement("div");
    layer.setAttribute("data-overlay-surface", "");
    layer.innerHTML = "<button>option</button>";
    document.body.append(layer);
    layer.querySelector("button")!.focus();
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    layer.remove();
  });
  it("one press on another control asks onInteractOutside once", async () => {
    const onInteractOutside = vi.fn((e: Event) => e.preventDefault());
    await open({ content: { onInteractOutside } });
    // As in a browser, the press moves focus before anything else runs.
    const pressed = pressOutside(screen.getByTestId("after"));
    screen.getByTestId("after").focus();
    await pressed;
    await settle();
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    expect(surface()?.dataset.state).toBe("open");
    // The next press is a question of its own.
    await pressOutside(screen.getByTestId("target"));
    await settle();
    expect(onInteractOutside).toHaveBeenCalledTimes(2);
  });
});

describe("ui/popover: a close leaves focus where the person is", () => {
  const shut = async () => {
    await fireEvent.click(screen.getByTestId("shut"));
    await waitFor(() => expect(surface()).toBeNull());
    await settle();
  };
  it("opened on hover while they type elsewhere", async () => {
    render(Harness, { props: { hover: true } });
    screen.getByTestId("after").focus();
    await fireEvent.pointerEnter(trigger(), { pointerType: "mouse" });
    await waitFor(() => expect(surface()).toBeTruthy());
    await settle();
    expect(document.activeElement).toBe(screen.getByTestId("after"));
    await shut();
    expect(document.activeElement).toBe(screen.getByTestId("after"));
  });
  it('initialFocus="none": focus never went in', async () => {
    render(Harness, { props: { open: true, content: { initialFocus: "none" } } });
    await waitFor(() => expect(surface()).toBeTruthy());
    // A toast is not outside, so the popover stays open.
    screen.getByTestId("undo").focus();
    await settle();
    await shut();
    expect(document.activeElement).toBe(screen.getByTestId("undo"));
  });
  it("focus left while an outside close was prevented", async () => {
    await open({ content: { onInteractOutside: (e: Event) => e.preventDefault() } });
    screen.getByTestId("after").focus();
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    await shut();
    expect(document.activeElement).toBe(screen.getByTestId("after"));
  });
  it("still inside: back to the trigger", async () => {
    await open();
    await shut();
    expect(document.activeElement).toBe(trigger());
  });
});

describe("ui/popover: inside a Dialog", () => {
  const dialog = () => document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
  async function openIn(onDialogDismiss: () => void) {
    render(InDialog, { props: { onDialogDismiss } });
    await waitFor(() => expect(dialog()).toBeTruthy());
    await settle();
    trigger().focus();
    await fireEvent.click(trigger());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("inside")));
    await settle();
  }
  it("Esc closes the popover, the next one the dialog", async () => {
    const dismissed = vi.fn();
    await openIn(dismissed);
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(surface()).toBeNull());
    await settle();
    expect(dialog()?.dataset.state).toBe("open");
    expect(dismissed).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger());
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(dialog()).toBeNull());
    expect(dismissed).toHaveBeenCalledTimes(1);
  });
  it("a press inside the popover dismisses neither", async () => {
    const dismissed = vi.fn();
    await openIn(dismissed);
    await pressOutside(screen.getByTestId("inside"));
    await settle();
    expect(surface()?.dataset.state).toBe("open");
    expect(dialog()?.dataset.state).toBe("open");
    expect(dismissed).not.toHaveBeenCalled();
  });
});

describe("ui/popover: the sheet", () => {
  beforeEach(() => device(PHONE));
  it("Back closes it", async () => {
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    const onDismiss = vi.fn();
    await open({ content: { onDismiss } });
    FakeWatcher.live.at(-1)!.onclose!(new Event("close"));
    await waitFor(() => expect(surface()).toBeNull());
    expect(onDismiss.mock.calls).toEqual([[{ reason: "back" }]]);
    expect(document.activeElement).toBe(trigger());
  });
  it("renders the Sheet's own parts", async () => {
    await open({ parts: true });
    for (const part of ["header", "title", "body", "footer"])
      expect(surface()!.querySelector(`[data-slot="sheet-${part}"]`), part).toBeTruthy();
    // The Sheet's layout does not read these two names, so they stay the Popover's.
    for (const part of ["description", "close"])
      expect(surface()!.querySelector(`[data-slot="popover-${part}"]`), part).toBeTruthy();
  });
});

describe("ui/popover: a flip while open", () => {
  it.each([
    ["anchored", "sheet", 900, 320],
    ["sheet", "anchored", 320, 900],
  ] as const)("%s to %s keeps focus by place and dismisses nothing", async (from, to, w0, w1) => {
    device({ coarse: true });
    const scope = new ScopeBox();
    scope.measure(w0, 600);
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    const onOpenChangeComplete = vi.fn();
    const refs: (HTMLElement | null)[] = [];
    await open({ scope, parts: true, onRef: (el: HTMLElement | null) => refs.push(el), onOpenChange, onOpenChangeComplete, content: { onDismiss } });
    expect(shown()).toBe(from);
    await settle();
    screen.getByTestId("second").focus();
    const completed = onOpenChangeComplete.mock.calls.length;
    scope.measure(w1, 600);
    await waitFor(() => expect(shown()).toBe(to));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("second")));
    await settle(80);
    expect(document.querySelectorAll("[data-popover-content]")).toHaveLength(1);
    expect(document.activeElement).toBe(screen.getByTestId("second"));
    expect(surface()!.hasAttribute("data-swap")).toBe(false);
    expect(refs.at(-1)).toBe(surface());
    expect(trigger().getAttribute("aria-controls")).toBe(surface()!.id);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(onOpenChange.mock.calls).toEqual([[true]]);
    expect(onOpenChangeComplete).toHaveBeenCalledTimes(completed);
    // The new surface is live: it still closes and returns focus.
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(surface()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });
});

describe("ui/popover: size, side and the deprecated aliases", () => {
  it("stamps the size, md by default, and the parts it holds", async () => {
    await open();
    expect(surface()!.dataset.size).toBe("md");
    expect(surface()!.hasAttribute("data-has-parts")).toBe(false);
    cleanup();
    await open({ parts: true, content: { size: "lg", matchTriggerWidth: true } });
    expect(surface()!.dataset.size).toBe("lg");
    for (const a of ["data-has-parts", "data-has-body", "data-has-footer", "data-match-trigger"])
      expect(surface()!.hasAttribute(a), a).toBe(true);
  });
  it.each([
    ["ltr", "end", "end"],
    ["rtl", "end", "end"],
    ["rtl", "start", "start"],
    ["rtl", "bottom", "bottom"],
  ] as const)("in %s side=%s lands on %s", async (dir, side, stamped) => {
    await open({ dir, content: { side, avoidCollisions: false } });
    await waitFor(() => expect(surface()!.dataset.side).toBe(stamped));
    expect(surface()!.closest("[data-bits-floating-content-wrapper]")!.getAttribute("dir")).toBe(dir);
  });
  it.each(["left", "right"] as const)("side=%s stays physical and warns once", async (side) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await open({ dir: "rtl", content: { side, avoidCollisions: false } });
    await waitFor(() => expect(surface()!.dataset.side).toBe(side));
    const said = warn.mock.calls.filter(([m]) => String(m).includes(`side="${side}"`));
    expect(said).toHaveLength(1);
    cleanup();
    await open({ dir: "rtl", content: { side } });
    expect(warn.mock.calls.filter(([m]) => String(m).includes(`side="${side}"`))).toHaveLength(1);
  });
  it("customAnchor, portalProps and Popover.Portal still work, with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await open({ content: { customAnchor: '[data-testid="cell"]', portalProps: { to: '[data-testid="target"]' } } });
    expect(screen.getByTestId("target").contains(surface())).toBe(true);
    cleanup();
    const { container } = await open({ content: { portalProps: { disabled: true } } });
    expect(container.contains(surface())).toBe(true);
    cleanup();
    await open({ portalWrapper: { to: '[data-testid="target"]' } });
    expect(screen.getByTestId("target").contains(surface())).toBe(true);
    const said = warn.mock.calls.map(([m]) => String(m)).join("\n");
    for (const name of ["customAnchor", "portalProps", "Popover.Portal"]) expect(said).toContain(name);
  });
  it("portal={null} renders in place", async () => {
    const { container } = await open({ content: { portal: null } });
    expect(container.contains(surface())).toBe(true);
  });
});
