/**
 * aboveKeyboard reads the iOS keyboard from the visual viewport. The viewport
 * is mocked: happy-dom has no software keyboard and no pinch-zoom.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import {
  aboveKeyboard,
  coveredBottom,
  restOverhang,
  scrollEdge,
  stickyFooter,
} from "./edges";

type Listener = () => void;

function mockViewport(init: {
  height: number;
  offsetTop?: number;
  scale?: number;
}) {
  const listeners: Record<string, Listener[]> = {};
  const vv = {
    height: init.height,
    offsetTop: init.offsetTop ?? 0,
    scale: init.scale ?? 1,
    addEventListener: (t: string, l: Listener) => (listeners[t] ??= []).push(l),
    removeEventListener: (t: string, l: Listener) => {
      listeners[t] = (listeners[t] ?? []).filter((x) => x !== l);
    },
    fire(t = "resize") {
      for (const l of listeners[t] ?? []) l();
    },
  };
  vi.stubGlobal("visualViewport", vv);
  return vv;
}

afterEach(() => vi.unstubAllGlobals());

describe("aboveKeyboard", () => {
  const INNER = 844;

  function setup(vv: { height: number; offsetTop?: number; scale?: number }) {
    vi.stubGlobal("innerHeight", INNER);
    const v = mockViewport(vv);
    const node = document.createElement("div");
    const action = aboveKeyboard(node) as { destroy?: () => void };
    return { v, node, action };
  }

  it("stays down without a keyboard and ignores a collapsing URL bar", () => {
    const { v, node } = setup({ height: INNER });
    expect(node.hasAttribute("data-keyboard")).toBe(false);
    v.height = INNER - 80;
    v.fire();
    expect(node.hasAttribute("data-keyboard")).toBe(false);
    expect(node.style.getPropertyValue("--kb-inset")).toBe("0px");
  });

  it("lifts by the keyboard and caps the height to the visible part", () => {
    const { v, node } = setup({ height: INNER });
    v.height = INNER - 340;
    v.fire();
    expect(node.hasAttribute("data-keyboard")).toBe(true);
    expect(node.style.getPropertyValue("--kb-inset")).toBe("340px");
    expect(node.style.getPropertyValue("--vv-h")).toBe(`${INNER - 340}px`);
  });

  it("does not read a pinch-zoom as a keyboard", () => {
    const { v, node } = setup({ height: INNER });
    // 2x zoom: the visual viewport is half the layout viewport, panned down.
    v.scale = 2;
    v.height = INNER / 2;
    v.offsetTop = 200;
    v.fire();
    v.fire("scroll");
    expect(node.hasAttribute("data-keyboard")).toBe(false);
    expect(node.style.getPropertyValue("--kb-inset")).toBe("0px");
    // Zoomed back out with the keyboard open: read again.
    v.scale = 1;
    v.offsetTop = 0;
    v.height = INNER - 300;
    v.fire();
    expect(node.style.getPropertyValue("--kb-inset")).toBe("300px");
  });

  describe("inside a surface that ends where the keyboard starts", () => {
    afterEach(() => {
      document.body.innerHTML = "";
    });

    function inside(slot: string, presentation: string) {
      const surface = document.createElement("div");
      surface.dataset.slot = slot;
      surface.dataset.presentation = presentation;
      const node = document.createElement("form");
      surface.append(node);
      document.body.append(surface);
      vi.stubGlobal("innerHeight", INNER);
      const v = mockViewport({ height: INNER - 340 });
      aboveKeyboard(node);
      v.fire();
      return node;
    }

    it("is not lifted a second time", () => {
      for (const [slot, presentation] of [
        ["sheet-content", "sheet"],
        ["sheet-content", "docked"],
        ["dialog-content", "docked"],
      ] as const) {
        const node = inside(slot, presentation);
        expect(node.hasAttribute("data-keyboard"), `${slot} ${presentation}`).toBe(false);
        expect(node.style.getPropertyValue("--kb-inset")).toBe("0px");
      }
    });

    it("is lifted in a fullscreen dialog, which keeps its height", () => {
      expect(inside("dialog-content", "fullscreen").hasAttribute("data-keyboard")).toBe(true);
    });
  });

  it("brings the field that opened the keyboard back into sight, once", () => {
    const { v, node } = setup({ height: INNER });
    const field = document.createElement("input");
    const scrollIntoView = vi.fn();
    field.scrollIntoView = scrollIntoView;
    node.append(field);
    document.body.append(node);
    field.focus();
    v.height = INNER - 340;
    v.fire();
    v.fire("scroll");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
    // A pan takes the inset under the threshold and back: the reader is elsewhere.
    v.offsetTop = 300;
    v.fire("scroll");
    expect(node.hasAttribute("data-keyboard")).toBe(false);
    v.offsetTop = 0;
    v.fire("scroll");
    expect(node.hasAttribute("data-keyboard")).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    node.remove();
  });

  it("stops listening on destroy", () => {
    const { v, node, action } = setup({ height: INNER });
    action.destroy?.();
    v.height = INNER - 340;
    v.fire();
    expect(node.hasAttribute("data-keyboard")).toBe(false);
  });
});

describe("footer clearance (WCAG 2.4.11)", () => {
  function pinned(position: string, top: number, height: number) {
    const node = document.createElement("div");
    node.style.position = position;
    node.getBoundingClientRect = () =>
      ({ top, height, bottom: top + height, left: 0, right: 390, width: 390, x: 0, y: top }) as DOMRect;
    document.body.append(node);
    return node;
  }

  afterEach(() => {
    document.body.innerHTML = "";
    document.documentElement.removeAttribute("style");
  });

  it("a fixed bar covers the window from its top edge down", () => {
    vi.stubGlobal("innerHeight", 844);
    expect(coveredBottom(pinned("fixed", 744, 100), null)).toBe(100);
  });

  it("a static or hidden surface covers nothing", () => {
    vi.stubGlobal("innerHeight", 844);
    expect(coveredBottom(pinned("static", 100, 60), null)).toBe(0);
    expect(coveredBottom(pinned("fixed", 0, 0), null)).toBe(0);
  });

  it("a surface standing mid-screen is capped at half the visible height", () => {
    vi.stubGlobal("innerHeight", 800);
    expect(coveredBottom(pinned("fixed", 100, 60), null)).toBe(400);
  });

  it("a sticky footer resting in the flow covers nothing and lies flat", () => {
    vi.stubGlobal("innerHeight", 844);
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 3000,
    });
    // Stuck at the bottom edge: pinned, raised, clearance from its top.
    const stuck = pinned("sticky", 764, 80);
    const a = scrollEdge(stuck);
    expect(stuck.hasAttribute("data-scrolled")).toBe(true);
    expect(coveredBottom(stuck, null)).toBe(80);
    a.destroy?.();
    // Resting above its inset (in its card, the shell's padding below it).
    const resting = pinned("sticky", 600, 80);
    const b = scrollEdge(resting);
    expect(resting.hasAttribute("data-scrolled")).toBe(false);
    expect(coveredBottom(resting, null)).toBe(0);
    b.destroy?.();
    delete (document.documentElement as unknown as { scrollHeight?: number }).scrollHeight;
  });

  it("scrollEdge sets the scroll padding and restores it on destroy", () => {
    vi.stubGlobal("innerHeight", 844);
    const node = pinned("fixed", 764, 80);
    const edge = scrollEdge(node);
    const html = document.documentElement;
    expect(html.style.scrollPaddingBottom).toBe("88px");
    edge.destroy?.();
    expect(html.style.scrollPaddingBottom).toBe("");
  });

  it("a sticky footer follows a scroller that changes, as in a sheet turned upright", () => {
    vi.stubGlobal("innerHeight", 844);
    const footer = pinned("sticky", 764, 80);
    const surface = document.createElement("div");
    const body = document.createElement("div");
    for (const el of [surface, body]) {
      Object.defineProperty(el, "clientHeight", { configurable: true, value: 844 });
      el.getBoundingClientRect = () =>
        ({ top: 0, height: 844, bottom: 844, left: 0, right: 390, width: 390, x: 0, y: 0 }) as DOMRect;
    }
    surface.style.overflowY = "auto";
    document.body.append(surface);
    surface.append(body);
    body.append(footer);
    const action = stickyFooter(footer);
    expect(surface.style.scrollPaddingBottom).toBe("88px");
    surface.style.overflowY = "hidden";
    body.style.overflowY = "auto";
    window.dispatchEvent(new Event("resize"));
    expect(body.style.scrollPaddingBottom).toBe("88px");
    expect(surface.style.scrollPaddingBottom).toBe("");
    action.destroy();
    expect(body.style.scrollPaddingBottom).toBe("");
  });

  it("two surfaces on one scroller keep the larger clearance until both leave", () => {
    vi.stubGlobal("innerHeight", 844);
    const html = document.documentElement;
    html.style.scrollPaddingBottom = "12px";
    const bar = scrollEdge(pinned("fixed", 764, 80));
    const footer = scrollEdge(pinned("sticky", 724, 120));
    expect(html.style.scrollPaddingBottom).toBe("128px");
    footer.destroy?.();
    // The bar's claim stands; the footer leaving does not clear it.
    expect(html.style.scrollPaddingBottom).toBe("88px");
    bar.destroy?.();
    expect(html.style.scrollPaddingBottom).toBe("12px");
  });

  it("publishes the tallest bar at the window's foot, for the toast stack", () => {
    vi.stubGlobal("innerHeight", 844);
    const foot = () => document.documentElement.style.getPropertyValue("--au-pinned-foot-h");
    // Above a tab bar of 56 px: the stack clears both.
    const bar = scrollEdge(pinned("fixed", 708, 80));
    expect(foot()).toBe("136px");
    const footer = scrollEdge(pinned("sticky", 744, 100));
    expect(foot()).toBe("136px");
    bar.destroy?.();
    expect(foot()).toBe("100px");
    footer.destroy?.();
    expect(foot()).toBe("");
  });

  it("publishes nothing for a bar in an overlay, in the flow, further up, or for a SelectionBar's own dock", () => {
    vi.stubGlobal("innerHeight", 844);
    const inside = pinned("fixed", 764, 80);
    const dialog = document.createElement("div");
    dialog.dataset.slot = "dialog-content";
    document.body.append(dialog);
    dialog.append(inside);
    const dock = pinned("fixed", 780, 80);
    dock.dataset.slot = "selection-dock";
    const edges = [inside, dock, pinned("static", 764, 80), pinned("fixed", 300, 80)].map((node) => scrollEdge(node));
    expect(document.documentElement.style.getPropertyValue("--au-pinned-foot-h")).toBe("");
    for (const edge of edges) edge.destroy?.();
  });

  it("publishes a bar whose scroller ends above it, or that rests at the end of a padded page", () => {
    vi.stubGlobal("innerHeight", 844);
    const foot = () => document.documentElement.style.getPropertyValue("--au-pinned-foot-h");
    // The page scrolls in a box that ends at the shell's tab bar, and the footer stands after it.
    const main = pinned("static", 0, 708);
    main.style.overflowY = "auto";
    const after = scrollEdge(pinned("sticky", 708, 80), main);
    expect(foot()).toBe("136px");
    after.destroy?.();
    const resting = scrollEdge(pinned("sticky", 720, 100));
    expect(foot()).toBe("124px");
    resting.destroy?.();
    expect(foot()).toBe("");
  });

  it("publishes nothing for a sticky part that passes by with the content, or for a full-height column", () => {
    vi.stubGlobal("innerHeight", 844);
    Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 3000 });
    const passing = scrollEdge(pinned("sticky", 700, 80));
    const column = scrollEdge(pinned("sticky", 44, 800));
    expect(document.documentElement.style.getPropertyValue("--au-pinned-foot-h")).toBe("");
    passing.destroy?.();
    column.destroy?.();
    Reflect.deleteProperty(document.documentElement, "scrollHeight");
  });

  it("follows the on-screen keyboard, whose height the stack adds itself", () => {
    vi.stubGlobal("innerHeight", 844);
    const v = mockViewport({ height: 844 });
    const foot = () => document.documentElement.style.getPropertyValue("--au-pinned-foot-h");
    // Above a tab bar of 56 px; with the keyboard open, right on the keyboard.
    let top = 708;
    const node = pinned("fixed", 0, 80);
    node.getBoundingClientRect = () => ({ top, bottom: top + 80, height: 80 }) as DOMRect;
    const keyboard = aboveKeyboard(node) as { destroy?: () => void };
    const edge = scrollEdge(node);
    expect(foot()).toBe("136px");
    top = 464;
    v.height = 544;
    v.fire();
    expect(foot()).toBe("80px");
    top = 708;
    v.height = 844;
    v.fire();
    expect(foot()).toBe("136px");
    edge.destroy?.();
    keyboard.destroy?.();
  });

  it("a static surface never raises its edge, even with content below", () => {
    vi.stubGlobal("innerHeight", 844);
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 3000,
    });
    const flat = pinned("static", 100, 60);
    const raised = pinned("fixed", 764, 80);
    const a = scrollEdge(flat);
    const b = scrollEdge(raised);
    expect(flat.hasAttribute("data-scrolled")).toBe(false);
    expect(raised.hasAttribute("data-scrolled")).toBe(true);
    a.destroy?.();
    b.destroy?.();
    delete (document.documentElement as unknown as { scrollHeight?: number }).scrollHeight;
  });

  it("a child added to the scroller re-reads the edge without a scroll", async () => {
    const scroller = document.createElement("div");
    scroller.style.overflowY = "auto";
    let height = 400;
    Object.defineProperty(scroller, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(scroller, "scrollHeight", { configurable: true, get: () => height });
    scroller.getBoundingClientRect = () =>
      ({ top: 0, height: 400, bottom: 400, left: 0, right: 390, width: 390, x: 0, y: 0 }) as DOMRect;
    const node = document.createElement("div");
    node.style.position = "sticky";
    // Stuck at the scroller's bottom edge.
    node.getBoundingClientRect = () =>
      ({ top: 340, height: 60, bottom: 400, left: 0, right: 390, width: 390, x: 0, y: 340 }) as DOMRect;
    scroller.append(node);
    document.body.append(scroller);
    const edge = scrollEdge(node);
    expect(node.hasAttribute("data-scrolled")).toBe(false);
    height = 1600;
    scroller.append(document.createElement("div"));
    await new Promise((r) => setTimeout(r, 0));
    expect(node.hasAttribute("data-scrolled")).toBe(true);
    edge.destroy?.();
  });

  it("finds the scroll region of a fixed shell, never the page behind it", () => {
    vi.stubGlobal("innerHeight", 844);
    const shell = document.createElement("div");
    shell.style.position = "fixed";
    const form = document.createElement("form");
    const region = document.createElement("div");
    region.setAttribute("data-scroll-region", "");
    region.style.overflowY = "auto";
    Object.defineProperty(region, "clientHeight", { configurable: true, value: 600 });
    Object.defineProperty(region, "scrollHeight", { configurable: true, value: 1400 });
    const footer = document.createElement("footer");
    footer.style.position = "sticky";
    form.append(region, footer);
    shell.append(form);
    document.body.append(shell);
    const edge = scrollEdge(footer);
    // The region continues under the footer: raised; the page got no padding.
    expect(footer.hasAttribute("data-scrolled")).toBe(true);
    expect(document.documentElement.style.scrollPaddingBottom).toBe("");
    Object.defineProperty(region, "scrollTop", { configurable: true, value: 800 });
    region.dispatchEvent(new Event("scroll"));
    expect(footer.hasAttribute("data-scrolled")).toBe(false);
    edge.destroy?.();
  });
});

describe("restOverhang (the strip between a sticky footer and the tab bar)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  function shell(padBottom: string, tabbarTop: number | null) {
    const main = document.createElement("main");
    main.style.overflowY = "auto";
    main.style.paddingBottom = padBottom;
    Object.defineProperty(main, "clientHeight", { configurable: true, value: 844 });
    main.getBoundingClientRect = () =>
      ({ top: 0, height: 844, bottom: 844, left: 0, right: 390, width: 390, x: 0, y: 0 }) as DOMRect;
    const footer = document.createElement("div");
    footer.getBoundingClientRect = () =>
      ({ top: 680, height: 84, bottom: 764, left: 16, right: 374, width: 358, x: 16, y: 680 }) as DOMRect;
    main.append(footer);
    document.body.append(main);
    const bar = document.createElement("nav");
    bar.style.position = "fixed";
    bar.getBoundingClientRect = () =>
      ({ top: tabbarTop ?? 844, height: 57, bottom: 844, left: 0, right: 390, width: 390, x: 0, y: tabbarTop ?? 844 }) as DOMRect;
    document.body.append(bar);
    // A full-screen fixed layer (a toast host) over the same point never counts.
    const layer = document.createElement("div");
    layer.style.position = "fixed";
    layer.getBoundingClientRect = () =>
      ({ top: 0, height: 844, bottom: 844, left: 0, right: 390, width: 390, x: 0, y: 0 }) as DOMRect;
    document.body.append(layer);
    document.elementsFromPoint = () => (tabbarTop === null ? [layer, main] : [layer, bar, main]);
    return { main, footer };
  }

  it("bridges the shell padding the tab bar does not cover", () => {
    const { main, footer } = shell("80px", 787);
    expect(restOverhang(footer, main)).toEqual({ overhang: 23, offset: 0 });
  });

  it("is 0 without padding, or for a footer outside its scroller", () => {
    const { main, footer } = shell("0px", 787);
    expect(restOverhang(footer, main)).toEqual({ overhang: 0, offset: 0 });
    const outside = document.createElement("div");
    document.body.append(outside);
    expect(restOverhang(outside, main)).toEqual({ overhang: 0, offset: 0 });
  });

  it("with no fixed bar below, drops the footer onto the scroller's edge without growing it", () => {
    const { main, footer } = shell("24px", null);
    expect(restOverhang(footer, main)).toEqual({ overhang: 0, offset: -24 });
  });

  it("a bar covering all of the padding leaves nothing to bridge", () => {
    const { main, footer } = shell("24px", 800);
    expect(restOverhang(footer, main)).toEqual({ overhang: 0, offset: 0 });
  });

  it("a bar covering part of the padding leaves the rest as overhang", () => {
    const { main, footer } = shell("80px", 800);
    expect(restOverhang(footer, main)).toEqual({ overhang: 36, offset: 0 });
  });
});

describe("stickyFooter and a distance the page names (--sticky-bottom)", () => {
  afterEach(() => document.body.replaceChildren());

  const footerIn = (parent: HTMLElement) => {
    const footer = document.createElement("div");
    parent.append(footer);
    return { footer, action: stickyFooter(footer) };
  };

  it("leaves the page's own distance alone where the page scrolls", () => {
    const { footer, action } = footerIn(document.body);
    expect(footer.style.getPropertyValue("--sticky-bottom")).toBe("");
    action.destroy();
  });

  it("keeps that distance out of a scroller of its own", () => {
    const pane = document.createElement("div");
    pane.style.overflowY = "auto";
    document.body.append(pane);
    const { footer, action } = footerIn(pane);
    expect(footer.style.getPropertyValue("--sticky-bottom")).toBe("0px");
    // A pane is not the shell's main, whose edge a footer covers.
    expect(footer.hasAttribute("data-on-main")).toBe(false);
    action.destroy();
    expect(footer.style.getPropertyValue("--sticky-bottom")).toBe("");
  });

  it("says when it is pinned on the app shell's main", () => {
    const main = document.createElement("main");
    main.dataset["slot"] = "app-shell-main";
    main.style.overflowY = "auto";
    document.body.append(main);
    const { footer, action } = footerIn(main);
    expect(footer.hasAttribute("data-on-main")).toBe(true);
    action.destroy();
    expect(footer.hasAttribute("data-on-main")).toBe(false);
  });
});
