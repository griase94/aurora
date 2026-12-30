/** Tabs: the looks, their default, the strip's hairline and the segmented layouts. Geometry is in apps/docs/tests/kit/tabs-look.spec.ts. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Tabs, { type TabsProps } from "./Tabs.svelte";
import { TABS_VARIANT } from "./variant.js";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
  type AuroraContextInput,
} from "../_shared/aurora-context.js";

afterEach(cleanup);

const tabs = [
  { id: "a", label: "Details" },
  { id: "b", label: "Files", count: 3 },
  { id: "c", label: "History" },
];

function draw(props: Partial<TabsProps> = {}, input?: AuroraContextInput) {
  const { container } = render(Tabs, {
    props: { tabs, value: "b", "aria-label": "Sections", ...props } as TabsProps,
    context: input && new Map([[AURORA_CONTEXT_KEY, createAuroraContext(input)]]),
  });
  const strip = container.querySelector<HTMLElement>('[role="tablist"]')!;
  return {
    strip,
    frame: strip.closest<HTMLElement>('[data-slot="tabs"]')!,
    look: strip.dataset["variant"],
    on: screen.getByRole("tab", { selected: true }),
    all: screen.getAllByRole("tab"),
    indicator: strip.querySelector<HTMLElement>('[data-slot$="indicator"]')!,
  };
}
const words = (el: Element) => el.className.split(/\s+/);

describe("the default look", () => {
  it("is the one constant where neither the prop nor the app names a look", () => {
    expect(draw().look).toBe(TABS_VARIANT);
  });

  it("is the app's tabsVariant, and a strip's own variant wins", () => {
    expect(draw({}, { tabsVariant: "soft" }).look).toBe("soft");
    cleanup();
    expect(draw({ variant: "underline" }, { tabsVariant: "soft" }).look).toBe("underline");
    cleanup();
    expect(draw({ variant: "pill" }, { tabsVariant: "soft" }).look).toBe("segmented");
  });
});

describe("soft", () => {
  it("marks the active tab with the selection tint and ink, and no brand rule", () => {
    const { strip, on, indicator } = draw({ variant: "soft" });
    expect(words(on)).toEqual(expect.arrayContaining(["text-(--au-selected-text)", "font-semibold"]));
    expect(words(indicator)).toContain("bg-(--au-selected-tint)");
    expect(strip.innerHTML).not.toMatch(/bg-primary|bg-selection|shadow-elev/);
  });

  it("reserves the 600 width on every tab, and says each name once", () => {
    const { all } = draw({ variant: "soft" });
    for (const [i, tab] of all.entries()) {
      const label = tab.querySelector('[data-slot="segment-label"]')!;
      expect(label.getAttribute("data-label")).toBe(tabs[i]!.label);
      expect(words(label)).toEqual(expect.arrayContaining(["after:font-semibold", "after:invisible"]));
    }
    expect(screen.getByRole("tab", { name: "Files 3" })).toBeTruthy();
  });

  it("in forced colours the active tab keeps a mark of its own, in the Highlight pair", () => {
    const { on, indicator } = draw({ variant: "soft" });
    const mark = on.querySelector('span[aria-hidden="true"]')!;
    expect(words(mark)).toContain("forced-colors:bg-[Highlight]");
    expect(words(on)).toContain("forced-colors:text-[HighlightText]");
    expect(words(indicator)).toContain("forced-colors:hidden!");
  });
});

describe("every look", () => {
  it.each(["underline", "soft", "segmented"] as const)("%s: height from the control role, travel from the ladder", (variant) => {
    const { on, frame, indicator, strip } = draw({ variant });
    // Segmented: the segment is the control and the well grows round it.
    const height =
      variant === "segmented" ? "min-h-(--segment-h,var(--au-control-h-row))" : "min-h-control-md";
    expect(words(on)).toContain(height);
    if (variant === "segmented") {
      expect(words(frame)).toEqual(
        expect.arrayContaining([
          "min-h-(--segment-track-h,var(--au-control-h-row))",
          "rounded-(--segment-track-radius,var(--au-radius-surface))",
          "in-data-[control-scope=row]:min-h-control-row",
        ]),
      );
      expect(words(on)).toEqual(
        expect.arrayContaining([
          "rounded-(--segment-radius,var(--au-radius-control))",
          "text-(length:--segment-text,0.875rem)",
        ]),
      );
    }
    // One duration: the merged class list drops the shorter step.
    expect(words(indicator).filter((c) => c.startsWith("duration-"))).toEqual(["duration-(--dur-base)"]);
    expect(words(indicator).filter((c) => c.startsWith("ease-"))).toEqual(["ease-(--ease-out-expo)"]);
    expect(words(indicator)).toContain("motion-reduce:transition-none");
    expect(strip.outerHTML).not.toMatch(/[\s"](?:sm|md|lg):/);
  });
});

describe("line", () => {
  it("is on for underline and off for soft, unless a strip says otherwise", () => {
    expect(words(draw({ variant: "underline" }).frame)).toContain("border-b");
    cleanup();
    expect(words(draw({ variant: "soft" }).frame)).not.toContain("border-b");
  });

  it.each(["underline", "soft"] as const)("%s draws the hairline with `line`, not without", (variant) => {
    expect(words(draw({ variant, line: true }).frame)).toContain("border-b");
    cleanup();
    expect(words(draw({ variant, line: false }).frame)).not.toContain("border-b");
    cleanup();
    // Switched off by class, as before the prop existed.
    expect(words(draw({ variant, line: true, class: "border-b-0" }).frame)).not.toContain("border-b");
  });
});

describe("the reach outside the column", () => {
  it.each(["underline", "soft"] as const)("%s: is the strip's, so a caller's margin and width hold on the frame", (variant) => {
    const { frame, strip } = draw({ variant, class: "-mx-4 px-4 w-full" });
    expect(words(frame)).toEqual(expect.arrayContaining(["-mx-4", "px-4", "w-full"]));
    expect(words(frame).filter((c) => c.startsWith("-ms-"))).toEqual([]);
    expect(words(strip.parentElement!).filter((c) => c.startsWith("-ms-"))).toHaveLength(1);
  });
});

describe("layout", () => {
  it("segmented shares the container's width by default, and hugs its labels on request", () => {
    const stretch = draw({ variant: "segmented" });
    // 8px beside a stretched label, so three short ones still fit a phone's card.
    expect(words(stretch.on)).toEqual(expect.arrayContaining(["flex-1", "px-2"]));
    expect(words(stretch.frame)).not.toContain("w-fit");
    cleanup();
    const hug = draw({ variant: "segmented", layout: "hug" });
    expect(words(hug.on)).not.toContain("flex-1");
    expect(words(hug.on)).toContain("px-(--segment-px,1rem)");
    expect(words(hug.frame)).toEqual(expect.arrayContaining(["w-fit", "max-w-full"]));
  });
});

describe("an open tab that is off", () => {
  it("segmented, it can be read: the ink a chosen segment that is off has", () => {
    const { on } = draw({
      tabs: undefined,
      items: [{ value: "a", label: "Details" }, { value: "b", label: "Files", disabled: "Closed since March" }],
      variant: "segmented",
    } as unknown as Partial<TabsProps>);
    expect(on.getAttribute("aria-disabled")).toBe("true");
    expect(words(on)).toContain("aria-disabled:text-(--segment-on-off-ink,var(--ink-500))");
    expect(words(on)).not.toContain("aria-disabled:text-ink-300");
  });
});
