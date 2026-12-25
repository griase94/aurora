/**
 * Aurora — FilterChips, a frozen contract: ≥44px hit area,
 * ?param= via goto keepFocus. Behavioral law: the empty-value chip ("Alle")
 * DELETES the param; ANY chip change deletes ?page= (pagination reset).
 *
 * Since 26.08 the row is a `radiogroup` with `aria-checked` instead of a
 * `group` with `aria-current`: `aria-current` is a navigation role, and this
 * is a single choice. The visual promises (edge contrast, a constant box
 * width, badge contrast) depend on rendered pixels and live in an
 * interaction spec; this file holds what can be checked without layout:
 * roles, state attributes, the roving tabindex, the keyboard.
 */
import { describe, it, expect, afterEach, beforeEach, vi, type MockInstance, beforeAll, afterAll } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { setAuroraFallback } from "./_shared/aurora-context.js";
import { memoryRouter, type AuroraRouter } from "./_shared/aurora-router.js";

import FilterChips from "./FilterChips.svelte";
import { deFallback } from "../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

// The row reads the URL and navigates through the AuroraContext router;
// a memory router at this address stands in for the app's.
let goto: MockInstance<AuroraRouter["goto"]>;

beforeEach(() => {
  const router = memoryRouter(
    "http://localhost/app/transaktionen?typ=ausgaben&year=2026&page=3",
  );
  goto = vi.spyOn(router, "goto");
  setAuroraFallback({ ...deFallback, router });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setAuroraFallback(deFallback);
});

const OPTIONS = [
  { value: "", label: "Alle" },
  { value: "ausgaben", label: "Ausgaben" },
  { value: "einnahmen", label: "Einnahmen" },
  { value: "spenden", label: "Spenden" },
];

