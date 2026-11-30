/**
 * Tabs contract tests.
 *
 * The four strips this primitive replaced failed on exactly these points:
 * `aria-pressed` instead of `role="tab"` (Projekte), no roving tabindex
 * (three of four), and no keyboard at all (three of four). Class-level diffs
 * cannot see any of that, so it is pinned here.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import TabsTest from "./tabs.test.svelte";
import { tabId, tabPanelId } from "./Tabs.svelte";

const BUTTON_TABS = [
  { id: "a", label: "Übersicht" },
  { id: "b", label: "Rechnungen" },
  { id: "c", label: "Projekte" },
];

const LINK_TABS = [
  { id: "a", label: "Übersicht", href: "/app/x/uebersicht" },
  { id: "b", label: "Spenden", href: "/app/x/spenden" },
];

afterEach(() => cleanup());

describe("Tabs", () => {
  it("is a real tablist with real tabs", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    expect(screen.getByRole("tablist", { name: "Test-Tabs" })).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });

  it("marks exactly one tab selected", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "b" } });
    const selected = screen
      .getAllByRole("tab")
      .filter((t) => t.getAttribute("aria-selected") === "true");
    expect(selected).toHaveLength(1);
    expect(selected[0]!.textContent).toContain("Rechnungen");
  });

  it("uses a roving tabindex — one stop for the whole strip", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "b" } });
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.getAttribute("tabindex"))).toEqual([
      "-1",
      "0",
      "-1",
    ]);
  });

  it("points each button tab at its panel", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    const first = screen.getAllByRole("tab")[0]!;
    expect(first.id).toBe(tabId("a"));
    expect(first.getAttribute("aria-controls")).toBe(tabPanelId("a"));
  });

  it("activates the next tab on ArrowRight and wraps at the end", async () => {
    const onSelect = vi.fn();
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a", onSelect } });
    const tabs = screen.getAllByRole("tab");

    await fireEvent.keyDown(tabs[0]!, { key: "ArrowRight" });
    expect(onSelect).toHaveBeenLastCalledWith("b");

    // From the last tab, ArrowRight comes back to the first.
    await fireEvent.keyDown(tabs[2]!, { key: "ArrowRight" });
    expect(onSelect).toHaveBeenLastCalledWith("a");
  });

  it("Home and End jump to the ends", async () => {
    const onSelect = vi.fn();
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "b", onSelect } });
    const tabs = screen.getAllByRole("tab");

    await fireEvent.keyDown(tabs[1]!, { key: "End" });
    expect(onSelect).toHaveBeenLastCalledWith("c");
    await fireEvent.keyDown(tabs[1]!, { key: "Home" });
    expect(onSelect).toHaveBeenLastCalledWith("a");
  });

  it("renders link tabs as anchors that carry aria-current", () => {
    render(TabsTest, { props: { tabs: LINK_TABS, active: "b" } });
    const tabs = screen.getAllByRole("tab");
    expect(tabs.every((t) => t.tagName === "A")).toBe(true);
    expect(tabs[1]!.getAttribute("aria-current")).toBe("page");
    expect(tabs[0]!.getAttribute("aria-current")).toBeNull();
  });

  it("does NOT activate link tabs on arrow — arrowing must not navigate", async () => {
    const onSelect = vi.fn();
    render(TabsTest, { props: { tabs: LINK_TABS, active: "a", onSelect } });
    const tabs = screen.getAllByRole("tab");
    await fireEvent.keyDown(tabs[0]!, { key: "ArrowRight" });
    expect(onSelect).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(tabs[1]);
  });

  it("is a 44px touch target that releases the min-height at md (trap)", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    const cls = screen.getAllByRole("tab")[0]!.className;
    expect(cls).toContain("min-h-11");
    expect(cls).toContain("md:min-h-10");
  });

  it("segmented variant wears the one segmented track; pill is its alias", () => {
    for (const variant of ["segmented", "pill"] as const) {
      const { container } = render(TabsTest, {
        props: { tabs: BUTTON_TABS, active: "b", variant },
      });
      const list = container.querySelector('[data-slot="tabs"]')!;
      expect(list.getAttribute("data-variant")).toBe("segmented");
      expect(list.getAttribute("role")).toBe("tablist");
      const frame = list.closest<HTMLElement>('[data-slot="tabs-track"]')!;
      expect(frame.className.split(/\s+/)).toContain("bg-(--segment-track)");
      const on = screen.getByRole("tab", { selected: true }).className.split(/\s+/);
      expect(on).toContain("text-(--segment-on-ink)");
      expect(on).toContain("hit-area");
      cleanup();
    }
  });

  it("segmented tabs reserve the 600 label width, so a scrolling tab never changes width", () => {
    render(TabsTest, {
      props: {
        tabs: [...BUTTON_TABS, { id: "d", label: "Belege", count: 3 }],
        active: "b",
        variant: "segmented",
      },
    });
    for (const tab of screen.getAllByRole("tab")) {
      const label = tab.querySelector('[data-slot="segment-label"]');
      const name = tab.textContent!.replace(/\d+/, "").trim();
      // The bold twin is a hidden ::after reading data-label: the label's
      // text node stays the only text, so the tab's name is said once.
      expect(label?.textContent).toBe(name);
      expect(label?.getAttribute("data-label")).toBe(name);
      expect(label?.className.split(/\s+/)).toEqual(
        expect.arrayContaining(["after:font-semibold", "after:invisible", "after:h-0"]),
      );
    }
    expect(screen.getByRole("tab", { name: "Belege 3" })).toBeTruthy();
  });

  it("a scrolling strip fades the edge it hides content behind", () => {
    const { container } = render(TabsTest, {
      props: { tabs: BUTTON_TABS, active: "a" },
    });
    const list = container.querySelector('[data-slot="tabs"]')!;
    expect(list.className).toContain("scroll-x-quiet");
    expect(list.className).toContain("data-[overflow=end]:[mask-image:");
  });

  it("the one value API: onValueChange fires, onSelect still fires", async () => {
    const onSelect = vi.fn();
    const onValueChange = vi.fn();
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a", onSelect, onValueChange } });
    await fireEvent.click(screen.getAllByRole("tab")[1]!);
    expect(onValueChange).toHaveBeenCalledWith(BUTTON_TABS[1]!.id);
    expect(onSelect).toHaveBeenCalledWith(BUTTON_TABS[1]!.id);
  });

  const selectedLabel = () =>
    screen.getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true")
      ?.textContent;

  it("a caller on the deprecated `active` keeps the selection after a click", async () => {
    // Round 1: select() wrote the local value, which then shadowed `active`
    // for good, so a programmatic change after one click never showed.
    const { rerender } = render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    await fireEvent.click(screen.getAllByRole("tab")[1]!);
    await rerender({ tabs: BUTTON_TABS, active: "c" });
    expect(selectedLabel()).toContain("Projekte");
    await rerender({ tabs: BUTTON_TABS, active: "a" });
    expect(selectedLabel()).toContain("Übersicht");
  });

  it("an uncontrolled strip keeps its own pick", async () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS } });
    expect(selectedLabel()).toContain("Übersicht");
    await fireEvent.click(screen.getAllByRole("tab")[2]!);
    expect(selectedLabel()).toContain("Projekte");
  });

  it("never calls scrollIntoView (it scrolls the page, not just the strip)", async () => {
    const spy = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = spy;
    try {
      render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a", variant: "segmented" } });
      await fireEvent.click(screen.getAllByRole("tab")[2]!);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it("the segmented track keeps its well outside the faded scroller", () => {
    const { container } = render(TabsTest, {
      props: { tabs: BUTTON_TABS, active: "a", variant: "segmented" },
    });
    const frame = container.querySelector<HTMLElement>('[data-slot="tabs-track"]')!;
    const strip = container.querySelector<HTMLElement>('[data-slot="tabs"]')!;
    expect(frame.contains(strip)).toBe(true);
    expect(frame.className).toContain("border-(--segment-track-edge)");
    expect(frame.className).not.toContain("mask-image");
    expect(strip.className).toContain("data-[overflow=end]:[mask-image:");
    expect(strip.className).not.toContain("border-(--segment-track-edge)");
  });
});

/**
 * Layout for a strip of six 100px tabs in a 300px scroller (happy-dom has
 * none): each tab's box from its index, the strip's scroll range, and a
 * scrollTo that records how it was asked to move.
 */
