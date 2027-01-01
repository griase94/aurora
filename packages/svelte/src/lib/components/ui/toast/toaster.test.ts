/**
 * The Toaster: one per document, placement from the overlay family's
 * compact switch and the writing direction, the inset, toasts queued before
 * it mounts, and the undo meter's stylesheet.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  TOAST_TOP_OFFSET,
} from "./Toaster.svelte";
import { toast as sonnerToast } from "svelte-sonner";
import type { ToastFace } from "./face.js";
import { besideColumn, followColumn } from "./place.js";
import { followModal, roomOver, type ModalRoom } from "./modal-room.js";
import { besideMenus, followMenus } from "./menu-room.js";
import { HEARD_MS } from "./modal-speech.js";
import { toast } from "./toast.js";
import { undoToast } from "./undo-toast.js";
import ToasterInRoot from "./ToasterInRoot.test.svelte";
import { AURORA_CONTEXT_KEY, type AuroraContext } from "../_shared/aurora-context.js";
import { createAuroraContext } from "../_shared/aurora-context.svelte.js";
import { pushOpenModal, topModal } from "../overlay/modal-stack.js";
import { resetPresentationQueries } from "../overlay/presentation.svelte.js";

const { announceSpy } = vi.hoisted(() => ({ announceSpy: vi.fn() }));
// The real announcer, watched: only the Toaster may call it, and only over an open modal.
vi.mock("../../../a11y/announce.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../a11y/announce.js")>();
  return {
    ...real,
    announce: (...args: Parameters<typeof real.announce>) => {
      announceSpy(...args);
      return real.announce(...args);
    },
  };
});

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
  // svelte-sonner removes a dismissed toast 200 ms later: let that pass
  // before the next test mounts its own Toaster.
  await new Promise((r) => setTimeout(r, 250));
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

  it("measures its toasts again when the stack gets another width", async () => {
    stubMatchMedia();
    const resized: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(changed: () => void) {
          resized.push(changed);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    // A toast is 60px high in a wide stack; its text wraps to 100px in a narrow one.
    let width = 356;
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => width);
    const height = () => (width < 300 ? 100 : 60);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(height);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: height(), width, height: height() }) as DOMRect,
    );
    render(Toaster);
    toast.critical("First");
    toast.critical("Second");
    await settle();
    const behind = () =>
      document
        .querySelector<HTMLElement>('[data-sonner-toast][data-index="1"]')!
        .style.getPropertyValue("--offset");
    const wide = Number.parseFloat(behind());
    width = 288;
    for (const changed of resized) changed();
    await settle();
    expect(Number.parseFloat(behind()) - wide).toBe(40);
    // Nothing holds the stack open, so it is a deck again.
    expect(document.querySelector('[data-sonner-toast][data-expanded="true"]')).toBeNull();
  });

  it("offsets the stack by --au-toast-inset, which defaults to the shell's bottom inset", async () => {
    expect(TOAST_BOTTOM_OFFSET).toContain(
      "var(--au-toast-inset, var(--toaster-inset, max(var(--au-app-shell-inset-bottom, 0px), ",
    );
    // A docked SelectionBar or a pinned bar holds the safe area in its own
    // height: with the base offset taken out again, the stack stands 1rem above.
    expect(TOAST_BOTTOM_OFFSET).toContain(
      "max(var(--au-selection-bar-dock-h, 0px), var(--au-pinned-foot-h, 0px)) + 1rem - max(env(safe-area-inset-bottom, 0px), 1rem)",
    );
    expect(TOAST_BOTTOM_OFFSET).toContain("var(--_au-toast-kb, 0px)");
    stubMatchMedia();
    render(Toaster);
    toast("Inset");
    await settle();
    expect(list()?.style.getPropertyValue("--offset-bottom")).toBe(TOAST_BOTTOM_OFFSET);
  });

  describe("the place by the page and the window", () => {
    /** happy-dom lays nothing out: a column that ends at `right` in a window `width` wide. */
    function page(right: number, width: number) {
      const column = document.createElement("div");
      column.setAttribute("data-slot", "page-shell-column");
      column.getBoundingClientRect = () => ({ left: 240, right, width: right - 240 }) as DOMRect;
      document.body.append(column);
      vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(width);
      vi.stubGlobal("innerWidth", width);
      return column;
    }
    const at = () => `${list()?.dataset.yPosition} ${list()?.dataset.xPosition}`;

    it.each([
      ["one px short of a very wide window", 1568, 2239, "bottom right"],
      ["a very wide window", 1568, 2240, "top right"],
      ["an ultrawide", 1568, 3440, "top right"],
      ["a page that ends right before the corner", 2180, 2560, "top right"],
      ["a page that runs on into the corner", 2181, 2560, "bottom right"],
    ])("without a position: %s", async (_name, right, width, expected) => {
      stubMatchMedia();
      const column = page(right, width);
      render(Toaster);
      toast("Placed");
      await settle();
      expect(at()).toBe(expected);
      expect(inset()).toBe("24px");
      column.remove();
    });

    it("holds its corner and its toasts while the page changes, and gives it back once", async () => {
      stubMatchMedia();
      const column = page(1568, 2560);
      render(Toaster);
      toast("Saved");
      await settle();
      const item = document.querySelector("[data-sonner-toast]");
      const ends = async (right: number) => {
        column.getBoundingClientRect = () => ({ left: 240, right, width: right - 240 }) as DOMRect;
        window.dispatchEvent(new Event("resize"));
        await settle();
      };
      await ends(2180);
      expect(at()).toBe("top right");
      expect(item?.isConnected).toBe(true);
      // The next page has its main button in the corner.
      await ends(2500);
      expect(at()).toBe("bottom right");
      await ends(1568);
      expect(at()).toBe("bottom right");
      column.remove();
    });

    it("lets go of a focused toast when its list goes with the corner", async () => {
      stubMatchMedia();
      const column = page(1568, 2560);
      render(Toaster);
      toast("Saved");
      await settle();
      list()!.focus();
      await settle();
      expect(list()?.hasAttribute("data-focus-hold")).toBe(true);
      vi.stubGlobal("innerWidth", 1440);
      window.dispatchEvent(new Event("resize"));
      await settle();
      expect(at()).toBe("bottom right");
      expect(list()?.hasAttribute("data-focus-hold")).toBe(false);
      expect(document.querySelector('[data-sonner-toast][data-expanded="true"]')).toBeNull();
      column.remove();
    });

    it.each([
      ["no menu", [], 0],
      ["a menu in the corner", [{ near: 24, far: 224, top: 60, bottom: 200 }], 240],
      ["a submenu beside it", [{ near: 220, far: 420, top: 90, bottom: 200 }, { near: 24, far: 224, top: 60, bottom: 200 }], 436],
      ["a menu far from the corner", [{ near: 900, far: 1100, top: 60, bottom: 200 }], 0],
      ["a menu below the stack", [{ near: 24, far: 224, top: 400, bottom: 600 }], 0],
      ["a menu that leaves no room", [{ near: 24, far: 2300, top: 60, bottom: 200 }], 0],
    ])("beside an open menu: %s", (_name, menus, end) => {
      expect(besideMenus(menus, 92, 2560)).toBe(end);
    });

    it("starts from where the stack stands: a menu it is clear of moves nothing", () => {
      const menu = { near: 24, far: 224, top: 60, bottom: 200 };
      expect(besideMenus([menu], 92, 3440, 700)).toBe(0);
      expect(besideMenus([{ ...menu, far: 800 }], 92, 3440, 700)).toBe(816);
    });

    it("steps aside for an open menu, not for a tooltip or a closed surface", async () => {
      vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(2560);
      const wrapper = document.createElement("div");
      wrapper.setAttribute("data-bits-floating-content-wrapper", "");
      wrapper.getBoundingClientRect = () => ({ left: 2336, right: 2536, top: 20, bottom: 200, width: 200 }) as DOMRect;
      const surface = document.createElement("div");
      wrapper.append(surface);
      const ends: number[] = [];
      const stop = followMenus(document.createElement("div"), "ltr", 24, (end) => ends.push(end));
      surface.dataset.slot = "tooltip-content";
      document.body.append(wrapper);
      await settle();
      expect(ends.at(-1)).toBe(0);
      surface.dataset.slot = "dropdown-menu-content";
      surface.dataset.state = "open";
      await settle();
      expect(ends.at(-1)).toBe(240);
      surface.dataset.state = "closed";
      await settle();
      expect(ends.at(-1)).toBe(0);
      stop();
      wrapper.remove();
    });

    it("takes the top end corner of a very wide window without a PageShell, mirrored in RTL", async () => {
      stubMatchMedia();
      vi.stubGlobal("innerWidth", 3440);
      const host = document.createElement("div");
      host.setAttribute("dir", "rtl");
      document.body.append(host);
      render(Toaster, { target: host });
      await settle();
      toast("Alone");
      await settle();
      expect(at()).toBe("top left");
      host.remove();
    });

    it.each([
      [{ position: "bottom-end" }, "bottom right"],
      [{ position: "bottom-center" }, "bottom center"],
      [{ anchor: "window" }, "bottom right"],
      [{ anchor: "page" }, "bottom right"],
    ] as const)("keeps the app's own word on a very wide window: %o", async (props, expected) => {
      stubMatchMedia();
      const column = page(1568, 3440);
      render(Toaster, { props });
      toast("Named");
      await settle();
      expect(at()).toBe(expected);
      if (props.anchor !== "page" && expected !== "bottom center") expect(inset()).toBe("24px");
      column.remove();
    });

    it("stands under the shell's top bar, or an app's own inset", async () => {
      stubMatchMedia();
      render(Toaster, { props: { position: "top-end" } });
      toast("Under the bar");
      await settle();
      expect(list()?.style.getPropertyValue("--offset-top")).toBe(TOAST_TOP_OFFSET);
      expect(TOAST_TOP_OFFSET).toContain("var(--au-toast-inset-top, var(--_au-toast-bar, 0px))");
    });

    const inset = () => list()?.style.getPropertyValue("--offset-right");

    it.each([
      ["a very wide window", 1568, 3440, "1516px"],
      ["a page that reaches the corner", 1440, 1440, "24px"],
      ["too little room beside the page", 1568, 1940, "24px"],
      ["a narrow form page at 1440", 1040, 1440, "24px"],
      ["a narrow form page at 1920", 1280, 1920, "24px"],
      ["the corner exactly a toast away", 1568, 2280, "356px"],
    ])("anchor=page: %s", async (_name, right, width, expected) => {
      stubMatchMedia();
      const column = page(right, width);
      render(Toaster, { props: { anchor: "page" } });
      toast("Placed");
      await settle();
      expect(inset()).toBe(expected);
      column.remove();
    });

    it("keeps the corner for anchor=window, and for anchor=page without a PageShell", async () => {
      stubMatchMedia();
      const column = page(1568, 3440);
      const first = render(Toaster, { props: { anchor: "window" } });
      toast("Corner");
      await settle();
      expect(inset()).toBe("24px");
      first.unmount();
      column.remove();
      render(Toaster, { props: { anchor: "page" } });
      toast("No page");
      await settle();
      expect(inset()).toBe("24px");
    });

    describe("while a toast shows", () => {
      /** The observer's callback and what it watches. */
      function watch() {
        const seen = { targets: new Set<Element>(), fire: () => {} };
        vi.stubGlobal(
          "ResizeObserver",
          class {
            constructor(run: () => void) {
              seen.fire = run;
            }
            observe = (el: Element) => void seen.targets.add(el);
            unobserve = (el: Element) => void seen.targets.delete(el);
            disconnect = () => seen.targets.clear();
          },
        );
        return seen;
      }
      afterEach(() => vi.unstubAllGlobals());

      it("follows a column that moves at its own width, through its frame", () => {
        const seen = watch();
        const column = page(1568, 3440);
        const frame = document.createElement("div");
        frame.setAttribute("data-page-shell", "");
        document.body.append(frame);
        frame.append(column);
        const insets: (number | null)[] = [];
        const stop = followColumn("ltr", (inset) => insets.push(inset));
        expect(seen.targets).toContain(frame);
        // A sidebar closes: the column stands 200px further to the start.
        column.getBoundingClientRect = () => ({ left: 40, right: 1368, width: 1328 }) as DOMRect;
        seen.fire();
        expect(insets).toEqual([1516, 1716]);
        stop();
        expect(seen.targets.size).toBe(0);
        frame.remove();
      });

      it("finds a column that comes later, and passes over a hidden one", () => {
        const seen = watch();
        const hidden = document.createElement("div");
        hidden.setAttribute("data-slot", "page-shell-column");
        hidden.getBoundingClientRect = () => ({ left: 0, right: 0, width: 0 }) as DOMRect;
        document.body.append(hidden);
        const insets: (number | null)[] = [];
        const stop = followColumn("ltr", (inset) => insets.push(inset));
        expect(seen.targets).toContain(document.body);
        const column = page(1568, 3440);
        seen.fire();
        expect(insets).toEqual([null, 1516]);
        stop();
        hidden.remove();
        column.remove();
      });

      it("measures once in a browser without ResizeObserver", () => {
        vi.stubGlobal("ResizeObserver", undefined);
        const column = page(1568, 3440);
        const insets: (number | null)[] = [];
        followColumn("ltr", (inset) => insets.push(inset))();
        expect(insets).toEqual([1516]);
        column.remove();
      });
    });

    it("mirrors in a right-to-left page", () => {
      expect(besideColumn({ left: 1900, right: 3200 }, 3440, "rtl")).toBe(1544);
      expect(besideColumn({ left: 0, right: 1200 }, 1440, "rtl")).toBeNull();
    });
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

  it("draws two toasts raised in one tick, both inside a live region", async () => {
    stubMatchMedia();
    render(Toaster);
    toast("First");
    toast.success("Second");
    await settle();
    for (const text of ["First", "Second"]) {
      const item = [...document.querySelectorAll("[data-sonner-toast]")].find((el) => el.textContent?.includes(text));
      expect(item, text).toBeTruthy();
      expect(item!.parentElement!.closest('[aria-live]:not([aria-live="off"])'), text).toBeTruthy();
    }
  });

  it("speaks a critical toast assertively, from its own list item", async () => {
    stubMatchMedia();
    render(Toaster);
    toast.critical("Disk full", { important: false });
    toast.info("Heads up");
    await settle();
    const item = (text: string) =>
      [...document.querySelectorAll("[data-sonner-toast]")].find((el) => el.textContent?.includes(text))!;
    expect(item("Disk full").getAttribute("aria-live")).toBe("assertive");
    expect(item("Heads up").getAttribute("aria-live")).toBe("polite");
    expect(document.querySelector("section[aria-live]")!.getAttribute("aria-live")).toBe("polite");
  });

  it("changes the text inside the toast's list item on a description-only update", async () => {
    stubMatchMedia();
    render(Toaster);
    const id = toast("Uploading", { description: "1 of 3" });
    await settle();
    toast.update(id, { description: "2 of 3" });
    await settle();
    const item = document.querySelector<HTMLElement>("[data-sonner-toast]")!;
    expect(item.tagName).toBe("LI");
    expect(item.textContent).toContain("2 of 3");
    expect(item.textContent).not.toContain("1 of 3");
    expect(item.closest("section")!.getAttribute("aria-relevant")).toBe("additions text");
  });

  it("any number of toasts leave at once, and each says so once", async () => {
    // svelte-sonner 1.1.1 throws when three leave in one update (leave.ts).
    const thrown = vi.fn((e: ErrorEvent) => e.preventDefault());
    window.addEventListener("error", thrown);
    stubMatchMedia();
    render(Toaster);
    const gone: string[] = [];
    const raise = (names: string[]) => names.map((name) => toast(name, { onDismiss: () => gone.push(name) }));
    const left = async () => {
      await settle();
      await new Promise((r) => setTimeout(r, 250));
      expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(0);
      return gone.splice(0).sort();
    };
    raise(["One", "Two", "Three", "Four"]);
    await settle();
    toast.dismiss();
    expect(await left()).toEqual(["Four", "One", "Three", "Two"]);

    const ids = raise(["Five", "Six", "Seven"]);
    await settle();
    ids.forEach((id) => toast.dismiss(id));
    // One that was not on show does not close the toast raised with its id next.
    toast.dismiss("upload");
    toast.critical("Upload failed", { id: "upload" });
    await settle();
    await new Promise((r) => setTimeout(r, 250));
    expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
    toast.dismiss("upload");
    expect(await left()).toEqual(["Five", "Seven", "Six"]);
    window.removeEventListener("error", thrown);
    expect(thrown).not.toHaveBeenCalled();
  });

  it("makes no announcement of its own: the toast list speaks", async () => {
    announceSpy.mockClear();
    stubMatchMedia();
    render(Toaster);
    const gone = async () => {
      toast.dismiss();
      await settle();
      await new Promise((r) => setTimeout(r, 250));
    };
    toast("Saved");
    await settle();
    await gone();
    toast.critical("Disk full");
    await settle();
    await gone();
    const id = toast.loading("Sending");
    await settle();
    toast.update(id, { tone: "success", message: "Sent" });
    await settle();
    await gone();
    undoToast("Archived", { onUndo: () => ({ ok: true }) });
    await settle();
    const undo = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="toast-action"]')].find((b) =>
      b.textContent?.includes("Undo"),
    );
    expect(undo).toBeTruthy();
    undo!.click();
    await settle();
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it("still speaks a toast raised through svelte-sonner directly", async () => {
    stubMatchMedia();
    render(Toaster);
    sonnerToast("Direct");
    await settle();
    const item = [...document.querySelectorAll("[data-sonner-toast]")].find((el) => el.textContent?.includes("Direct"));
    expect(item).toBeTruthy();
    expect(item!.closest('[aria-live]:not([aria-live="off"])')).toBeTruthy();
  });

  it("caps the visible toasts at `limit`", async () => {
    stubMatchMedia();
    render(Toaster, { props: { limit: 2 } });
    for (let i = 0; i < 5; i++) toast(`Toast ${i}`);
    await settle();
    expect(document.querySelectorAll('[data-sonner-toast][data-visible="true"]')).toHaveLength(2);
  });
});

