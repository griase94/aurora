/**
 * The class half of the chip row. What it does at a width (one line that
 * scrolls, or lines that wrap) is measured in a browser:
 * `apps/docs/tests/kit/chip-row-width.spec.ts`.
 */
import { describe, it, expect } from "vitest";
import {
  CHIP_END,
  CHIP_LINE,
  CHIP_ROW,
  CHIP_SCROLLER,
} from "./chip-row-class.js";

const tokens = (cls: string) => cls.split(/\s+/);

describe("chip row", () => {
  it("wraps, keeps its chips at their label width and leaves the line gap to the hit areas", () => {
    for (const cls of [CHIP_ROW, CHIP_LINE]) {
      expect(tokens(cls)).toEqual(
        expect.arrayContaining(["flex-wrap", "[&>*]:shrink-0", "gap-x-2"]),
      );
      // 44 over 34 and 40 over 30: 10px between capsules without any gap.
      expect(cls).toContain("gap-y-(--au-filter-chips-row-gap,0px)");
    }
  });

  it("asks neither the window nor a container for its width; only the page's gutter is the window's", () => {
    const own = [CHIP_ROW, CHIP_LINE, CHIP_SCROLLER, CHIP_END.column].join(" ");
    expect(own).not.toMatch(/(max-)?(sm|md|lg):|@container|@max|@\[/);
    expect(tokens(CHIP_END.gutter)).toEqual(
      expect.arrayContaining(["max-sm:-me-4", "max-sm:pe-5", "pe-1"]),
    );
    expect(tokens(CHIP_END.gutter)).not.toContain("-me-4");
  });

  it("the clearance behind the last chip adds nothing to the row's own width", () => {
    const when = "group-data-[overflow]/chips:";
    expect(tokens(CHIP_LINE)).toEqual(
      expect.arrayContaining([`${when}pe-10`, `${when}-me-10`]),
    );
  });

  it("the scroller has room for the active chip's glow, pays it back and never covers a neighbour with it", () => {
    // `overflow-x: auto` clips vertically too, and the hull leaves the capsule
    // 5px of slack against a ~13px glow (`--glow-brand`, 3px offset, 10px blur).
    expect(tokens(CHIP_SCROLLER)).toEqual(
      expect.arrayContaining(["py-3", "-my-3", "pointer-events-none"]),
    );
    expect(tokens(CHIP_LINE)).toContain("pointer-events-auto");
  });

  it("fades nothing by itself: the measured fade is the component's", () => {
    expect(tokens(CHIP_SCROLLER)).toContain("scroll-x-quiet");
    expect(CHIP_SCROLLER).not.toContain("scroll-hint-x");
  });
});