describe("FilterChips", () => {
  it("renders one radio per option with ≥44px hit area and stable testids", () => {
    render(FilterChips, {
      props: { options: OPTIONS, active: "", paramName: "typ" },
    });
    expect(screen.getByRole("radiogroup", { name: "Filter" })).toBeTruthy();
    const radios = screen.getAllByRole("radio");
    expect(radios.length).toBe(4);
    for (const b of radios) expect(b.className).toContain("min-h-11");
    expect(screen.getByTestId("filter-chip-alle")).toBeTruthy();
    expect(screen.getByTestId("filter-chip-spenden")).toBeTruthy();
  });

  it("selectedLook rest: „Alle“ is checked but looks like any chip at rest", () => {
    render(FilterChips, {
      props: {
        options: [{ value: "", label: "Alle", selectedLook: "rest" }, ...OPTIONS.filter((o) => o.value !== "")],
        active: "",
        onSelect: () => {},
      },
    });
    const alle = screen.getByRole("radio", { name: "Alle" });
    expect(alle.getAttribute("aria-checked")).toBe("true");
    const visual = alle.querySelector("span")!.className;
    expect(visual).not.toContain("bg-(image:--pill-fill-on)");
    // No ink ring either: a 1.5px ring beside a pink chip read as a second
    // focus ring.
    expect(visual).not.toContain("inset_0_0_0_1.5px");
    expect(visual).toContain("shadow-(--pill-edge-ring)");
  });

  it("a zero-count chip at rest mutes its label, and stays operable", () => {
    render(FilterChips, {
      props: {
        options: [
          { value: "", label: "Alle", selectedLook: "rest" },
          { value: "offen", label: "Offen", count: 0 },
          { value: "bezahlt", label: "Bezahlt", count: 3 },
        ],
        active: "",
        onSelect: () => {},
      },
    });
    const zero = screen.getByRole("radio", { name: /Offen/ });
    expect(zero.querySelector("span")!.className).toContain("text-ink-500");
    expect(zero.hasAttribute("disabled")).toBe(false);
    const some = screen.getByRole("radio", { name: /Bezahlt/ });
    expect(some.querySelector("span")!.className).toContain("text-ink-700");
  });

  it("selectedLook quiet („Alle“ at rest) is checked in ink, without the pink fill or glow", () => {
    render(FilterChips, {
      props: {
        options: [{ value: "", label: "Alle", selectedLook: "quiet" }, ...OPTIONS.filter((o) => o.value !== "")],
        active: "",
        onSelect: () => {},
      },
    });
    const alle = screen.getByRole("radio", { name: "Alle" });
    expect(alle.getAttribute("aria-checked")).toBe("true");
    const visual = alle.querySelector("span")!.className;
    expect(visual).not.toContain("bg-(image:--pill-fill-on)");
    expect(visual).not.toContain("--glow-brand");
    expect(visual).toContain("text-ink-900");
  });

  it("the counter of a quiet „Alle“ is ink too, and its zero can be seen", () => {
    for (const count of [118, 0]) {
      const { container } = render(FilterChips, {
        props: {
          options: [{ value: "", label: "Alle", count, selectedLook: "quiet" }, ...OPTIONS.filter((o) => o.value !== "")],
          active: "",
          onSelect: () => {},
        },
      });
      const badge = container.querySelector('[data-testid$="-alle"] > span > span:last-child')!;
      expect(badge.textContent).toBe(String(count));
      expect(badge.className).toContain(count ? "text-ink-900" : "text-ink-700");
      expect(badge.className).not.toContain("primary-foreground");
      expect(badge.className).not.toContain("--pill-count-on");
      cleanup();
    }
  });

  it("active chip: brand fill, white label, aria-checked", () => {
    render(FilterChips, {
      props: { options: OPTIONS, active: "ausgaben", paramName: "typ" },
    });
    const active = screen.getByRole("radio", { name: "Ausgaben" });
    expect(active.getAttribute("aria-checked")).toBe("true");
    const visual = active.querySelector("span")!;
    expect(visual.className).toContain("bg-(image:--pill-fill-on)");
    expect(visual.className).toContain("text-primary-foreground");
    const inactive = screen.getByRole("radio", { name: "Alle" });
    expect(inactive.getAttribute("aria-checked")).toBe("false");
    // The edge is an inset RING, not a `border`: that is why a state change
    // costs no box-model pixel and the row no longer shifts.
    expect(inactive.querySelector("span")!.className).toContain(
      "shadow-(--pill-edge-ring)",
    );
    // Only forced colours draw a border (on both states, so nothing shifts).
    const unforced = inactive
      .querySelector("span")!
      .className.split(/\s+/)
      .filter((t) => !t.startsWith("forced-colors:"));
    expect(unforced.some((t) => /^border\b/.test(t))).toBe(false);
  });

  it("the row wears no fade unless it is the one row that overflows", () => {
    // A fade on a row that fits says "there is more" and there is not.
    const { container, unmount } = render(FilterChips, {
      props: { options: OPTIONS, active: "", paramName: "typ" },
    });
    const quiet = container.querySelector('[role="radiogroup"]')!;
    expect(quiet.className).toContain("scroll-x-quiet");
    expect(quiet.className).not.toContain("scroll-hint-x");
    expect(quiet.className).not.toContain("mask-image");
    // A row that is not a scroller wraps at 390 instead of clipping a chip.
    expect(quiet.className).toContain("max-sm:flex-wrap");
    unmount();

    const five = render(FilterChips, {
      props: {
        options: OPTIONS,
        active: "",
        paramName: "typ",
        allowFive: true,
      },
    });
    const hinted = five.container.querySelector('[role="radiogroup"]')!;
    // The scroller fades the edge it hides chips behind, measured
    // (overflowFade sets data-overflow), not a static right-hand mask.
    expect(hinted.className).toContain("data-[overflow=start]:[mask-image:");
    expect(hinted.className).toContain("data-[overflow=end]:[mask-image:");
    expect(hinted.className).not.toContain("scroll-hint-x");
    expect(hinted.className).not.toContain("max-sm:flex-wrap");
  });

  it("bleed runs a scrolling row to the pane's END edge, and leaves a wrapping one in its column", () => {
    const row = (allowFive: boolean) =>
      render(FilterChips, {
        props: { options: OPTIONS, active: "", paramName: "typ", bleed: true, allowFive },
      }).container.querySelector('[role="radiogroup"]')!.className;
    const scrolls = row(true);
    expect(scrolls).toContain("max-sm:-me-4");
    expect(scrolls).toContain("snap-x");
    // The end edge only: a leading bleed would pull the first chip under
    // whatever precedes the row.
    expect(scrolls).not.toMatch(/-m[lsx]-4/);
    // A wrapped row starts on the line of what stands above it.
    expect(row(false)).not.toMatch(/max-sm:(-?m[lrsex]|p[lrsex])-/);
  });

  it('countsFrom="md" hides the badge AND the padding it occupies', () => {
    // Hiding only the badge leaves a lopsided capsule: `pe-1.5` is the room
    // the badge used to stand in.
    const { container } = render(FilterChips, {
      props: {
        options: [{ value: "", label: "Alle", count: 12 }],
        active: "",
        paramName: "status",
        countsFrom: "md",
      },
    });
    const cap = container.querySelector('[role="radio"] > span')!;
    expect(cap.className).toContain("pe-1.5");
    expect(cap.className).toContain("max-md:pe-[13px]");
    // The label, then the counter.
    expect(cap.lastElementChild!.className).toContain("max-md:hidden");
  });

  it("a zero counter renders as an outline, active and inactive", () => {
    // `pillCountClass`'s two zero branches had NO occurrence in any rendered
    // DOM — not in a fixture, not in a spec. Their classes were
    // pinned in `pill-class.test.ts`, which proves what the function returns
    // and nothing about a chip ever wearing it: a count of 0 only reaches the
    // badge because `opt.count !== undefined` beats a falsy check, and that is
    // exactly the kind of branch a `count && ...` refactor silently deletes
    // (a class nobody rendered is an assertion).
    //
    // "Zero" is the whole point of the branch: a filter with no matches must
    // read as an empty slot rather than as a solid badge announcing 0.
    const { container } = render(FilterChips, {
      props: {
        options: [
          { value: "", label: "Alle", count: 7 },
          { value: "abgelehnt", label: "Abgelehnt", count: 0 },
        ],
        active: "abgelehnt",
        paramName: "status",
      },
    });

    const badgeOf = (testId: string) =>
      container.querySelector(`[data-testid="${testId}"] > span > span:last-child`);

    // Active + zero: no shield, white digit on the fill, hairline ring.
    const active = badgeOf("filter-chip-abgelehnt");
    expect(active, "the active zero chip rendered a badge").toBeTruthy();
    expect(active!.textContent).toBe("0");
    expect(active!.className).toContain("bg-transparent");
    expect(active!.className).toContain("var(--primary-foreground)_72%");
    expect(active!.className).not.toContain("bg-(--pill-count-on)");

    // Inactive + non-zero, as the counter-probe: same row, filled chip.
    const inactive = badgeOf("filter-chip-alle");
    expect(inactive!.textContent).toBe("7");
    expect(inactive!.className).toContain("bg-(--pill-count)");
    expect(inactive!.className).not.toContain("bg-transparent");

    cleanup();

    // Inactive + zero: the branch a reader is most likely to meet, since a
    // row shows one selection and every other option may sit at 0.
    const second = render(FilterChips, {
      props: {
        options: [{ value: "abgelehnt", label: "Abgelehnt", count: 0 }],
        active: "",
        paramName: "status",
      },
    });
    const quiet = second.container.querySelector(
      '[data-testid="filter-chip-abgelehnt"] > span > span:last-child',
    );
    expect(quiet, "the inactive zero chip rendered a badge").toBeTruthy();
    expect(quiet!.textContent).toBe("0");
    expect(quiet!.className).toContain("bg-transparent");
    expect(quiet!.className).toContain("shadow-(--pill-edge-ring)");
  });

  it("the radiogroup's name is overridable for a second row on one page", () => {
    render(FilterChips, {
      props: {
        options: OPTIONS,
        active: "",
        paramName: "art",
        ariaLabel: "Mitgliedsart",
      },
    });
    expect(
      screen.getByRole("radiogroup", { name: "Mitgliedsart" }),
    ).toBeTruthy();
  });

  it("roving tabindex: the group is ONE tab stop, and it sits on the selection", () => {
    render(FilterChips, {
      props: { options: OPTIONS, active: "spenden", paramName: "typ" },
    });
    const radios = screen.getAllByRole("radio");
    const stops = radios.filter((r) => r.getAttribute("tabindex") === "0");
    expect(stops.length).toBe(1);
    expect(stops[0]!.getAttribute("data-testid")).toBe("filter-chip-spenden");
  });

  it("an active value this row does not carry still leaves it reachable", () => {
    // Deep link ?typ=beitraege on a row that only knows four other values:
    // without a fallback every chip would be tabindex=-1 and the whole filter
    // would drop out of the tab order.
    render(FilterChips, {
      props: {
        options: OPTIONS,
        active: "kennt-die-reihe-nicht",
        paramName: "typ",
      },
    });
    const stops = screen
      .getAllByRole("radio")
      .filter((r) => r.getAttribute("tabindex") === "0");
    expect(stops.length).toBe(1);
    expect(stops[0]!.getAttribute("data-testid")).toBe("filter-chip-alle");
  });

  it("ArrowRight selects the next option (Auswahl folgt dem Fokus)", async () => {
    render(FilterChips, {
      props: { options: OPTIONS, active: "ausgaben", paramName: "typ" },
    });
    // OPTIONS[1] is "ausgaben": the active pill, and so the focused one.
    await fireEvent.keyDown(screen.getByRole("radio", { name: "Ausgaben" }), {
      key: "ArrowRight",
    });
    expect(goto).toHaveBeenCalledWith(
      "/app/transaktionen?typ=einnahmen&year=2026",
      { keepFocus: true, noScroll: true },
    );
  });

  it("ArrowLeft wraps from the first option to the last", async () => {
    render(FilterChips, {
      props: { options: OPTIONS, active: "", paramName: "typ" },
    });
    await fireEvent.keyDown(screen.getByRole("radio", { name: "Alle" }), {
      key: "ArrowLeft",
    });
    expect(goto).toHaveBeenCalledWith(
      "/app/transaktionen?typ=spenden&year=2026",
      { keepFocus: true, noScroll: true },
    );
  });

  it("right to left, ArrowLeft is the next option and ArrowRight the previous one", async () => {
    const onSelect = vi.fn();
    document.documentElement.style.setProperty("direction", "rtl");
    try {
      render(FilterChips, { props: { options: OPTIONS, active: "ausgaben", onSelect } });
      const chip = screen.getByRole("radio", { name: "Ausgaben" });
      await fireEvent.keyDown(chip, { key: "ArrowLeft" });
      expect(onSelect).toHaveBeenLastCalledWith("einnahmen");
      await fireEvent.keyDown(chip, { key: "ArrowRight" });
      expect(onSelect).toHaveBeenLastCalledWith("");
      await fireEvent.keyDown(chip, { key: "ArrowDown" });
      expect(onSelect).toHaveBeenLastCalledWith("einnahmen");
    } finally {
      document.documentElement.removeAttribute("style");
    }
  });

  it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])("leaves an arrow with %s to the browser", async (modifier) => {
    const onSelect = vi.fn();
    render(FilterChips, { props: { options: OPTIONS, active: "ausgaben", onSelect } });
    const chip = screen.getByRole("radio", { name: "Ausgaben" });
    // fireEvent returns false once the default was prevented.
    expect(await fireEvent.keyDown(chip, { key: "ArrowLeft", [modifier]: true })).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("click writes ?{paramName}= via goto keepFocus, preserves other params, deletes ?page=", async () => {
    render(FilterChips, {
      props: { options: OPTIONS, active: "ausgaben", paramName: "typ" },
    });
    await fireEvent.click(screen.getByRole("radio", { name: "Spenden" }));
    expect(goto).toHaveBeenCalledWith(
      "/app/transaktionen?typ=spenden&year=2026",
      {
        keepFocus: true,
        noScroll: true,
      },
    );
  });

  it('the empty-value chip ("Alle") DELETES the param — and still deletes ?page=', async () => {
    render(FilterChips, {
      props: { options: OPTIONS, active: "ausgaben", paramName: "typ" },
    });
    await fireEvent.click(screen.getByRole("radio", { name: "Alle" }));
    expect(goto).toHaveBeenCalledWith("/app/transaktionen?year=2026", {
      keepFocus: true,
      noScroll: true,
    });
  });
});