/** Whether a toast with this title is on screen and not leaving. */
const shown = (title: string) =>
  [...document.querySelectorAll<HTMLElement>("[data-sonner-toast]")].some(
    (el) => el.dataset["removed"] !== "true" && el.querySelector("[data-title]")?.textContent === title,
  );

/** Fake time: `pass(ms)` runs the timers and the updates they cause. */
function fakeTime() {
  vi.useFakeTimers();
  return async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    await tick();
  };
}

describe("what its tints lie on", () => {
  it("an overlay, but not where the toast is itself the tinted surface", () => {
    const plane = (face: ToastFace) => {
      render(Toaster, { props: { face } });
      const found = document.querySelector<HTMLElement>('[data-slot="toaster"]')!.dataset["auroraPlane"];
      cleanup();
      return found;
    };
    expect(plane("panel")).toBe("overlay");
    expect(plane("quiet")).toBe("overlay");
    expect(plane("tint")).toBeUndefined();
  });
});

describe("the face", () => {
  const face = () => list()?.getAttribute("data-face");
  const mountIn = async (toastFace: ToastFace | undefined, own?: ToastFace) => {
    stubMatchMedia();
    const ctx = createAuroraContext({ toastFace });
    render(Toaster, { props: own ? { face: own } : {}, context: new Map([[AURORA_CONTEXT_KEY, ctx]]) });
    toast.success("Saved");
    await settle();
    return ctx;
  };

  it("is panel unless the app or the Toaster names one; the Toaster wins", async () => {
    await mountIn(undefined);
    expect(face()).toBe("panel");
    cleanup();
    await mountIn("quiet");
    expect(face()).toBe("quiet");
    cleanup();
    await mountIn("quiet", "tint");
    expect(face()).toBe("tint");
  });

  it("comes from AuroraRoot, through a nested provider", async () => {
    stubMatchMedia();
    render(ToasterInRoot, { props: { toastFace: "quiet" } });
    toast.success("Saved");
    await settle();
    expect(face()).toBe("quiet");
  });

  it("follows the app's setting while a toast is on screen", async () => {
    const ctx = await mountIn("tint");
    ctx.update({ toastFace: "panel" });
    await settle();
    expect(face()).toBe("panel");
    expect(list()!.getAttribute("style")).toContain("--success-bg: var(--au-surface-overlay)");
  });
});

