import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { stuck } from "./stuck";

type Cb = (entries: Partial<IntersectionObserverEntry>[]) => void;

let observers: FakeIO[] = [];

class FakeIO {
  cb: Cb;
  options: IntersectionObserverInit;
  targets: Element[] = [];
  disconnected = false;
  constructor(cb: Cb, options: IntersectionObserverInit = {}) {
    this.cb = cb;
    this.options = options;
    observers.push(this);
  }
  observe(el: Element) {
    this.targets.push(el);
  }
  disconnect() {
    this.disconnected = true;
  }
}

const ROOT = {
  top: 0,
  bottom: 800,
  left: 0,
  right: 400,
  width: 400,
  height: 800,
} as DOMRectReadOnly;
const rect = (top: number) =>
  ({
    top,
    bottom: top + 1,
    left: 0,
    right: 1,
    width: 1,
    height: 1,
  }) as DOMRectReadOnly;

/** Sentinel inside the root. */
const visible = {
  isIntersecting: true,
  rootBounds: ROOT,
  boundingClientRect: rect(40),
};
/** Sentinel scrolled up past the top edge. */
const pastTop = {
  isIntersecting: false,
  rootBounds: ROOT,
  boundingClientRect: rect(-30),
};
/** Sentinel below the root, not reached yet. */
const below = {
  isIntersecting: false,
  rootBounds: ROOT,
  boundingClientRect: rect(900),
};

