/**
 * The chip row's mask is per INSTANCE, not per breakpoint.
 *
 * `scroll-hint-x` fades the right edge below 40rem unconditionally, so every
 * chip row in the app wore a "there is more" hint — including the ones that
 * fit. `app.css` states the rule at the utility itself: a permanent fade on a
 * complete row is a lie. The fade is now opt-in, via `FilterChips allowFive`,
 * and which rows opt in is a rendered measurement rather than a class name —
 * `tests/e2e/listenkopf-a0-pills.spec.ts` holds that half.
 *
 * What this file pins is the shape of the two variants themselves: the hint
 * variant is the quiet one plus the mask plus the clearance the mask needs.
 */
import { describe, it, expect } from "vitest";
import { CHIP_ROW, CHIP_ROW_BLEED, CHIP_ROW_HINT } from "./chip-row-class.js";

describe("chip row variants", () => {
  it("the default scrolls WITHOUT a mask", () => {
    expect(CHIP_ROW).toContain("scroll-x-quiet");
    expect(CHIP_ROW).not.toContain("scroll-hint-x");
  });

  it("the hint variant carries the mask, and differs only by it and its clearance", () => {
    expect(CHIP_ROW_HINT).toContain("scroll-hint-x");
    expect(CHIP_ROW_HINT).not.toContain("scroll-x-quiet");
    // Same row, different affordance: if the two diverge beyond the utility
    // name and the padding that utility requires, a row would change LAYOUT by
    // asking for a fade.
    //
    // The clearance is not free-standing decoration — it exists because the
    // mask does. `scroll-hint-x` dissolves the last 8 % of the row, so without
    // 24px of padding the chip that `scrollIntoView` parks at the end is the
    // selected one, dimmed to a measured 3.33:1. Both halves are
    // `max-sm:` because the gradient is: the utility lifts it at 40rem.
    expect(CHIP_ROW_HINT).toContain("max-sm:pr-6");
    expect(CHIP_ROW_HINT).toContain("max-sm:scroll-pr-6");
    expect(CHIP_ROW).not.toContain("pr-6");
    expect(
      CHIP_ROW_HINT.replace("scroll-hint-x", "scroll-x-quiet")
        .replace("max-sm:pr-6", "")
        .replace("max-sm:scroll-pr-6", "")
        .replace(/\s+/g, " ")
        .trim(),
    ).toBe(CHIP_ROW);
  });

  it("both keep the chips at their label width and wrap from sm", () => {
    for (const [name, cls] of [
      ["CHIP_ROW", CHIP_ROW],
      ["CHIP_ROW_HINT", CHIP_ROW_HINT],
    ] as const) {
      expect(cls, name).toContain("flex-nowrap");
      expect(cls, name).toContain("[&>*]:shrink-0");
      expect(cls, name).toContain("sm:flex-wrap");
    }
  });

  it("wrapped lines take their distance from the hit areas, and an app may add to it", () => {
    // 44 over 34 and 40 over 30: 10px between capsules without any gap.
    for (const cls of [CHIP_ROW, CHIP_ROW_HINT]) {
      expect(cls).toContain("gap-x-2 gap-y-(--au-filter-chips-row-gap,0px)");
    }
  });

  it("both give the clip box room for the active pill's glow, and pay it back", () => {
    // Below `sm` the row is `overflow-x: auto`, which clips vertically too, and
    // the 44px hull leaves the 34px capsule 5px of slack against a ~13px glow
    // (`--glow-brand`, 3px offset + 10px blur). Measured before the padding, Δ
    // against the wash 1…8px under the capsule: 40.75 · 36 · 31 · 25.75 · 11 ·
    // 2 · 2.25 · 2 — a hard stop at the hull edge rather than a fade.
    //
    // The negative margin is the half that keeps it invisible in layout: the
    // padding must not push the neighbours 12px apart, so if one of the pair is
    // ever dropped, this fails rather than silently reflowing every list head.
    for (const [name, cls] of [
      ["CHIP_ROW", CHIP_ROW],
      ["CHIP_ROW_HINT", CHIP_ROW_HINT],
    ] as const) {
      expect(cls, name).toContain("max-sm:py-3");
      expect(cls, name).toContain("max-sm:-my-3");
    }
  });

  it("the bleed is additive — it never brings a scroll mode of its own", () => {
    // It is composed WITH one of the two above, so a second `overflow-x`
    // here would be a silent third variant. (`scroll-pl-4` is padding for the
    // snap position, not a scroll mode.)
    expect(CHIP_ROW_BLEED).not.toContain("scroll-x-quiet");
    expect(CHIP_ROW_BLEED).not.toContain("scroll-hint-x");
    expect(CHIP_ROW_BLEED).toContain("max-sm:-mr-4");
    expect(CHIP_ROW_BLEED).toContain("max-sm:pr-4");
    expect(CHIP_ROW_BLEED).toContain("max-sm:snap-x");
    expect(CHIP_ROW_BLEED).toContain("max-sm:overscroll-x-contain");
    // TRAILING edge only: a leading bleed would pull the first chip under
    // whatever precedes the row — on Mitgliedern that is the view toggle.
    expect(CHIP_ROW_BLEED).not.toContain("-ml-");
    expect(CHIP_ROW_BLEED).not.toContain("-mx-");
  });

  it("scopes EVERY utility it carries — row 1 is shared with the desktop", () => {
    // The bleed lives on a row that row 1 renders at every width, so an
    // unprefixed utility here runs the desktop chips under the shell's edge.
    // Reading the string apart is the only way to say „every one", and it is
    // what makes adding a bare utility to the constant red rather than
    // invisible.
    const bare = CHIP_ROW_BLEED.split(/\s+/).filter(
      (c) => c.length > 0 && !c.startsWith("max-sm:"),
    );
    expect(bare, `unscoped utilities in CHIP_ROW_BLEED: ${bare.join(" ")}`)
      .toEqual([]);
  });
});