describe("the app's toast lifetimes", () => {
  afterEach(() => void vi.useRealTimers());

  it("time a toast; a nested provider's keys win over the outer one's", async () => {
    stubMatchMedia();
    const pass = fakeTime();
    render(ToasterInRoot, { props: { outer: { short: 3000, long: 5000 }, inner: { short: 4000 } } });
    await pass(0);
    toast.success("Short");
    toast.warn("Long");
    await pass(3900);
    expect(shown("Short")).toBe(true);
    await pass(200);
    expect(shown("Short")).toBe(false);
    expect(shown("Long")).toBe(true);
    await pass(1000);
    expect(shown("Long")).toBe(false);
  });

  it("reach a toast raised before the Toaster mounted", async () => {
    stubMatchMedia();
    const pass = fakeTime();
    toast.critical("Raised early");
    render(ToasterInRoot, { props: { outer: { tone: { critical: 2000 } } } });
    await pass(100);
    expect(shown("Raised early")).toBe(true);
    await pass(2000);
    expect(shown("Raised early")).toBe(false);
  });

  it("follow a run-time change: a new toast and an updated one, without raising a toast again", async () => {
    stubMatchMedia();
    const pass = fakeTime();
    let ctx: AuroraContext | undefined;
    render(ToasterInRoot, {
      props: { outer: { short: 3000 }, onContext: (c: AuroraContext) => (ctx = c), effectToast: "From an effect" },
    });
    await pass(0);
    expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
    ctx!.update({ toastLifetimes: { short: 20000 } });
    await pass(0);
    expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
    toast("After");
    await pass(3100);
    expect(shown("From an effect")).toBe(false);
    expect(shown("After")).toBe(true);
    await pass(17000);
    expect(shown("After")).toBe(false);
  });

  it("time what an undo toast settles to", async () => {
    stubMatchMedia();
    const pass = fakeTime();
    render(ToasterInRoot, { props: { outer: { short: 2000, tone: { critical: "short" } } } });
    await pass(0);
    undoToast("Archived", { onUndo: () => ({ ok: false, error: "Booked meanwhile" }) });
    await pass(3000);
    expect(shown("Archived")).toBe(true);
    document.querySelector<HTMLButtonElement>('[data-slot="toast-action"]')!.click();
    await pass(100);
    expect(shown("Booked meanwhile")).toBe(true);
    await pass(2000);
    expect(shown("Booked meanwhile")).toBe(false);
  });
});

