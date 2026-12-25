/**
 * Background hiding without `inert`: counted `aria-hidden` on everything
 * outside the open surface, the toaster and the live regions kept, the app's
 * own hidden elements never unhidden, nested hides released in order.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { hideOutside, ignoreToasterPress, pressPath } from "./hide-outside.js";
import { ensureAnnouncer, resetAnnouncer } from "../../../a11y/announce.js";

const hidden = (el: Element) => el.getAttribute("aria-hidden") === "true";

function page(html: string) {
  document.body.innerHTML = html;
  return (id: string) => document.getElementById(id)!;
}

afterEach(() => {
  resetAnnouncer();
  document.body.innerHTML = "";
});

describe("hideOutside", () => {
  it("hides the siblings of the surface and keeps the toaster and both live regions", () => {
    const $ = page(`
      <div id="app"><main id="main">Page</main><div data-slot="toaster" id="toaster"></div></div>
      <div id="polite" data-aurora-live-region aria-live="polite"></div>
      <div id="assertive" data-aurora-live-region aria-live="assertive"></div>
      <div id="portal"><div role="dialog" id="dialog"></div></div>`);
    const restore = hideOutside($("portal"));
    expect(hidden($("main"))).toBe(true);
    // the app root holds the toaster: walked into, not hidden
    expect(hidden($("app"))).toBe(false);
    expect(hidden($("toaster"))).toBe(false);
    expect(hidden($("polite"))).toBe(false);
    expect(hidden($("assertive"))).toBe(false);
    expect(hidden($("portal"))).toBe(false);
    restore();
    expect(document.querySelectorAll("[aria-hidden]")).toHaveLength(0);
  });

  it("walks up from a portal mounted inside a nested app root, hiding siblings at every level", () => {
    const $ = page(`
      <div id="root">
        <header id="header"></header>
        <div id="shell">
          <nav id="nav"></nav>
          <div id="layer"><div id="surface"></div><div id="other"></div></div>
        </div>
      </div>
      <footer id="footer"></footer>`);
    const restore = hideOutside($("surface"));
    for (const id of ["header", "nav", "other", "footer"]) expect(hidden($(id))).toBe(true);
    for (const id of ["root", "shell", "layer", "surface"]) expect(hidden($(id))).toBe(false);
    restore();
    expect(document.querySelectorAll("[aria-hidden]")).toHaveLength(0);
  });

  it("never touches, and so never unhides, what the app hid itself", () => {
    const $ = page(`<div id="deco" aria-hidden="true"></div><div id="page"></div><div id="portal"></div>`);
    const restore = hideOutside($("portal"));
    expect(hidden($("page"))).toBe(true);
    restore();
    expect(hidden($("deco"))).toBe(true);
    expect(hidden($("page"))).toBe(false);
  });

  it("counts nested hides and releases them in order", () => {
    const $ = page(`<div id="page"></div><div id="p1"></div><div id="p2"></div>`);
    const outer = hideOutside($("p1"));
    expect([hidden($("page")), hidden($("p1")), hidden($("p2"))]).toEqual([true, false, true]);
    const inner = hideOutside($("p2"));
    // the parent's surface is hidden while the nested one is open
    expect([hidden($("page")), hidden($("p1")), hidden($("p2"))]).toEqual([true, true, false]);
    inner();
    expect([hidden($("page")), hidden($("p1")), hidden($("p2"))]).toEqual([true, false, true]);
    outer();
    expect(document.querySelectorAll("[aria-hidden]")).toHaveLength(0);
  });

  it("releases out of order without unhiding what another hide still holds", () => {
    const $ = page(`<div id="page"></div><div id="p1"></div><div id="p2"></div>`);
    const outer = hideOutside($("p1"));
    const inner = hideOutside($("p2"));
    outer();
    expect(hidden($("page"))).toBe(true);
    expect(hidden($("p1"))).toBe(true);
    inner();
    expect(document.querySelectorAll("[aria-hidden]")).toHaveLength(0);
  });

  it("restores once even when called twice", () => {
    const $ = page(`<div id="page"></div><div id="p1"></div><div id="p2"></div>`);
    const outer = hideOutside($("p1"));
    const inner = hideOutside($("p2"));
    inner();
    inner();
    expect(hidden($("page"))).toBe(true);
    outer();
  });

  it("keeps portal containers and never sets inert", () => {
    const $ = page(`<div id="slot" data-overlay-portal></div><div id="page"></div><div id="portal"></div>`);
    const restore = hideOutside($("portal"));
    expect(hidden($("slot"))).toBe(false);
    expect(hidden($("page"))).toBe(true);
    expect(document.querySelectorAll("[inert]")).toHaveLength(0);
    restore();
  });

  it("does nothing without a document body", () => {
    vi.stubGlobal("document", undefined);
    try {
      expect(() => hideOutside([])()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("ignoreToasterPress", () => {
  it("prevents an outside press that lands in the toaster, and only that one", () => {
    document.body.innerHTML = `<div data-slot="toaster"><button id="undo">Undo</button></div><button id="page">Page</button>`;
    const inToaster = new PointerEvent("pointerdown", { bubbles: true, cancelable: true });
    let seen: boolean | undefined;
    document.addEventListener("pointerdown", (e) => (seen ??= ignoreToasterPress(e)), { once: true });
    document.getElementById("undo")!.dispatchEvent(inToaster);
    expect(seen).toBe(true);
    expect(inToaster.defaultPrevented).toBe(true);

    const elsewhere = new PointerEvent("pointerdown", { bubbles: true, cancelable: true });
    seen = undefined;
    document.addEventListener("pointerdown", (e) => (seen ??= ignoreToasterPress(e)), { once: true });
    document.getElementById("page")!.dispatchEvent(elsewhere);
    expect(seen).toBe(false);
    expect(elsewhere.defaultPrevented).toBe(false);
  });
});

describe("a press bits-ui wraps in a Proxy, whose methods throw", () => {
  it.each([
    ["undo", true],
    ["page", false],
  ])("is judged by its target: %s", (id, inToaster) => {
    document.body.innerHTML = `<div data-slot="toaster"><button id="undo">Undo</button></div><button id="page">Page</button>`;
    const target = document.getElementById(id)!;
    const wrapped = new PointerEvent("pointerdown", { cancelable: true });
    Object.defineProperty(wrapped, "target", { value: target });
    wrapped.composedPath = () => {
      throw new TypeError("Illegal invocation");
    };
    expect(pressPath(wrapped)).toEqual([target]);
    expect(ignoreToasterPress(wrapped)).toBe(inToaster);
  });
});

describe("hideOutside and the announcer", () => {
  it("keeps the announcer's own live regions visible to a screen reader", () => {
    document.body.innerHTML = `<main id="main">Page</main><div id="portal"><div role="dialog"></div></div>`;
    ensureAnnouncer("polite");
    ensureAnnouncer("assertive");
    const regions = document.querySelectorAll("[data-aurora-live-region]");
    expect(regions.length).toBeGreaterThan(0);
    const restore = hideOutside(document.getElementById("portal")!);
    expect(hidden(document.getElementById("main")!)).toBe(true);
    for (const r of regions) expect(hidden(r)).toBe(false);
    restore();
  });
});