function fakeLayout() {
  const proto = HTMLElement.prototype;
  const saved = {
    offsetLeft: Object.getOwnPropertyDescriptor(proto, "offsetLeft"),
    offsetWidth: Object.getOwnPropertyDescriptor(proto, "offsetWidth"),
    scrollWidth: Object.getOwnPropertyDescriptor(proto, "scrollWidth"),
    clientWidth: Object.getOwnPropertyDescriptor(proto, "clientWidth"),
    scrollTo: Element.prototype.scrollTo,
    fonts: Object.getOwnPropertyDescriptor(document, "fonts"),
  };
  const index = (el: Element) =>
    [...(el.parentElement?.querySelectorAll('[role="tab"]') ?? [])].indexOf(el);
  const isTab = (el: Element) => el.getAttribute("role") === "tab";
  const isStrip = (el: Element) => el.getAttribute("role") === "tablist";
  Object.defineProperty(proto, "offsetLeft", {
    configurable: true,
    get(this: HTMLElement) {
      return isTab(this) ? index(this) * 104 : 0;
    },
  });
  Object.defineProperty(proto, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return isTab(this) ? 100 : 0;
    },
  });
  Object.defineProperty(proto, "scrollWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return isStrip(this) ? 620 : 0;
    },
  });
  Object.defineProperty(proto, "clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return isStrip(this) ? 300 : 0;
    },
  });
  const calls: { left: number; behavior: string }[] = [];
  Element.prototype.scrollTo = function (this: Element, opts?: ScrollToOptions | number) {
    if (typeof opts === "object" && opts) {
      calls.push({ left: opts.left ?? 0, behavior: String(opts.behavior) });
      // An instant scroll lands at once; a smooth one has not moved yet.
      if (opts.behavior === "instant") this.scrollLeft = opts.left ?? 0;
    }
  } as typeof Element.prototype.scrollTo;
  // Fonts already loaded: `ready` is a resolved promise.
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { status: "loaded", ready: Promise.resolve() },
  });
  return {
    calls,
    restore() {
      for (const [key, d] of [
        ["offsetLeft", saved.offsetLeft],
        ["offsetWidth", saved.offsetWidth],
        ["scrollWidth", saved.scrollWidth],
        ["clientWidth", saved.clientWidth],
      ] as const)
        if (d) Object.defineProperty(proto, key, d);
        else delete (proto as unknown as Record<string, unknown>)[key];
      Element.prototype.scrollTo = saved.scrollTo;
      if (saved.fonts) Object.defineProperty(document, "fonts", saved.fonts);
      else delete (document as unknown as Record<string, unknown>).fonts;
    },
  };
}