describe("every timer pauses (WCAG 2.2.1)", () => {
  afterEach(() => void vi.useRealTimers());

  /** A mounted Toaster with one 8 s toast that has run for 5 s. */
  async function running() {
    stubMatchMedia();
    const pass = fakeTime();
    render(Toaster);
    await pass(0);
    toast("Saved");
    await pass(5000);
    return pass;
  }
  /** Held far past its 8 s, then let go: the remaining 3 s run, no more and no less. */
  async function holds(pass: (ms: number) => Promise<void>, hold: () => void, release: () => void) {
    hold();
    await pass(60_000);
    expect(shown("Saved")).toBe(true);
    release();
    await pass(2800);
    expect(shown("Saved")).toBe(true);
    await pass(400);
    expect(shown("Saved")).toBe(false);
  }

  it("while the pointer is over the stack", async () => {
    const pass = await running();
    await holds(
      pass,
      () => list()!.dispatchEvent(new MouseEvent("mouseenter")),
      () => list()!.dispatchEvent(new MouseEvent("mouseleave")),
    );
  });

  it("while keyboard focus is in the stack", async () => {
    const pass = await running();
    await holds(
      pass,
      () => list()!.focus(),
      () => list()!.blur(),
    );
  });

  it("until Escape lets go of the focus hold", async () => {
    const pass = await running();
    await holds(
      pass,
      () => list()!.focus(),
      () => list()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })),
    );
  });

  it("while the page is hidden", async () => {
    const pass = await running();
    const hidden = vi.spyOn(document, "hidden", "get");
    const set = (value: boolean) => {
      hidden.mockReturnValue(value);
      document.dispatchEvent(new Event("visibilitychange"));
    };
    await holds(
      pass,
      () => set(true),
      () => set(false),
    );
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

  it("draws the panel inside the ring, out of the flow, on a hook", () => {
    const { rules } = stylesheet();
    const panel = rules.filter((r) => r.selectors.some((s) => s.includes('[data-face="panel"]')));
    const surface = panel.find((r) => r.body.includes("--au-toast-panel-size"))!;
    expect(surface.body).toMatch(/var\(--au-toast-panel-size, 48px\)/);
    expect(surface.body).toMatch(/box-shadow: var\(--elev-3\)/);
    // A short text shares its line with the action, with an icon or without: a
    // fixed basis would always push it down on a narrow phone.
    const text = panel.find((r) => r.selectors.some((s) => s.endsWith('[data-styled="true"] [data-content]')))!;
    expect(text.body).toMatch(/flex-basis: auto/);
    const box = panel.find((r) => r.body.includes("position: absolute"))!;
    expect(box.selectors[0]).toContain("[data-icon]");
    expect(box.body).toMatch(/inset-block: 1px;\s*inset-inline-start: 1px;/);
    expect(box.body).toMatch(/align-items: var\(--au-toast-icon-align, center\)/);
    // The panel spans the toast's height, and fades with the text as the deck opens.
    expect(box.body).toMatch(/align-self: stretch/);
    expect(box.body).toMatch(/opacity var\(--dur-overlay\)/);
  });

  it("keeps an edge on every face in forced colours, after the panel dropped its border", () => {
    const { css } = stylesheet();
    const forced = css.slice(css.indexOf("forced-colors: active"));
    expect(forced).toMatch(/\[data-sonner-toaster\]\[data-face\] \[data-sonner-toast\]\[data-styled="true"\]\) \{\s*border: 1px solid CanvasText/);
    expect(css.indexOf("forced-colors: active")).toBeGreaterThan(css.indexOf("border: 0;\n\t\tbox-shadow: var(--elev-3)"));
  });

  it("starts an action under the text where the text starts, and gives it an edge in forced colours", () => {
    const { css } = stylesheet();
    const action = String.raw`\[data-sonner-toast\]\[data-styled="true"\] \[data-slot="toast-action"\]\) \{[^}]*`;
    expect(css).toMatch(new RegExp(String.raw`\[data-face="panel"\] ${action}margin-inline: 0;`));
    expect(css.slice(css.indexOf("forced-colors: active"))).toMatch(new RegExp(`${action}border: 1px solid ButtonText`));
  });

  it("insets the close X at the inline end", () => {
    const { rules } = stylesheet();
    const close = rules.find((r) => r.selectors.some((s) => s.endsWith("[data-close-button]")) && r.body.includes("inset-inline-end"))!;
    expect(close.body).toMatch(/left: auto;\s*right: auto;\s*inset-inline-end: 12px;/);
    expect(close.body).toMatch(/transform: none/);
  });

  it("outweighs svelte-sonner's close button, so the order of the stylesheets decides nothing", () => {
    const close = stylesheet()
      .rules.flatMap((r) => r.selectors)
      .filter((s) => /\[data-close-button\](:[a-z-]+)?$/.test(s));
    expect(close.length).toBeGreaterThan(0);
    for (const selector of close) expect(selector).toMatch(/^\[data-sonner-toaster\]\[data-face\] /);
  });

  it("takes the page's typeface back from svelte-sonner", () => {
    const list = stylesheet().rules.find((r) => r.body.includes("--au-toast-layer"))!;
    expect(list.body).toMatch(/font-family: inherit/);
  });

  it("drains the undo meter towards the start in a right-to-left page", () => {
    const rtl = stylesheet().rules.find((r) => r.selectors.some((s) => s.includes('[dir="rtl"]') && s.includes("toast-undo-meter")))!;
    expect(rtl.body).toMatch(/background-position: right bottom/);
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

  it("reduced motion changes no lifetime: only the meter's drawing is off", () => {
    const { css } = stylesheet();
    const reduced = css.slice(css.indexOf("prefers-reduced-motion: reduce"), css.indexOf("@keyframes"));
    expect(reduced).not.toContain("--undo-ms");
    expect(reduced.match(/[\w-]+(?=: [^;{}]+;)/g)).toEqual(["background-image", "animation-name"]);
  });
});

describe("over an open modal", () => {
  /** A modal surface as Dialog.Content stamps it, on the stack of open ones. */
  function openModal(attrs: Record<string, string> = {}) {
    const el = document.createElement("div");
    for (const [k, v] of Object.entries({ "aria-modal": "true", ...attrs })) el.setAttribute(k, v);
    document.body.append(el);
    const off = pushOpenModal(el);
    return () => {
      off();
      el.remove();
    };
  }
  const regions = () => [...document.querySelectorAll('[data-slot="toaster"] [aria-live]')];
  const voices = () => regions().map((r) => r.getAttribute("aria-live"));
  /** The clock runs on by `ms`; timers stay real. */
  let ahead = 0;
  const later = (ms: number) => void (ahead += ms);
  beforeEach(() => {
    ahead = 0;
    const now = Date.now.bind(Date);
    vi.spyOn(Date, "now").mockImplementation(() => now() + ahead);
  });

  it("a toast is spoken from inside the modal, once, and the list is silent", async () => {
    stubMatchMedia();
    render(Toaster);
    await settle();
    announceSpy.mockClear();
    const close = openModal();
    toast.critical("Not saved", { description: "The connection was lost." });
    await settle();
    expect(announceSpy).toHaveBeenCalledExactlyOnceWith("Not saved. The connection was lost.", {
      from: topModal(),
      politeness: "assertive",
    });
    expect(voices().length).toBeGreaterThan(1);
    expect(new Set(voices())).toEqual(new Set(["off"]));
    close();
    // The list has its voice back, each region the one it had.
    expect(voices()).toContain("polite");
    expect(voices()).toContain("assertive");
    expect(voices()).not.toContain("off");
  });

  it("a toast that stood there before the modal opened is not read again; one that changes is", async () => {
    stubMatchMedia();
    render(Toaster);
    const id = toast("Uploading");
    await settle();
    announceSpy.mockClear();
    later(HEARD_MS);
    const close = openModal();
    await settle();
    expect(announceSpy).not.toHaveBeenCalled();
    toast.update(id, { message: "Uploaded" });
    await settle();
    expect(announceSpy).toHaveBeenCalledExactlyOnceWith("Uploaded", { from: topModal(), politeness: "polite" });
    close();
  });

  it("a toast that turns critical is spoken once, urgently, and the list keeps the new voice", async () => {
    stubMatchMedia();
    render(Toaster);
    const close = openModal();
    const id = toast.loading("Sending");
    await settle();
    announceSpy.mockClear();
    later(HEARD_MS);
    toast.update(id, { message: "Not sent", tone: "critical" });
    await settle();
    expect(announceSpy).toHaveBeenCalledExactlyOnceWith("Not sent", { from: topModal(), politeness: "assertive" });
    expect(new Set(voices())).toEqual(new Set(["off"]));
    close();
    expect(document.querySelector("[data-sonner-toast]")!.getAttribute("aria-live")).toBe("assertive");
  });

  it("toasts of one moment are one message, the urgent one first; one right after waits for its turn", async () => {
    stubMatchMedia();
    render(Toaster);
    await settle();
    const close = openModal();
    announceSpy.mockClear();
    toast.success("Saved");
    toast.critical("Not sent");
    await settle();
    expect(announceSpy).toHaveBeenCalledExactlyOnceWith("Not sent. Saved", { from: topModal(), politeness: "assertive" });
    toast("Draft kept");
    await settle();
    expect(announceSpy).toHaveBeenCalledOnce();
    await vi.waitFor(() =>
      expect(announceSpy).toHaveBeenLastCalledWith("Draft kept", { from: topModal(), politeness: "polite" }),
    );
    close();
  });

  it("a toast raised just before the modal closes, or opens, is said again from the new place", async () => {
    stubMatchMedia();
    render(Toaster);
    await settle();
    const close = openModal();
    toast.success("Saved");
    await settle();
    later(200);
    announceSpy.mockClear();
    close();
    expect(announceSpy).toHaveBeenCalledExactlyOnceWith("Saved", { from: document.body, politeness: "polite" });
    later(HEARD_MS);
    toast("Link copied");
    await settle();
    announceSpy.mockClear();
    const closeNext = openModal();
    expect(announceSpy).toHaveBeenCalledExactlyOnceWith("Link copied", { from: topModal(), politeness: "polite" });
    closeNext();
  });

  it("a toast raised as the modal closes belongs to the page: the list speaks it", async () => {
    stubMatchMedia();
    render(Toaster);
    await settle();
    announceSpy.mockClear();
    const close = openModal();
    toast.success("Saved");
    close();
    await settle();
    expect(announceSpy).not.toHaveBeenCalled();
    expect(voices()).not.toContain("off");
  });

  /** A surface with a layout, which jsdom does not give it. */
  function surface(data: Record<string, string>, width: number, height: number, footer = 0) {
    const el = document.createElement("div");
    Object.assign(el.dataset, data);
    Object.defineProperties(el, { offsetWidth: { value: width }, offsetHeight: { value: height } });
    if (footer) {
      const foot = document.createElement("div");
      foot.dataset.slot = data.slot!.replace("content", "footer");
      Object.defineProperty(foot, "offsetHeight", { value: footer });
      el.append(foot);
    }
    return el;
  }
  const phone = { width: 390, height: 844 };
  const desktop = { width: 1440, height: 900 };
  const onPhone = { compact: true, end: true, top: false, inset: 24 };
  const atEnd = { compact: false, end: true, top: false, inset: 24 };
  const docked = { slot: "dialog-content", presentation: "docked" };
  const side = (s: string) => ({ slot: "sheet-content", presentation: "sheet", side: s });

  it.each([
    ["on a docked dialog", surface(docked, 390, 300, 92), onPhone, phone, { bottom: 300, end: 0 }],
    ["above the footer of one that leaves no room", surface(docked, 390, 760, 92), onPhone, phone, { bottom: 92, end: 0 }],
    ["above the footer of a side sheet on a phone", surface(side("end"), 342, 844, 140), onPhone, phone, { bottom: 140, end: 0 }],
    ["beside a sheet at the same side", surface(side("end"), 384, 900, 80), atEnd, desktop, { bottom: 0, end: 400 }],
    ["above its footer where nothing fits beside it", surface(side("end"), 512, 900, 80), atEnd, { width: 800, height: 900 }, { bottom: 80, end: 0 }],
    ["where it is, beside a sheet at the other side", surface(side("start"), 384, 900, 80), atEnd, desktop, null],
    ["where it is, clear of a bottom sheet in the middle", surface(side("bottom"), 640, 300, 80), atEnd, desktop, null],
    ["where it is, past the far side of a bottom sheet", surface(side("bottom"), 640, 300, 80), { ...atEnd, inset: 2100 }, { width: 3440, height: 1440 }, null],
    ["on a bottom sheet it would touch", surface(side("bottom"), 640, 300, 80), { ...atEnd, end: false }, desktop, { bottom: 300, end: 0 }],
    ["at the top, beside a sheet at the same side", surface(side("end"), 384, 1440, 80), { ...atEnd, top: true }, { width: 3440, height: 1440 }, { bottom: 0, end: 400 }],
    ["where it is, over a centred dialog", surface({ slot: "dialog-content", presentation: "centered" }, 520, 400, 80), atEnd, desktop, null],
  ] as const)("the stack stands %s", (_, el, place, frame, room) => {
    expect(roomOver(el, place, frame)).toEqual(room);
  });

  it("the room follows the top modal of the page, not a preview, and counts the keyboard", () => {
    const dialog = surface(docked, 390, 460, 92);
    const preview = surface(docked, 390, 200, 92);
    const scope = document.createElement("div");
    scope.dataset.overlayScope = "";
    scope.append(preview);
    const toaster = document.createElement("div");
    document.body.append(dialog, scope, toaster);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(390);
    vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(844);
    const rooms: (ModalRoom | null)[] = [];
    const stop = followModal(toaster, onPhone, (room) => rooms.push(room));
    const off = pushOpenModal(dialog);
    const offPreview = pushOpenModal(preview);
    toaster.style.setProperty("--_au-toast-kb", "336px");
    window.dispatchEvent(new Event("resize"));
    offPreview();
    off();
    stop();
    // None open; on the dialog; the preview changes nothing; with the keyboard too little is left above it.
    expect(rooms).toEqual([null, { bottom: 460, end: 0 }, { bottom: 460, end: 0 }, { bottom: 92, end: 0 }, { bottom: 92, end: 0 }, null]);
    for (const el of [dialog, scope, toaster]) el.remove();
  });
});
