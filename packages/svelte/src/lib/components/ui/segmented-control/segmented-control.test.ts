import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import SegmentedControl from "./segmented-control.svelte";

afterEach(() => cleanup());

const options = [
  { value: "a", label: "Option A" },
  { value: "b", label: "Option B" },
  { value: "c", label: "Option C", disabled: true },
];

describe("SegmentedControl", () => {
  it("renders a radiogroup container", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onChange: () => {} },
    });
    const group = screen.getByRole("radiogroup");
    expect(group).toBeTruthy();
  });

  it("right to left, ArrowLeft picks the next option and ArrowDown still does", async () => {
    const onValueChange = vi.fn();
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onValueChange, style: "direction: rtl" },
    });
    await fireEvent.keyDown(screen.getByRole("radio", { name: "Option A" }), { key: "ArrowLeft" });
    expect(onValueChange).toHaveBeenLastCalledWith("b");
    await fireEvent.keyDown(screen.getByRole("radio", { name: "Option B" }), { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenLastCalledWith("a");
    await fireEvent.keyDown(screen.getByRole("radio", { name: "Option A" }), { key: "ArrowDown" });
    expect(onValueChange).toHaveBeenLastCalledWith("b");
  });

  it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])("leaves an arrow with %s to the browser", async (modifier) => {
    const onValueChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", onValueChange } });
    const first = screen.getByRole("radio", { name: "Option A" });
    // fireEvent returns false once the default was prevented.
    expect(await fireEvent.keyDown(first, { key: "ArrowRight", [modifier]: true })).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("renders one radio per option", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onChange: () => {} },
    });
    const radios = screen.getAllByRole("radio");
    expect(radios.length).toBe(3);
  });

  it("marks the selected option with aria-checked=true", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "b", onChange: () => {} },
    });
    const selected = screen.getByRole("radio", { name: "Option B" });
    expect(selected.getAttribute("aria-checked")).toBe("true");
    const unselected = screen.getByRole("radio", { name: "Option A" });
    expect(unselected.getAttribute("aria-checked")).toBe("false");
  });

  it("renders all option labels", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onChange: () => {} },
    });
    expect(screen.getByText("Option A")).toBeTruthy();
    expect(screen.getByText("Option B")).toBeTruthy();
    expect(screen.getByText("Option C")).toBeTruthy();
  });

  it("calls onChange when an option is clicked", async () => {
    const onChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", onChange } });
    const optB = screen.getByRole("radio", { name: "Option B" });
    await fireEvent.click(optB);
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("disabled options are not clickable", async () => {
    const onChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", onChange } });
    const optC = screen.getByRole("radio", { name: "Option C" });
    expect(optC.hasAttribute("disabled")).toBe(true);
    await fireEvent.click(optC);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("supports ArrowRight to move selection forward", async () => {
    const onChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", onChange } });
    const group = screen.getByRole("radiogroup");
    await fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("supports ArrowLeft to move selection backward", async () => {
    const onChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "b", onChange } });
    const group = screen.getByRole("radiogroup");
    await fireEvent.keyDown(group, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("ArrowRight skips disabled options", async () => {
    const onChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "b", onChange } });
    const group = screen.getByRole("radiogroup");
    // From b, next is c (disabled), should wrap to a
    await fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("moves focus with the selection", async () => {
    const onChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", onChange } });
    const group = screen.getByRole("radiogroup");
    await fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("b");
    expect(document.activeElement).toBe(
      screen.getByRole("radio", { name: "Option B" }),
    );
  });

  it("keeps one tab stop when value matches no option", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "nope", onChange: () => {} },
    });
    const stops = screen
      .getAllByRole("radio")
      .filter((b) => b.getAttribute("tabindex") === "0");
    expect(stops).toHaveLength(1);
  });

  it("keeps the tab stop off a disabled option", () => {
    render(SegmentedControl, {
      // "c" is the disabled fixture option — a tabindex="0" there would be no
      // tab stop at all, and the group would drop out of the tab order.
      props: { "aria-label": "Auswahl", options, value: "c", onChange: () => {} },
    });
    expect(
      screen.getByRole("radio", { name: "Option A" }).getAttribute("tabindex"),
    ).toBe("0");
    expect(
      screen.getByRole("radio", { name: "Option C" }).getAttribute("tabindex"),
    ).toBe("-1");
  });

  it("merges custom class prop", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onChange: () => {}, class: "custom-seg" },
    });
    const group = screen.getByRole("radiogroup");
    expect(group.className).toContain("custom-seg");
  });

  it("keeps a disabled option a radio and paints it text-ink-300, not opacity-50", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onChange: () => {}, variant: "field" },
    });
    const locked = screen.getByRole("radio", { name: "Option C" });
    expect(locked.hasAttribute("disabled")).toBe(true);
    const tokens = locked.className.split(/\s+/);
    expect(tokens).toContain("disabled:text-ink-300");
    expect(tokens).not.toContain("disabled:opacity-50");
  });

  it("paints ONE on-state for every deprecated variant", () => {
    // Compared per TOKEN, not with toContain on the whole string.
    for (const variant of ["default", "field", "gate", "icons"] as const) {
      render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options, value: "a", onChange: () => {}, variant },
      });
      const on = screen.getByRole("radio", { name: "Option A" }).className.split(/\s+/);
      expect(on, variant).toContain("text-(--segment-on-ink)");
      expect(on, variant).toContain("bg-card");
      cleanup();
    }
  });

  it("maps the deprecated variants onto size, stretch and iconOnly", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", variant: "field" } });
    const track = screen.getByRole("radiogroup");
    // `field` always meant a form field: the flat 44 of the inputs.
    expect(track.dataset.size).toBe("field");
    expect(track.className.split(/\s+/)).toContain("min-h-11");
    expect(track.className).not.toMatch(/\bmd:min-h-10\b/);
    // `flex`, never `flex w-full`: a block flex fills its container and
    // still honours a caller's margin (GateLine's mx-4 overflowed by it).
    expect(track.className.split(/\s+/)).toContain("flex");
    expect(track.className.split(/\s+/)).not.toContain("w-full");
    cleanup();
    // `lens` keeps main's geometry: a hugging track whose segments spread
    // when the caller widens it.
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", variant: "lens" } });
    const lens = screen.getByRole("tablist");
    expect(lens.className.split(/\s+/)).toContain("inline-flex");
    expect(screen.getByRole("tab", { name: "Option A" }).className.split(/\s+/)).toContain("flex-1");
    cleanup();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", variant: "icons" } });
    const seg = screen.getByRole("radio", { name: "Option A" });
    expect(seg.getAttribute("title")).toBe("Option A");
    expect(seg.textContent?.trim()).toBe("");
  });

  it("gives each segment exactly one focus indicator, the inset focus ring", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onChange: () => {}, variant: "gate" },
    });
    const tokens = screen.getByRole("radio", { name: "Option A" }).className.split(/\s+/);
    expect(tokens).toContain("focus-visible:focus-ring-inset");
    expect(tokens.filter((t) => t.startsWith("focus-visible:"))).toEqual([
      "focus-visible:focus-ring-inset",
    ]);
  });

  it("the one value API: onValueChange and bind:value, onChange still fires", async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", onValueChange, onChange } });
    await fireEvent.click(screen.getByRole("radio", { name: "Option B" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(onChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("radio", { name: "Option B" }).getAttribute("aria-checked")).toBe(
      "true",
    );
  });

  it("every segment answers a 44px touch (hit-area) at every size", () => {
    for (const size of ["sm", "md", "field"] as const) {
      render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", size } });
      for (const r of screen.getAllByRole("radio")) {
        expect(r.className.split(/\s+/)).toContain("hit-area");
      }
      cleanup();
    }
  });

  it("renders testId as data-testid on the segment button", () => {
    render(SegmentedControl, {
      props: {
        "aria-label": "Auswahl",
        options: [{ value: "a", label: "Option A", testId: "seg-a" }],
        value: "a",
        onChange: () => {},
      },
    });
    expect(screen.getByTestId("seg-a").getAttribute("role")).toBe("radio");
  });

  it("lets the caller override data-slot", () => {
    render(SegmentedControl, {
      props: {
        "aria-label": "Auswahl",
        options,
        value: "a",
        onChange: () => {},
        "data-slot": "bezahlt-von-grid",
      },
    });
    expect(screen.getByRole("radiogroup").getAttribute("data-slot")).toBe(
      "bezahlt-von-grid",
    );
  });
});