const SIX = ["Übersicht", "Buchungen", "Rechnungen", "Belege", "Mitglieder", "Verlauf"].map(
  (label, i) => ({ id: `t${i}`, label }),
);

describe("Tabs scrolling", () => {
  it("a tab change glides, and nothing snaps it afterwards", async () => {
    const layout = fakeLayout();
    try {
      const { rerender } = render(TabsTest, { props: { tabs: SIX, active: "t0" } });
      layout.calls.length = 0;
      await rerender({ tabs: SIX, active: "t5" });
      // Let promise callbacks and a frame run, as the browser would.
      for (let i = 0; i < 5; i++) await Promise.resolve();
      await new Promise((r) => setTimeout(r, 20));
      expect(layout.calls.length).toBeGreaterThan(0);
      expect(layout.calls[0]!.behavior).toBe("smooth");
      expect(layout.calls.filter((c) => c.behavior === "instant")).toEqual([]);
    } finally {
      layout.restore();
    }
  });

  it("puts a chevron on an edge content hides past, out of the tab order", async () => {
    const layout = fakeLayout();
    try {
      const { container } = render(TabsTest, { props: { tabs: SIX, active: "t0" } });
      await Promise.resolve();
      const end = container.querySelector<HTMLButtonElement>(
        '[data-slot="tabs-scroll"][data-side="end"]',
      )!;
      const start = container.querySelector<HTMLButtonElement>(
        '[data-slot="tabs-scroll"][data-side="start"]',
      )!;
      expect(end.hidden).toBe(false);
      expect(start.hidden).toBe(true);
      expect(end.getAttribute("aria-hidden")).toBe("true");
      expect(end.tabIndex).toBe(-1);
      // It moves the strip by one tab, gliding, and changes no selection.
      layout.calls.length = 0;
      await fireEvent.click(end);
      expect(layout.calls[0]?.behavior).toBe("smooth");
      expect(layout.calls[0]!.left).toBeGreaterThan(0);
      expect(selectedLabel()).toContain("Übersicht");
    } finally {
      layout.restore();
    }
  });
});

function selectedLabel() {
  return screen.getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true")
    ?.textContent;
}

