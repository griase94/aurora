import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { createRawSnippet, tick } from "svelte";
import { wordRoom } from "./segment-room.js";
import { AURORA_CONTEXT_KEY, createAuroraContext, setAuroraFallback } from "../_shared/aurora-context.js";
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

  it("a caller's onkeydown runs first, and the arrow keys still work", async () => {
    const onkeydown = vi.fn();
    const onValueChange = vi.fn();
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options, value: "a", onValueChange, onkeydown },
    });
    await fireEvent.keyDown(screen.getByRole("radio", { name: "Option A" }), { key: "ArrowRight" });
    expect(onkeydown).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("b");
  });

  it("a caller's onkeydown may keep the key for itself", async () => {
    const onValueChange = vi.fn();
    render(SegmentedControl, {
      props: {
        "aria-label": "Auswahl",
        options,
        value: "a",
        onValueChange,
        onkeydown: (e: KeyboardEvent) => e.preventDefault(),
      },
    });
    await fireEvent.keyDown(screen.getByRole("radio", { name: "Option A" }), { key: "ArrowRight" });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  describe("an option that is off with a reason", () => {
    const withReason = [
      { value: "a", label: "Option A" },
      { value: "b", label: "Option B", disabled: "Closed since March" },
      { value: "c", label: "Option C" },
    ];
    const radio = (name: string) => screen.getByRole("radio", { name });

    it("stays within reach, says why and cannot be chosen", async () => {
      const onValueChange = vi.fn();
      render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options: withReason, value: "a", onValueChange },
      });
      const off = radio("Option B");
      expect(off.hasAttribute("disabled")).toBe(false);
      expect(off.getAttribute("aria-disabled")).toBe("true");
      expect(off.getAttribute("title")).toBe("Closed since March");
      const described = document.getElementById(off.getAttribute("aria-describedby")!);
      expect(described?.textContent).toBe("Closed since March");
      await fireEvent.click(off);
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("an arrow key stops on it without choosing it, and the next one goes on from there", async () => {
      const onValueChange = vi.fn();
      render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options: withReason, value: "a", onValueChange },
      });
      radio("Option A").focus();
      await fireEvent.keyDown(radio("Option A"), { key: "ArrowRight" });
      expect(document.activeElement).toBe(radio("Option B"));
      expect(onValueChange).not.toHaveBeenCalled();
      await fireEvent.keyDown(radio("Option B"), { key: "ArrowRight" });
      expect(document.activeElement).toBe(radio("Option C"));
      expect(onValueChange).toHaveBeenLastCalledWith("c");
    });

    const stops = () => screen.getAllByRole("radio").filter((r) => r.getAttribute("tabindex") === "0");

    it("carries the tab stop while it holds the focus, so Tab leaves the group from there", async () => {
      render(SegmentedControl, { props: { "aria-label": "Auswahl", options: withReason, value: "a" } });
      expect(stops()).toEqual([radio("Option A")]);
      radio("Option A").focus();
      await fireEvent.keyDown(radio("Option A"), { key: "ArrowRight" });
      expect(document.activeElement).toBe(radio("Option B"));
      expect(stops()).toEqual([radio("Option B")]);
      radio("Option B").blur();
      await tick();
      expect(stops()).toEqual([radio("Option A")]);
    });

    it("takes the tab stop when it is chosen, or when nothing else can be reached", async () => {
      const { rerender } = render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options: withReason, value: "b" },
      });
      expect(stops()).toEqual([radio("Option B")]);
      await rerender({
        options: [
          { value: "a", label: "Option A", disabled: true },
          { value: "b", label: "Option B", disabled: "Closed since March" },
        ],
        value: "a",
      });
      expect(stops()).toEqual([radio("Option B")]);
    });

    it("a glyph alone keeps its name in the tooltip, before the reason", () => {
      render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options: withReason, value: "a", iconOnly: true },
      });
      expect(radio("Option B").getAttribute("title")).toBe("Option B: Closed since March");
      expect(radio("Option B").hasAttribute("data-disabled")).toBe(true);
      expect(radio("Option A").getAttribute("title")).toBe("Option A");
      expect(radio("Option A").hasAttribute("data-disabled")).toBe(false);
    });

    it("an empty reason is no reason: the option is on", () => {
      render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options: [{ value: "a", label: "Option A", disabled: "" }], value: "a" },
      });
      expect(radio("Option A").hasAttribute("aria-disabled")).toBe(false);
      expect(radio("Option A").hasAttribute("aria-describedby")).toBe(false);
    });
  });

  it("a stretched segment lets the language divide a long word, and no other", () => {
    const labels = ["Vierteljährliche Überweisung", "Monatlich", "Beitrags-Freiheit"];
    render(SegmentedControl, {
      props: {
        "aria-label": "Turnus",
        options: labels.map((label) => ({ value: label, label })),
        value: "Monatlich",
        stretch: true,
      },
    });
    const [long, short, hyphen] = labels.map((name) => screen.getByRole("radio", { name }).className);
    for (const cls of [long, short, hyphen]) expect(cls).toContain("[overflow-wrap:anywhere]");
    expect(long).toContain("hyphens-auto");
    // Safari has no limit for the length of a word, only for its two halves.
    expect(long).toContain("[-webkit-hyphenate-limit-before:5]");
    for (const cls of [short, hyphen]) {
      expect(cls).toContain("hyphens-manual");
      expect(cls).not.toContain("hyphens-auto");
    }
  });

  it("only a stretched segment with a printed label asks for the room of its word", () => {
    const room = (props: Record<string, unknown>) => {
      const { unmount } = render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options, value: "a", ...props },
      });
      const value = screen.getByRole("radio", { name: "Option A" }).style.getPropertyValue("--_segment-room");
      unmount();
      return value;
    };
    expect(room({ stretch: true })).toMatch(/^calc\(/);
    expect(room({})).toBe("");
    expect(room({ stretch: true, iconOnly: true })).toBe("");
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
      expect(on, variant).toContain("text-(--segment-on-ink,var(--au-selected-text))");
      expect(on, variant).toContain("bg-(--segment-chip,var(--segment-chip-ground,var(--card)))");
      cleanup();
    }
  });

  it("maps the deprecated variants onto size, stretch and iconOnly", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", variant: "field" } });
    const track = screen.getByRole("radiogroup");
    // `field` was a choice in its own row: `md`, stretched.
    expect(track.dataset.size).toBe("md");
    expect(track.className.split(/\s+/)).not.toContain("min-h-11");
    expect(screen.getByRole("radio", { name: "Option A" }).className.split(/\s+/)).toEqual(
      expect.arrayContaining(["min-h-(--segment-h,var(--au-control-h-row))", "flex-1", "[--_segment-pad:var(--segment-px,0.5rem)]"]),
    );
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
    expect(screen.getByRole("radiogroup").dataset.size).toBe("row");
  });

  it("an explicit size wins over the deprecated variant", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", variant: "icons", size: "md" } });
    expect(screen.getByRole("radiogroup").dataset.size).toBe("md");
    expect(screen.getByRole("radio", { name: "Option A" }).className.split(/\s+/)).toContain("w-[max(--spacing(10),var(--segment-h,var(--au-control-h-row)))]");
  });

  it.each([
    ["md", "rounded-(--segment-track-radius,var(--au-radius-surface))", "rounded-(--segment-radius,var(--au-radius-control))"],
    ["row", "rounded-control", "rounded-inner"],
    ["sm", "rounded-control", "rounded-inner"],
    ["field", "rounded-control", "rounded-inner"],
  ] as const)("%s: the track is %s, segment and indicator %s", (size, outer, inner) => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a", size } });
    const unscoped = (el: Element) =>
      el.className.split(/\s+/).filter((c) => c.startsWith("rounded-"));
    expect(unscoped(screen.getByRole("radiogroup"))).toEqual([outer]);
    expect(unscoped(screen.getByRole("radio", { name: "Option A" }))).toEqual([inner]);
    expect(unscoped(document.querySelector('[data-slot="segment-indicator"]')!)).toEqual([inner]);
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
    for (const size of ["sm", "md", "row", "field"] as const) {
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

describe("SegmentedControl — the chosen segment", () => {
  const draw = () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a" } });
    return {
      track: screen.getByRole("radiogroup").className.split(/\s+/),
      on: screen.getByRole("radio", { name: "Option A" }).className.split(/\s+/),
      off: screen.getByRole("radio", { name: "Option B" }).className.split(/\s+/),
    };
  };

  it("reads the ink role with the brand's text colour as its fallback, and sets none", () => {
    const { track, on } = draw();
    expect(on).toContain("text-(--segment-on-ink,var(--au-selected-text))");
    expect(track.join(" ")).not.toContain("--segment-on-ink");
  });

  it("reads the weight role with 600 as its fallback", () => {
    const { on, off } = draw();
    expect(on).toContain("font-(weight:--segment-on-weight,600)");
    expect(on).not.toContain("font-medium");
    expect(off).toContain("font-medium");
  });

  it("reads the edge role with the hairline as its fallback, never a bare or 0px ring", () => {
    draw();
    for (const el of [
      screen.getByRole("radio", { name: "Option A" }),
      document.querySelector('[data-slot="segment-indicator"]'),
    ]) {
      const cls = (el?.className ?? "").split(/\s+/);
      expect(cls).toContain("inset-ring");
      expect(cls).toContain("inset-ring-(--_segment-edge,var(--segment-chip-edge,var(--hairline)))");
      // A 0px ring still names `currentColor` (the label's ink) in the
      // box-shadow; Atlas's ink-focus guard flags it.
      expect(cls.filter((c) => /(^|:)inset-ring-0$/.test(c))).toEqual([]);
    }
  });

  it("`plain` leaves the lift's own hairline: the control's word, then the app's", () => {
    const plain = (chip?: "edged" | "plain", segmentChip?: "edged" | "plain") => {
      render(SegmentedControl, {
        props: { "aria-label": "Auswahl", options, value: "a", chip },
        context: new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ segmentChip })]]),
      });
      const off = screen
        .getByRole("radiogroup")
        .className.split(/\s+/)
        .includes("[--_segment-edge:transparent]");
      cleanup();
      return off;
    };
    expect(plain()).toBe(false);
    expect(plain("plain")).toBe(true);
    expect(plain(undefined, "plain")).toBe(true);
    expect(plain("edged", "plain")).toBe(false);
  });

  it("without a provider the edge follows the host's fallback", () => {
    try {
      setAuroraFallback({ segmentChip: "plain" });
      draw();
      expect(screen.getByRole("radiogroup").className).toContain("[--_segment-edge:transparent]");
    } finally {
      setAuroraFallback();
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
        expect.arrayContaining(["after:font-(weight:--segment-on-weight,600)", "after:invisible", "after:h-0"]),
      );
    }
  });
});