beforeEach(() => {
  observers = [];
  vi.stubGlobal("IntersectionObserver", FakeIO);
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

function mount() {
  const parent = document.createElement("div");
  const node = document.createElement("header");
  parent.append(node);
  document.body.append(parent);
  return { parent, node };
}

describe("use:stuck", () => {
  it("puts a zero-footprint 1px sentinel before the node in block flow and removes it on destroy", () => {
    const { parent, node } = mount();
    const action = stuck(node);
    const sentinel = node.previousElementSibling as HTMLElement;
    expect(sentinel.getAttribute("data-stuck-sentinel")).toBe("top");
    expect(sentinel.getAttribute("aria-hidden")).toBe("true");
    // in flow (it must scroll with a non-positioned scroller), net 0px
    expect(sentinel.style.position).toBe("");
    expect(sentinel.style.height).toBe("1px");
    expect(sentinel.style.marginBottom).toBe("-1px");
    expect(observers[0]!.targets).toEqual([sentinel]);
    action.destroy();
    expect(parent.querySelector("[data-stuck-sentinel]")).toBeNull();
    expect(observers[0]!.disconnected).toBe(true);
  });

  it("in a flex column it stays in flow and cancels its size and the gap", () => {
    const { parent, node } = mount();
    parent.style.display = "flex";
    parent.style.flexDirection = "column";
    parent.style.rowGap = "12px";
    stuck(node);
    const sentinel = node.previousElementSibling as HTMLElement;
    expect(sentinel.style.position).toBe("");
    expect(sentinel.style.marginBlockEnd).toBe("-13px");
  });

  it("toggles data-stuck from the observer and only when the sentinel left past the edge", () => {
    const { node } = mount();
    stuck(node);
    const io = observers[0]!;
    io.cb([below]);
    expect(node.hasAttribute("data-stuck")).toBe(false);
    io.cb([pastTop]);
    expect(node.hasAttribute("data-stuck")).toBe(true);
    io.cb([visible]);
    expect(node.hasAttribute("data-stuck")).toBe(false);
  });

  it("fires onchange once per change, never for a repeated state", () => {
    const { node } = mount();
    const onchange = vi.fn();
    stuck(node, { onchange });
    const io = observers[0]!;
    io.cb([visible]);
    io.cb([pastTop]);
    io.cb([pastTop]);
    io.cb([visible]);
    expect(onchange.mock.calls).toEqual([[true], [false]]);
  });

  it("bottom edge: sentinel goes after the node and stuck means it is below the root", () => {
    const { node } = mount();
    stuck(node, { edge: "bottom", offset: 16 });
    const sentinel = node.nextElementSibling!;
    expect(sentinel.getAttribute("data-stuck-sentinel")).toBe("bottom");
    const io = observers[0]!;
    expect(io.options.rootMargin).toBe("1000000px 0px -16px 0px");
    io.cb([below]);
    expect(node.hasAttribute("data-stuck")).toBe(true);
  });

  it("turns a px offset into a negative root margin on the top edge", () => {
    const { node } = mount();
    stuck(node, { offset: "64px" });
    expect(observers[0]!.options.rootMargin).toBe("-64px 0px 1000000px 0px");
  });

  it("reads the edge again when the window changes its size, and only then starts anew", () => {
    const node = document.createElement("div");
    node.style.top = "56px";
    document.body.append(node);
    const action = stuck(node);
    const before = observers.length;
    window.dispatchEvent(new Event("resize"));
    expect(observers).toHaveLength(before);
    node.style.top = "0px";
    window.dispatchEvent(new Event("resize"));
    expect(observers).toHaveLength(before + 1);
    expect(observers.at(-2)!.disconnected).toBe(true);
    expect(document.querySelectorAll("[data-stuck-sentinel]")).toHaveLength(1);
    action.destroy();
    node.style.top = "9px";
    window.dispatchEvent(new Event("resize"));
    expect(observers).toHaveLength(before + 1);
    node.remove();
  });

  it("reads the edge again when an element around it says how high a bar is", async () => {
    const frames = async () => {
      await new Promise((done) => setTimeout(done, 0));
      await new Promise((done) => requestAnimationFrame(done));
      await new Promise((done) => setTimeout(done, 0));
    };
    const { parent, node } = mount();
    const margin = () => observers.at(-1)!.options.rootMargin;
    const action = stuck(node);
    const before = observers.length;
    parent.style.setProperty("--list-head-h", "0px");
    await frames();
    expect(observers, "the line stands").toHaveLength(before);
    node.style.top = "56px";
    document.body.style.setProperty("--list-head-h", "56px");
    await frames();
    expect(margin()).toBe("-56px 0px 1000000px 0px");
    // An offset is what the caller says it is.
    action.update({ offset: 8 });
    node.style.top = "90px";
    document.body.style.setProperty("--list-head-h", "90px");
    await frames();
    expect(margin()).toBe("-8px 0px 1000000px 0px");
    action.destroy();
    document.body.removeAttribute("style");
  });

  it("adds the scroll container's padding to the node's own edge, not to an offset", () => {
    const { parent, node } = mount();
    parent.style.overflowY = "auto";
    parent.style.paddingTop = "24px";
    parent.style.paddingBottom = "10px";
    const margin = () => observers.at(-1)!.options.rootMargin;
    const action = stuck(node);
    expect(observers.at(-1)!.options.root).toBe(parent);
    expect(margin()).toBe("-24px 0px 1000000px 0px");
    action.update({ edge: "bottom" });
    expect(margin()).toBe("1000000px 0px -10px 0px");
    // Measured from the container's edge, as the reference's padded head says it.
    action.update({ offset: 0 });
    expect(margin()).toBe("0px 0px 1000000px 0px");
    action.update({ offset: "8px" });
    expect(margin()).toBe("-8px 0px 1000000px 0px");
    action.update({});
    parent.style.paddingTop = "40px";
    node.style.top = "-24px";
    window.dispatchEvent(new Event("resize"));
    expect(margin()).toBe("-16px 0px 1000000px 0px");
    action.destroy();
  });

  it("reports a jump from below the view to past the edge", () => {
    for (const edge of ["top", "bottom"] as const) {
      const { node } = mount();
      const action = stuck(node, { edge, offset: 0 });
      const io = observers.at(-1)!;
      const [top, , bottom] = io.options
        .rootMargin!.split(" ")
        .map((v) => parseFloat(v));
      // As a browser does it: a report only when "in view" changes.
      let seen: boolean | undefined;
      const scrollTo = (y: number) => {
        const inside = y + 1 > -top! && y < ROOT.bottom + bottom!;
        if (inside === seen) return;
        seen = inside;
        io.cb([
          {
            isIntersecting: inside,
            rootBounds: {
              ...ROOT,
              top: -top!,
              bottom: ROOT.bottom + bottom!,
            },
            boundingClientRect: rect(y),
          },
        ]);
      };
      // Not reached, then in one step far past the edge it sticks to.
      const [ahead, past] = edge === "top" ? [5000, -5000] : [-5000, 5000];
      scrollTo(ahead);
      expect(node.hasAttribute("data-stuck"), edge).toBe(false);
      scrollTo(past);
      expect(node.hasAttribute("data-stuck"), edge).toBe(true);
      action.destroy();
      document.body.innerHTML = "";
    }
  });

  it("is not stuck because it is hidden", () => {
    const { node } = mount();
    stuck(node);
    const io = observers[0]!;
    const nowhere = {
      isIntersecting: false,
      rootBounds: ROOT,
      boundingClientRect: { ...rect(0), bottom: 0, width: 0, height: 0 },
    } as Partial<IntersectionObserverEntry>;
    io.cb([visible]);
    io.cb([nowhere]);
    expect(node.hasAttribute("data-stuck")).toBe(false);
    io.cb([pastTop]);
    io.cb([nowhere]);
    expect(node.hasAttribute("data-stuck")).toBe(true);
  });

  it("ignores an entry from a detached sentinel", () => {
    const { node } = mount();
    stuck(node);
    const io = observers[0]!;
    const detached = document.createElement("div");
    io.cb([{ ...pastTop, target: detached }]);
    expect(node.hasAttribute("data-stuck")).toBe(false);
  });

  it("does nothing without IntersectionObserver (SSR, old engines)", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { parent, node } = mount();
    const action = stuck(node);
    expect(parent.querySelector("[data-stuck-sentinel]")).toBeNull();
    expect(() => action.destroy()).not.toThrow();
  });
});
