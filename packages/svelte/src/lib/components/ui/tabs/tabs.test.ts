/** Tabs: roles, the roving tab stop, the keyboard, the value API and the scrolling strip. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { compile } from "svelte/compiler";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import TabsTest from "./tabs.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import Tabs from "./Tabs.svelte";
import { tabId, tabPanelId } from "./tab-items.js";

const BUTTON_TABS = [
  { id: "a", label: "Übersicht" },
  { id: "b", label: "Rechnungen" },
  { id: "c", label: "Projekte" },
];

const LINK_TABS = [
  { id: "a", label: "Übersicht", href: "/app/x/uebersicht" },
  { id: "b", label: "Spenden", href: "/app/x/spenden" },
];

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("style");
});

/** Right to left, as the computed style reports it. */
const rtl = () => document.documentElement.style.setProperty("direction", "rtl");

describe("Tabs", () => {
  it("is a real tablist with real tabs", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    expect(screen.getByRole("tablist", { name: "Test-Tabs" })).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });

  it("the lane that follows the pointer is presentational and stands outside the tablist", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    const list = screen.getByRole("tablist");
    expect(list.parentElement!.getAttribute("role")).toBe("presentation");
    for (const tab of screen.getAllByRole("tab")) expect(tab.parentElement).toBe(list);
  });

  it("compiles without a warning, so an app may fail its check on one", () => {
    const file = resolve(import.meta.dirname, "Tabs.svelte");
    const { warnings } = compile(readFileSync(file, "utf8"), { filename: file, generate: false });
    expect(warnings.map((w) => w.code)).toEqual([]);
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

  it("points the active button tab at its panel, and no other tab at one that is not rendered", () => {
    for (const variant of ["underline", "segmented"] as const) {
      render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a", variant } });
      const tabs = screen.getAllByRole("tab");
      expect(tabs[0]!.id).toBe(tabId("a"));
      expect(tabs.map((t) => t.getAttribute("aria-controls"))).toEqual([tabPanelId("a"), null, null]);
      cleanup();
    }
  });

  it("right to left, ArrowLeft is the next tab and ArrowRight the previous one", async () => {
    rtl();
    render(TabsTest, { props: { tabs: BUTTON_TABS } });
    const tabs = screen.getAllByRole("tab");
    await fireEvent.keyDown(tabs[0]!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(tabs[1]);
    await fireEvent.keyDown(tabs[1]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabs[0]);
  });

  it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])("leaves an arrow with %s to the browser", async (modifier) => {
    const onValueChange = vi.fn();
    render(TabsTest, { props: { tabs: BUTTON_TABS, onValueChange } });
    // fireEvent returns false once the default was prevented.
    expect(
      await fireEvent.keyDown(screen.getAllByRole("tab")[0]!, { key: "ArrowRight", [modifier]: true }),
    ).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("reports a pick only when it changes the value", async () => {
    const onValueChange = vi.fn();
    render(TabsTest, { props: { tabs: BUTTON_TABS, onValueChange } });
    const tabs = screen.getAllByRole("tab");
    await fireEvent.click(tabs[0]!);
    expect(onValueChange).not.toHaveBeenCalled();
    await fireEvent.click(tabs[1]!);
    await fireEvent.click(tabs[1]!);
    expect(onValueChange.mock.calls).toEqual([["b"]]);
  });

  it("a controlled caller that refuses a pick hears nothing of it", async () => {
    const onValueChange = vi.fn();
    const refused: string[] = [];
    render(Tabs, {
      props: {
        tabs: BUTTON_TABS,
        "aria-label": "Test-Tabs",
        onValueChange,
        get value() {
          return "a";
        },
        set value(next: string) {
          refused.push(next);
        },
      },
    });
    await fireEvent.click(screen.getAllByRole("tab")[1]!);
    expect(refused).toEqual(["b"]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { selected: true }).textContent).toContain("Übersicht");
  });

  it("prints a count in the app's number format", () => {
    setAuroraFallback({ locale: "de-DE" });
    try {
      render(TabsTest, { props: { tabs: [{ id: "a", label: "Belege", count: 1204 }] } });
      expect(screen.getByRole("tab", { name: "Belege 1.204" })).toBeTruthy();
    } finally {
      setAuroraFallback();
    }
  });

  it("opens a link tab with Space, once per press, and leaves a button's Space to the browser", async () => {
    render(TabsTest, { props: { tabs: LINK_TABS, active: "a" } });
    const link = screen.getAllByRole("tab")[1]!;
    const opened = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener("click", opened);
    // Prevented: otherwise the page scrolls.
    expect(await fireEvent.keyDown(link, { key: " " })).toBe(false);
    expect(await fireEvent.keyDown(link, { key: " ", repeat: true })).toBe(false);
    expect(opened).toHaveBeenCalledTimes(1);
    cleanup();
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    expect(await fireEvent.keyDown(screen.getAllByRole("tab")[1]!, { key: " " })).toBe(true);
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

  it("is as tall as a control, and a short label is a full touch target", () => {
    render(TabsTest, { props: { tabs: BUTTON_TABS, active: "a" } });
    const cls = screen.getAllByRole("tab")[0]!.className.split(/\s+/);
    expect(cls).toContain("min-h-control-md");
    expect(cls).toContain("pointer-coarse:min-w-11");
  });

  it("segmented variant wears the one segmented track; pill is its alias", () => {
    for (const variant of ["segmented", "pill"] as const) {
      const { container } = render(TabsTest, {
        props: { tabs: BUTTON_TABS, active: "b", variant },
      });
      const list = container.querySelector('[data-slot="tabs-list"]')!;
      expect(list.getAttribute("data-variant")).toBe("segmented");
      expect(list.getAttribute("role")).toBe("tablist");
      const frame = list.closest<HTMLElement>('[data-slot="tabs"]')!;
      expect(frame.className.split(/\s+/)).toContain("bg-(--segment-track)");
      const on = screen.getByRole("tab", { selected: true }).className.split(/\s+/);
      expect(on).toContain("text-(--segment-on-ink,var(--au-selected-text))");
      expect(on).toContain("hit-area");
      cleanup();
    }
  });

  it("segmented tabs take the edge off their chosen tab as the switch does", () => {
    const edge = (props: object) => {
      render(Tabs, {
        props: { tabs: BUTTON_TABS, value: "a", variant: "segmented", "aria-label": "Test-Tabs", ...props },
      });
      const track = document.querySelector('[data-slot="tabs"]')!;
      const plain = track.className.split(/\s+/).includes("[--_segment-edge:transparent]");
      cleanup();
      return plain;
    };
    expect(edge({})).toBe(false);
    expect(edge({ chip: "plain" })).toBe(true);
    try {
      setAuroraFallback({ segmentChip: "plain" });
      expect(edge({})).toBe(true);
      expect(edge({ chip: "edged" })).toBe(false);
    } finally {
      setAuroraFallback();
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
        expect.arrayContaining(["after:font-(weight:--segment-on-weight,600)", "after:invisible", "after:h-0"]),
      );
    }
    expect(screen.getByRole("tab", { name: "Belege 3" })).toBeTruthy();
  });

  it("a scrolling strip fades the edge it hides content behind", () => {
    const { container } = render(TabsTest, {
      props: { tabs: BUTTON_TABS, active: "a" },
    });
    const list = container.querySelector('[data-slot="tabs-list"]')!;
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
    // A local value written on click would shadow `active`, and a later
    // change by the caller would never show.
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
    const frame = container.querySelector<HTMLElement>('[data-slot="tabs"]')!;
    const strip = container.querySelector<HTMLElement>('[data-slot="tabs-list"]')!;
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
      if (!isTab(this)) return 0;
      const start = index(this) * 104;
      return getComputedStyle(this).direction === "rtl" ? 300 - 100 - start : start;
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
      // A long label is wider than its room.
      const cut = this.classList.contains("truncate") && this.textContent!.length > 20;
      return isStrip(this) ? 620 : cut ? 1 : 0;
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

  /** The strip, and which of its chevrons show. */
  const parts = (container: HTMLElement) => {
    const chevron = (side: string) =>
      container.querySelector<HTMLButtonElement>(`[data-slot="tabs-scroll"][data-side="${side}"]`)!;
    return {
      strip: container.querySelector<HTMLElement>('[data-slot="tabs-list"]')!,
      shown: () => ({ start: !chevron("start").hidden, end: !chevron("end").hidden }),
      end: chevron("end"),
    };
  };

  it("right to left, scrolls to the active tab with a negative scrollLeft, as far as left to right", async () => {
    const layout = fakeLayout();
    try {
      const props = { tabs: SIX, active: "t3" };
      const ltr = parts(render(TabsTest, { props }).container);
      await Promise.resolve();
      const rest = ltr.strip.scrollLeft;
      expect(rest).toBeGreaterThan(0);
      expect(ltr.shown()).toEqual({ start: true, end: true });
      cleanup();
      rtl();
      const mirrored = parts(render(TabsTest, { props }).container);
      await Promise.resolve();
      expect(mirrored.strip.scrollLeft).toBe(-rest);
      expect(mirrored.shown()).toEqual({ start: true, end: true });
      layout.calls.length = 0;
      await fireEvent.click(mirrored.end);
      expect(layout.calls[0]!.left).toBeLessThan(-rest);
    } finally {
      layout.restore();
    }
  });

  it("tells its labels the strip's width while it overflows, in both variants", async () => {
    const layout = fakeLayout();
    try {
      for (const variant of ["underline", "segmented"] as const) {
        const { container } = render(TabsTest, { props: { tabs: SIX, active: "t0", variant } });
        await Promise.resolve();
        expect(parts(container).strip.style.getPropertyValue("--tabs-w")).toBe("300px");
        expect(container.querySelector('[role="tab"] .truncate')?.textContent).toBe("Übersicht");
        expect(container.querySelector('[role="tab"]')!.innerHTML).toContain("var(--tabs-w,100cqw)");
        cleanup();
      }
    } finally {
      layout.restore();
    }
  });

  it("a label that is cut says its whole text on hover, one that fits has no title", async () => {
    const layout = fakeLayout();
    try {
      const long = "Zuwendungsbestätigungen des Vorjahres";
      const tabs = [...SIX, { id: "long", label: long }];
      const { container } = render(TabsTest, { props: { tabs, active: "t0" } });
      await Promise.resolve();
      const titles = [...container.querySelectorAll('[role="tab"] .truncate')].map((el) =>
        el.getAttribute("title"),
      );
      expect(titles).toEqual([...SIX.map(() => null), long]);
    } finally {
      layout.restore();
    }
  });

  it("the rule follows the active tab when a tab is put before it", async () => {
    const layout = fakeLayout();
    try {
      const { container, rerender } = render(TabsTest, { props: { tabs: SIX, active: "t1" } });
      const { strip } = parts(container);
      // The strip needs a size of its own for the indicator to place.
      Object.defineProperty(strip, "offsetWidth", { configurable: true, value: 300 });
      await rerender({ tabs: [...SIX], active: "t0" });
      expect(strip.style.getPropertyValue("--ind-start")).toBe("0px");
      await rerender({ tabs: [{ id: "new", label: "Neu" }, ...SIX], active: "t0" });
      await new Promise((r) => setTimeout(r, 0));
      expect(strip.style.getPropertyValue("--ind-start")).toBe("104px");
    } finally {
      layout.restore();
    }
  });

  it("a chevron is as wide as the fade's transparent run and has no touch hull over the next tab", () => {
    const { container } = render(TabsTest, { props: { tabs: SIX, active: "t0" } });
    const cls = parts(container).end.className.split(/\s+/);
    expect(cls).toEqual(expect.arrayContaining(["w-7", "inset-y-0"]));
    expect(cls).not.toContain("hit-area");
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

