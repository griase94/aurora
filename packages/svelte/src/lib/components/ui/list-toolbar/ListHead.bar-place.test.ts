/**
 * When ListHead asks the shell for the top bar's place (`pinAt="bar"`), and
 * what its line holds there. Where it then pins is the browser's to prove
 * (list-head-pinned.spec.ts).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Harness from "./ListHead.test.svelte";
import { selection, wideHead, wideWindow } from "./ListHead.test.fixtures.js";
import { BAR_PLACE_FLAG } from "./bar-place.js";

/** A stand-in for the app shell's markup, its bar 56px tall. */
function shell({ model = "auto", bottom = true, own = "" } = {}) {
  const root = document.createElement("div");
  root.dataset["slot"] = "app-shell";
  root.dataset["model"] = model;
  if (bottom) root.dataset["bottom"] = "";
  root.innerHTML = `<header data-slot="app-shell-topbar"></header><main data-slot="app-shell-main"><div></div></main>`;
  document.body.append(root);
  const bar = root.querySelector("header")!;
  bar.getBoundingClientRect = () => ({ height: 56, width: 390 }) as DOMRect;
  const box = root.querySelector<HTMLElement>("main > div")!;
  box.style.overflowY = own;
  return { root, main: root.querySelector("main")!, box };
}

let narrow = true;
let phone = true;
let report: Array<(entries: unknown[]) => void> = [];