describe("FilterChips absorbs TogglePill and MultiselectChip", () => {
  const STATUS = [
    { value: "offen", label: "Offen", count: 12 },
    { value: "bezahlt", label: "Bezahlt", count: 0 },
    { value: "fest", label: "Festgeschrieben", disabled: true },
  ];

  it("the scroller's clearance is the fade width, composed without editing a constant", () => {
    const { container } = render(FilterChips, {
      props: {
        options: OPTIONS,
        active: "",
        paramName: "typ",
        allowFive: true,
      },
    });
    const row = container.querySelector('[role="radiogroup"]')!;
    const tokens = row.className.split(/\s+/);
    expect(tokens).toContain("max-sm:pe-10");
    expect(tokens).toContain("max-sm:scroll-pe-10");
    expect(tokens).not.toContain("max-sm:pr-6");
  });

  it("a scrolling row that bleeds keeps the fade's end padding", () => {
    const { container } = render(FilterChips, {
      props: { options: OPTIONS, active: "", paramName: "typ", allowFive: true, bleed: true },
    });
    const tokens = container.querySelector('[role="radiogroup"]')!.className.split(/\s+/);
    expect(tokens).toEqual(expect.arrayContaining(["max-sm:pe-10", "max-sm:-me-4", "overscroll-x-contain"]));
    // A physical padding is emitted after a logical one and would win.
    expect(tokens).not.toContain("max-sm:pr-4");
  });

  it("multiple: independent toggles with the one value API; reset once one is on", async () => {
    const onValueChange = vi.fn();
    render(FilterChips, {
      props: {
        mode: "multiple",
        ariaLabel: "Status",
        options: STATUS,
        value: [],
        onValueChange,
      },
    });
    expect(screen.getByRole("group", { name: "Status" })).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Alle zurücksetzen" }),
    ).toBeNull();

    const offen = screen.getByRole("button", { name: /Offen/ });
    expect(offen.getAttribute("aria-pressed")).toBe("false");
    await fireEvent.click(offen);
    expect(onValueChange).toHaveBeenLastCalledWith(["offen"]);
    expect(offen.getAttribute("aria-pressed")).toBe("true");

    const reset = screen.getByRole("button", { name: "Alle zurücksetzen" });
    await fireEvent.click(reset);
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(
      screen.queryByRole("button", { name: "Alle zurücksetzen" }),
    ).toBeNull();
    expect(goto).not.toHaveBeenCalled();
  });

  it("multiple: a disabled chip refuses, and locked-on looks different from locked-off", async () => {
    const onValueChange = vi.fn();
    const { container } = render(FilterChips, {
      props: {
        mode: "multiple",
        options: STATUS,
        value: ["fest"],
        onValueChange,
      },
    });
    const fest = screen.getByRole("button", { name: /Festgeschrieben/ });
    expect(fest.getAttribute("aria-disabled")).toBe("true");
    await fireEvent.click(fest);
    expect(onValueChange).not.toHaveBeenCalled();
    const cap = fest.querySelector("span")!;
    // Locked-on is the brand tint role, not a 2px ring that reads as focus
    // nor an ad-hoc mix of another hue ...
    expect(cap.className).toContain("bg-brand-tint");
    expect(cap.className).not.toContain("inset-ring-2");
    expect(cap.className).not.toContain("color-mix");
    // ... every locked chip shows the Lock, and the lock is announced once,
    // by aria-disabled, with no hidden German word from core beside it.
    expect(fest.querySelector("svg")).toBeTruthy();
    expect(fest.textContent).not.toContain("gesperrt");
    expect(container.querySelector('[data-mode="multiple"]')).toBeTruthy();
  });

  it("multiple: „Alle zurücksetzen“ leaves a locked chip as it is", async () => {
    const onValueChange = vi.fn();
    render(FilterChips, {
      props: {
        mode: "multiple",
        options: STATUS,
        value: ["offen", "fest"],
        onValueChange,
      },
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Alle zurücksetzen" }),
    );
    expect(onValueChange).toHaveBeenLastCalledWith(["fest"]);
    // Only the locked chip is on: nothing left the reset may clear.
    expect(
      screen.queryByRole("button", { name: "Alle zurücksetzen" }),
    ).toBeNull();
  });

  it("multiple: layout=grid lays the chips out in the given columns", () => {
    const { container } = render(FilterChips, {
      props: {
        mode: "multiple",
        layout: "grid",
        columns: 4,
        options: [1, 2, 3, 4, 5].map((n) => ({
          value: String(n),
          label: `M${n}`,
        })),
      },
    });
    const group = container.querySelector('[role="group"]') as HTMLElement;
    expect(group.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");
  });

  it("a held Enter on the reset does not press what takes the focus", async () => {
    const next = document.createElement("button");
    document.body.append(next);
    render(FilterChips, {
      props: {
        mode: "removable",
        items: [
          { key: "a", label: "Status", value: "Offen" },
          { key: "b", label: "Jahr", value: "2026" },
        ],
        onRemove: () => {},
        onReset: () => {},
        ariaLabel: "Aktive Filter",
        testIdPrefix: "f",
      },
    });
    const press = (el: Element, type: string, repeat = false) => {
      const e = new KeyboardEvent(type, { key: "Enter", repeat, bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    // A menu's trigger opens on the keydown, prevented or not.
    const heard = vi.fn();
    next.addEventListener("keydown", heard);
    expect(press(screen.getByTestId("f-reset"), "keydown")).toBe(false);
    expect(press(next, "keydown", true)).toBe(true);
    // Another key that goes up ends nothing.
    next.dispatchEvent(new KeyboardEvent("keyup", { key: "Tab", bubbles: true }));
    expect(press(next, "keydown", true)).toBe(true);
    expect(heard).not.toHaveBeenCalled();
    press(next, "keyup");
    expect(press(next, "keydown", true)).toBe(false);
    expect(heard).toHaveBeenCalledOnce();
    next.remove();
  });

  it("removable: one chip per active filter; reset from two chips on", async () => {
    const onRemove = vi.fn();
    const onReset = vi.fn();
    const items = [
      { key: "status", label: "Status", value: "Offen" },
      { key: "sphaere", label: "Sphäre", value: "Ideeller Bereich" },
    ];
    const { rerender } = render(FilterChips, {
      props: {
        mode: "removable",
        ariaLabel: "Aktive Filter",
        items,
        onRemove,
        onReset,
      },
    });
    expect(screen.getByRole("group", { name: "Aktive Filter" })).toBeTruthy();
    await fireEvent.click(
      screen.getByRole("button", { name: "Status: Offen entfernen" }),
    );
    expect(onRemove).toHaveBeenCalledWith("status");
    await fireEvent.click(
      screen.getByRole("button", { name: "Alle zurücksetzen" }),
    );
    expect(onReset).toHaveBeenCalledTimes(1);

    await rerender({
      mode: "removable",
      items: items.slice(1),
      onRemove,
      onReset,
    });
    // One chip: its own × already clears everything.
    expect(
      screen.queryByRole("button", { name: "Alle zurücksetzen" }),
    ).toBeNull();
  });

  describe("removable: focus moves to the chip that takes the removed one's place", () => {
    const ABC = [
      { key: "a", label: "A", value: "1" },
      { key: "b", label: "B", value: "2" },
      { key: "c", label: "C", value: "3" },
    ];

    /** A parent that drops the removed key, the way a page's filter state does. */
    function renderOwned() {
      let current = [...ABC];
      const view = render(FilterChips, {
        props: {
          mode: "removable",
          ariaLabel: "Aktive Filter",
          items: current,
          onRemove,
        },
      });
      function onRemove(key: string) {
        current = current.filter((item) => item.key !== key);
        void view.rerender({
          mode: "removable",
          ariaLabel: "Aktive Filter",
          items: current,
          onRemove,
        });
      }
      return view;
    }

    async function removeVia(name: string, key: "Delete" | "click") {
      const button = screen.getByRole("button", { name: `${name} entfernen` });
      button.focus();
      if (key === "click") await fireEvent.click(button);
      else await fireEvent.keyDown(button, { key: "Delete" });
      // removeItem awaits one tick after the parent re-rendered.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    it.each([
      ["the first chip (Delete)", "A: 1", "Delete", "B: 2 entfernen"],
      ["a middle chip (click)", "B: 2", "click", "C: 3 entfernen"],
      ["the last chip (Delete)", "C: 3", "Delete", "B: 2 entfernen"],
    ] as const)("removing %s", async (_case, name, key, expected) => {
      renderOwned();
      await removeVia(name, key);
      expect(document.activeElement?.getAttribute("aria-label")).toBe(expected);
    });

    it("removing the only chip leaves focus on the row", async () => {
      const onRemove = vi.fn();
      const { rerender } = render(FilterChips, {
        props: {
          mode: "removable",
          ariaLabel: "Aktive Filter",
          items: ABC.slice(0, 1),
          onRemove,
        },
      });
      onRemove.mockImplementation(
        () =>
          void rerender({
            mode: "removable",
            ariaLabel: "Aktive Filter",
            items: [],
            onRemove,
          }),
      );
      await removeVia("A: 1", "Delete");
      const group = screen.getByRole("group", { name: "Aktive Filter" });
      expect(document.activeElement).toBe(group);
      // The focused empty row says so instead of being a bare bar.
      expect(group.textContent).toContain("Keine Filter aktiv");
    });

    it("removing the only chip hands focus to emptyFocus when one is named", async () => {
      const trigger = document.createElement("button");
      trigger.id = "add-filter";
      document.body.append(trigger);
      const onRemove = vi.fn();
      const { rerender } = render(FilterChips, {
        props: {
          mode: "removable",
          ariaLabel: "Aktive Filter",
          items: ABC.slice(0, 1),
          onRemove,
          emptyFocus: "#add-filter",
        },
      });
      onRemove.mockImplementation(
        () =>
          void rerender({
            mode: "removable",
            ariaLabel: "Aktive Filter",
            items: [],
            onRemove,
            emptyFocus: "#add-filter",
          }),
      );
      await removeVia("A: 1", "Delete");
      expect(document.activeElement).toBe(trigger);
      trigger.remove();
    });

    it("waits for a parent that drops the chip later (a goto), then moves focus", async () => {
      // Reading the row one tick after the click found the
      // removed button still mounted; focus then fell to <body>.
      let current = [...ABC];
      const view = render(FilterChips, {
        props: {
          mode: "removable",
          ariaLabel: "Aktive Filter",
          items: current,
          onRemove,
        },
      });
      function onRemove(key: string) {
        setTimeout(() => {
          current = current.filter((item) => item.key !== key);
          void view.rerender({
            mode: "removable",
            ariaLabel: "Aktive Filter",
            items: current,
            onRemove,
          });
        }, 20);
      }
      await removeVia("A: 1", "Delete");
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "B: 2 entfernen",
      );
    });

    it("a declined removal does not pull focus back on a later, unrelated shrink", async () => {
      // The request used to stay pending until ANY shrink.
      const outside = document.createElement("input");
      document.body.append(outside);
      const onRemove = vi.fn();
      const { rerender } = render(FilterChips, {
        props: {
          mode: "removable",
          ariaLabel: "Aktive Filter",
          items: ABC,
          onRemove,
        },
      });
      await removeVia("A: 1", "Delete"); // the parent declines: items stay
      outside.focus();
      await fireEvent.pointerDown(outside);
      await rerender({
        mode: "removable",
        ariaLabel: "Aktive Filter",
        items: ABC.slice(1),
        onRemove,
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(document.activeElement).toBe(outside);
      outside.remove();
    });
  });
});