describe("SegmentedControl — the icons variant", () => {
  const views = [
    { value: "list", label: "Zur Liste wechseln" },
    { value: "matrix", label: "Zur Beitrags-Matrix wechseln" },
  ];

  it("shows the glyph alone but keeps the label as name AND tooltip", () => {
    // The point of the variant: no printed text. That makes the label the only
    // thing standing between a glyph and an unreadable control, so it has to
    // reach BOTH a screen reader (accessible name) and a mouse (title).
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options: views, value: "list", onChange: () => {}, variant: "icons" },
    });
    const btn = screen.getByRole("radio", { name: "Zur Liste wechseln" });
    expect(btn.getAttribute("title")).toBe("Zur Liste wechseln");
    expect(btn.textContent?.trim()).toBe("");
  });

  it("stays a radiogroup with a roving tab stop on the selected option", () => {
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options: views, value: "matrix", onChange: () => {}, variant: "icons" },
    });
    expect(screen.getByRole("radiogroup")).toBeTruthy();
    const selected = screen.getByRole("radio", {
      name: "Zur Beitrags-Matrix wechseln",
    });
    expect(selected.getAttribute("aria-checked")).toBe("true");
    expect(selected.getAttribute("tabindex")).toBe("0");
    expect(
      screen.getByRole("radio", { name: "Zur Liste wechseln" }).getAttribute("tabindex"),
    ).toBe("-1");
  });

  it("prints its label in every other variant", () => {
    // The counter-probe for the first test: without it, `textContent === ""`
    // would also pass on a variant that lost its label everywhere.
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options: views, value: "list", onChange: () => {} },
    });
    expect(
      screen.getByRole("radio", { name: "Zur Liste wechseln" }).textContent?.trim(),
    ).toBe("Zur Liste wechseln");
  });
});