describe("the look of off", () => {
  const lock = (name: string) => screen.getByRole("radio", { name }).querySelector('[data-slot="segment-lock"]');
  const icon = createRawSnippet<[string]>(() => ({ render: () => `<i data-own-icon></i>` }));

  it("a segment that is off draws the lock, with a reason or without, and the others none", () => {
    render(SegmentedControl, {
      props: {
        "aria-label": "Auswahl",
        options: [
          { value: "a", label: "Option A" },
          { value: "b", label: "Option B", disabled: true },
          { value: "c", label: "Option C", disabled: "Closed since March" },
        ],
        value: "a",
      },
    });
    expect(lock("Option A")).toBeNull();
    expect(lock("Option B")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("radio", { name: "Option B" }).querySelectorAll("svg")).toHaveLength(1);
    expect(lock("Option C")).not.toBeNull();
  });

  it("an icon of the option's own stands in for the lock, and a glyph alone gets none", () => {
    const off = [
      { value: "a", label: "Option A", icon },
      { value: "b", label: "Option B", icon, disabled: true },
    ];
    const { unmount } = render(SegmentedControl, { props: { "aria-label": "Auswahl", options: off, value: "a" } });
    expect(lock("Option B")).toBeNull();
    unmount();
    render(SegmentedControl, {
      props: { "aria-label": "Auswahl", options: off.map(({ icon: _, ...o }) => o), value: "a", iconOnly: true },
    });
    expect(lock("Option B")).toBeNull();
  });

  it("`disabled` takes every segment out of reach, keeps the value and leaves the locks as they are", async () => {
    const onValueChange = vi.fn();
    render(SegmentedControl, {
      props: {
        "aria-label": "Auswahl",
        options: [
          { value: "a", label: "Option A" },
          { value: "b", label: "Option B", disabled: "Closed since March" },
        ],
        value: "a",
        disabled: true,
        onValueChange,
      },
    });
    const group = screen.getByRole("radiogroup");
    expect(group.getAttribute("aria-disabled")).toBe("true");
    expect(group.hasAttribute("data-disabled")).toBe(true);
    for (const name of ["Option A", "Option B"])
      expect(screen.getByRole("radio", { name }).hasAttribute("disabled")).toBe(true);
    expect(lock("Option A")).toBeNull();
    expect(lock("Option B")).not.toBeNull();
    expect(screen.getByRole("radio", { name: "Option A" }).getAttribute("aria-checked")).toBe("true");
    await fireEvent.click(screen.getByRole("radio", { name: "Option B" }));
    await fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("a stretched segment knows the longest word its lock has to leave room for, and has a second lock for its corner", () => {
    render(SegmentedControl, {
      props: {
        "aria-label": "Auswahl",
        stretch: true,
        options: [{ value: "a", label: "Option A" }, { value: "b", label: "Privat verauslagt", disabled: true }],
        value: "a",
      },
    });
    const off = screen.getByRole("radio", { name: "Privat verauslagt" });
    expect(off.style.getPropertyValue("--_segment-word").trim()).toBe(`${wordRoom("verauslagt").toFixed(2)}em`);
    expect(off.querySelector('[data-slot="segment-lock-corner"]')?.getAttribute("aria-hidden")).toBe("true");
    const free = screen.getByRole("radio", { name: "Option A" });
    expect(free.style.getPropertyValue("--_segment-word")).toBe("");
    expect(free.querySelector("svg")).toBeNull();
  });

  it("after a while off, the way in is the chosen segment and not the one that had the focus", async () => {
    const props = {
      "aria-label": "Auswahl",
      options: [{ value: "a", label: "Option A" }, { value: "b", label: "Option B" }],
      value: "b",
    };
    const { rerender } = render(SegmentedControl, { props });
    await fireEvent.focus(screen.getByRole("radio", { name: "Option B" }));
    // Chromium takes the focus from a button that goes off and fires no `blur`.
    await rerender({ ...props, disabled: true });
    await rerender({ ...props, value: "a", disabled: false });
    expect(screen.getByRole("radio", { name: "Option A" }).tabIndex).toBe(0);
    expect(screen.getByRole("radio", { name: "Option B" }).tabIndex).toBe(-1);
  });

  it("where every option is off the track says it, and no segment has a lock", () => {
    const { container } = render(SegmentedControl, {
      props: {
        "aria-label": "Auswahl",
        stretch: true,
        options: [
          { value: "a", label: "Option A", disabled: true },
          { value: "b", label: "Option B", disabled: "Closed since March" },
        ],
        value: "a",
      },
    });
    expect(screen.getByRole("radiogroup").hasAttribute("data-disabled")).toBe(true);
    expect(container.querySelector("svg")).toBeNull();
  });

  it("a wrapper that hands `data-disabled` through neither sets the look nor takes it away", async () => {
    const props = { "aria-label": "Auswahl", options, value: "a" };
    const { rerender } = render(SegmentedControl, { props: { ...props, "data-disabled": false } as never });
    expect(screen.getByRole("radiogroup").hasAttribute("data-disabled")).toBe(false);
    await rerender({ ...props, disabled: true, "data-disabled": undefined } as never);
    expect(screen.getByRole("radiogroup").getAttribute("data-disabled")).toBe("");
  });

  it("a control without options yet does not say that it is off", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options: [], value: "" } });
    expect(screen.getByRole("radiogroup").hasAttribute("aria-disabled")).toBe(false);
  });

  it("a control with one segment left to choose does not say that it is off", () => {
    render(SegmentedControl, { props: { "aria-label": "Auswahl", options, value: "a" } });
    expect(screen.getByRole("radiogroup").hasAttribute("aria-disabled")).toBe(false);
  });
});