beforeEach(() => {
  narrow = true;
  phone = true;
  report = [];
  wideHead(() => !phone);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: (entries: unknown[]) => void) {
        report.push(cb);
      }
      observe() {}
      disconnect() {}
    },
  );
  // No layout here: the shell's container query answers what the test says.
  const real = window.getComputedStyle.bind(window);
  vi.stubGlobal("getComputedStyle", (el: Element) => {
    const style = real(el);
    return new Proxy(style, {
      get(target, key) {
        if (key === "getPropertyValue")
          return (name: string) =>
            name === BAR_PLACE_FLAG
              ? narrow
                ? "1"
                : ""
              : target.getPropertyValue(name);
        const value = target[key as keyof CSSStyleDeclaration] as unknown;
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  });
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const line = () => screen.getByTestId("list-head");
const takes = () => line().hasAttribute("data-takes-bar");

async function mount(
  props: Record<string, unknown>,
  target: HTMLElement = shell().box,
) {
  const view = render(Harness, { target, props });
  await tick();
  await tick();
  return view;
}

const stick = async (stuck: boolean) => {
  for (const cb of report) cb([{ isIntersecting: !stuck }]);
  await tick();
};

describe("ListHead pinAt", () => {
  it("under-bar, the default: never asks for the bar's place, and the meta stays in the line", async () => {
    await mount({});
    await stick(true);
    expect(takes()).toBe(false);
    expect(line().contains(screen.getByTestId("meta-content"))).toBe(true);
    expect(line().hasAttribute("style")).toBe(false);
    expect(line().className).toContain("list-phone:border-b");
    expect(screen.getByTestId("list-head-scope").className).not.toContain(
      BAR_PLACE_FLAG,
    );
    expect(screen.getByRole("heading", { level: 1 }).className).toBe(
      "text-display font-semibold text-balance text-ink-900 hyphens-auto [hyphenate-limit-chars:12_6_4] [overflow-wrap:break-word] max-[22.5rem]:text-title-s",
    );
  });

  it("bar: takes the place in a phone's shell, and the meta stands under the line", async () => {
    await mount({ pinAt: "bar" });
    expect(takes()).toBe(true);
    const meta = screen.getAllByTestId("meta-content");
    expect(meta).toHaveLength(1);
    expect(line().contains(meta[0]!)).toBe(false);
    expect(
      line().compareDocumentPosition(meta[0]!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("bar: also where main scrolls, but not in a box of its own", async () => {
    const inMain = shell();
    inMain.main.style.overflowY = "auto";
    await mount({ pinAt: "bar" }, inMain.box);
    expect(takes()).toBe(true);
    cleanup();
    await mount({ pinAt: "bar" }, shell({ own: "auto" }).box);
    expect(takes()).toBe(false);
  });

  it("bar: cuts the title only while it is pinned", async () => {
    await mount({ pinAt: "bar" });
    const heading = () => screen.getByRole("heading", { level: 1 }).className;
    expect(heading()).not.toContain("truncate");
    await stick(true);
    expect(heading()).toContain("truncate");
    await stick(false);
    expect(heading()).not.toContain("truncate");
  });

  it("bar: a title first drawn in a pinned line keeps the room it gives up, and a search takes none", async () => {
    // Two lines whole, one line cut; a search is one line.
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(
      function (this: HTMLElement) {
        const h1 = this.querySelector("h1");
        return h1 && !h1.className.includes("truncate") ? 100 : 56;
      },
    );
    const search = (value: string) => ({
      value,
      placeholder: "Search",
      "aria-label": "Search",
      onValueChange: () => {},
    });
    const room = () => line().style.marginBlockEnd;
    const view = await mount({ pinAt: "bar", search: search("term") });
    await stick(true);
    expect(room()).toBe("");
    await view.rerender({ search: search("") });
    await tick();
    expect(screen.getByRole("heading", { level: 1 }).className).toContain(
      "truncate",
    );
    expect(room()).toBe("44px");
    await view.rerender({ search: search("term") });
    expect(room()).toBe("");
    vi.restoreAllMocks();
  });

  it("bar: selection keeps the line in the place", async () => {
    const view = await mount({ pinAt: "bar" });
    await view.rerender({ selection: selection() });
    expect(takes()).toBe(true);
  });

  it("bar: does nothing without a shell, unpinned, in a wide shell, in the wide form, or over a strip of links", async () => {
    await mount({ pinAt: "bar" }, document.body);
    expect(takes()).toBe(false);
    cleanup();
    await mount({ pinAt: "bar", sticky: false });
    expect(takes()).toBe(false);
    expect(line().contains(screen.getByTestId("meta-content"))).toBe(true);
    cleanup();
    narrow = false;
    await mount({ pinAt: "bar" });
    expect(takes()).toBe(false);
    cleanup();
    narrow = true;
    await mount({ pinAt: "bar" }, shell({ model: "top", bottom: false }).box);
    expect(takes()).toBe(false);
    cleanup();
    await mount({ pinAt: "bar" }, shell({ model: "top" }).box);
    expect(takes()).toBe(true);
    cleanup();
    phone = false;
    await mount({ pinAt: "bar" });
    expect(takes()).toBe(false);
  });

  it("bar: a line without anything in it leaves the bar where it is", async () => {
    await mount({ pinAt: "bar", withTitle: false, withPrimary: false });
    expect(takes()).toBe(false);
  });

  it("a selection that empties the line lets it go, and its rows stay", async () => {
    wideWindow();
    const search = { value: "", placeholder: "Search", "aria-label": "Search", onValueChange: () => {} };
    for (const pinAt of ["bar", "under-bar"]) {
      const view = await mount({ pinAt, search, withTitle: false, withPrimary: false });
      expect(takes()).toBe(pinAt === "bar");
      expect(line().className).toContain("list-phone:sticky");
      await view.rerender({ selection: selection() });
      expect(takes()).toBe(false);
      expect(line().className).not.toContain("list-phone:sticky");
      expect(line().className).toContain("list-phone:border-b");
      await view.rerender({ withTitle: true });
      expect(takes()).toBe(pinAt === "bar");
      expect(line().className).toContain("list-phone:sticky");
      cleanup();
    }
  });

  it("bar: as wide as the bar in every window, under the bar only in a phone's", async () => {
    const bleed = () => line().className.split(" ").filter((c) => c.includes("list-phone:-mx-"));
    await mount({ pinAt: "bar" });
    expect(bleed()).toEqual([expect.stringMatching(/^list-phone:/)]);
    cleanup();
    await mount({});
    expect(bleed()).toEqual([expect.stringMatching(/^max-md:/)]);
  });

  it("bar: a line too tall for the window leaves the bar where it is", async () => {
    vi.stubGlobal("innerHeight", 120);
    await mount({ pinAt: "bar" });
    expect(takes()).toBe(false);
  });

  it("opens the search where the list stands, though the browser reveals the field", async () => {
    const { box } = shell({ own: "auto" });
    await mount({ search: { value: "", placeholder: "Name", onInput() {} } }, box);
    box.scrollTop = 600;
    // As WebKit does, whatever `preventScroll` says.
    const focus = vi
      .spyOn(HTMLInputElement.prototype, "focus")
      .mockImplementation(() => void (box.scrollTop = 215));
    await fireEvent.click(screen.getByTestId("list-head-search"));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(box.scrollTop).toBe(600);
    focus.mockRestore();
  });
});