describe("SegmentedControl — the owner's segment picks", () => {
  it("the selected label is the brand's text pink", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a" } });
    const track = screen.getByRole("radiogroup").className.split(/\s+/);
    expect(track).toContain("[--segment-on-ink:var(--primary-text)]");
    expect(track.join(" ")).not.toContain("var(--selection)");
  });

  it("no chip edge, the selected label is 600", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a" } });
    const on = screen.getByRole("radio", { name: "Option A" }).className.split(/\s+/);
    const off = screen.getByRole("radio", { name: "Option B" }).className.split(/\s+/);
    expect(on).toContain("font-semibold");
    expect(off).not.toContain("font-semibold");
    for (const el of [
      screen.getByRole("radio", { name: "Option A" }),
      document.querySelector('[data-slot="segment-indicator"]'),
    ]) {
      const cls = (el?.className ?? "").split(/\s+/);
      expect(cls).not.toContain("inset-ring");
      expect(cls.filter((c) => c.startsWith("inset-ring-("))).toEqual([]);
      // A 0px ring still names `currentColor` (the pink label) in the
      // box-shadow; Atlas's ink-focus guard flags it. Bare or behind
      // any variant (`group-data-[indicator]/track:inset-ring-0`), it is out.
      expect(cls.filter((c) => /(^|:)inset-ring-0$/.test(c))).toEqual([]);
    }
  });

  it("reserves the 600 label width on every segment, so the chip never changes width", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a" } });
    for (const radio of screen.getAllByRole("radio")) {
      const label = radio.querySelector('[data-slot="segment-label"]');
      // The bold twin is a hidden ::after reading data-label: the text node
      // stays the only text, so the name and textContent are the label once.
      expect(label?.getAttribute("data-label")).toBe(radio.textContent?.trim());
      expect(label?.className.split(/\s+/)).toEqual(
        expect.arrayContaining(["after:font-semibold", "after:invisible", "after:h-0"]),
      );
    }
  });
});
