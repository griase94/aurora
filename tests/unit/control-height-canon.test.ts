/**
 * The control-height canon (ratified 2026-08-04).
 *
 * Two families, one rule each:
 *
 *   FORM FIELDS   flat `h-11` — 44px on every viewport, no md step-down.
 *                 Eight to eleven stacked fields in a dialog gain nothing
 *                 visible from 40px, lose touch comfort, and reflow on resize.
 *                 Option rows and the form CTA (`Button size="cta"`) belong
 *                 here too: they stand under or beside the fields.
 *
 *   ROW CONTROLS  `h-11 md:h-10` — a toolbar or bulk bar is a single dense line
 *                 beside a list, where the 4px matters.
 *
 * And the trap that made this a guard rather than a comment: a `min-h-11`
 * WITHOUT an `md:min-h-10` beside it silently outranks `md:h-10`, because
 * min-height beats height and the mobile min-height has no md counterpart. That
 * shipped in the Kit's `cta` button and rendered every CTA in the app
 * 44px at desktop, 4px taller than the controls beside it — invisible to tests
 * that only assert the height class. So this file asserts the EFFECTIVE height:
 * whatever raises a min-height at mobile size must release it at md. (The
 * 40px-from-md CTA geometry that bug was about is `size="row"` today; `cta`
 * itself is flat 44 on purpose.)
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { FIELD_CLASS } from "@aurora/svelte/field-class";
import { TOOLBAR_CONTROL, TOOLBAR_BUTTON } from "@aurora/svelte/list-toolbar";
import { buttonVariants } from "@aurora/svelte/button";
import { PILL_HULL } from "../../packages/svelte/src/lib/components/ui/pill-class.js";
import { OPTION_CLASS } from "../../packages/svelte/src/lib/components/ui/option-grid/option-class.js";
import { SEGMENT_TRACK_SIZE } from "../../packages/svelte/src/lib/components/ui/segmented-control/segment-class.js";

/** Anything that sets a min-height at mobile size must release it at md. */
function assertMinHeightReleased(cls: string, name: string) {
  if (/\bmin-h-11\b/.test(cls) && /\bmd:h-10\b/.test(cls)) {
    expect(
      cls,
      `${name}: has md:h-10 but keeps min-h-11 at md — the min-height wins and it renders 44px`,
    ).toMatch(/\bmd:min-h-10\b/);
  }
}

describe("form fields, option rows and the form CTA — flat h-11 on every viewport", () => {
  const FIELDS: Array<[string, string]> = [
    ["FIELD_CLASS", FIELD_CLASS],
    // `min-h-11` with no fixed `h-11`, on purpose: an option row grows when its
    // label wraps. `toContain("h-11")` below passes on the substring; do not
    // "fix" that by giving the row a fixed height.
    ["OptionGrid option", OPTION_CLASS],
    ["Button size=cta", buttonVariants({ size: "cta" })],
    // A form choice is a field: a min-height, so a track whose
    // segments wrap at 200 % text can grow.
    ["SegmentedControl size=field track", SEGMENT_TRACK_SIZE.field],
  ];

  it.each(FIELDS)("%s is 44px", (name, cls) => {
    expect(cls, name).toContain("h-11");
    expect(cls, name).toContain("min-h-11");
  });

  it.each(FIELDS)("%s does NOT step down at md", (name, cls) => {
    expect(
      cls,
      `${name}: fields stay 44px — md:h-10 belongs to row controls`,
    ).not.toMatch(/\bmd:h-10\b/);
  });

  it.each(FIELDS)("%s never uses the lg breakpoint", (name, cls) => {
    // sign-in shipped `h-11 lg:h-10`, a third breakpoint the canon does not have.
    expect(cls, `${name}: the breakpoint is always md`).not.toMatch(
      /\blg:h-\d/,
    );
  });

  it.each(FIELDS)("%s has no md height or min-height at all", (name, cls) => {
    expect(cls, `${name}: a flat control carries no md height`).not.toMatch(
      /\bmd:(min-)?h-/,
    );
  });
});

describe("row controls — h-11 md:h-10, with the min-height released", () => {
  const ROWS: Array<[string, string]> = [
    ["TOOLBAR_CONTROL", TOOLBAR_CONTROL],
    ["TOOLBAR_BUTTON", TOOLBAR_BUTTON],
    // The Button's default: a bare <Button> is a row control.
    ["Button size=md", buttonVariants({ size: "md" })],
    // The icon geometry of a list head, spelled `h-11 w-11 md:h-10
    // md:w-10` so it joins the canon and sets no min-height for the trap.
    ["Button size=icon", buttonVariants({ size: "icon" })],
  ];

  // A height or, for the Button's text sizes, a minimum height (a label
  // that wraps at 200 % text grows the button instead of being clipped).
  it.each(ROWS)("%s steps 44 → 40 at md", (name, cls) => {
    expect(cls, name).toMatch(/(^|\s)(min-)?h-11(\s|$)/);
    expect(cls, name).toMatch(/(^|\s)md:(min-)?h-10(\s|$)/);
  });

  it.each(ROWS)(
    "%s releases its min-height at md (the bug class)",
    (name, cls) => {
      assertMinHeightReleased(cls, name);
    },
  );

  it.each(ROWS)("%s never uses the lg breakpoint", (name, cls) => {
    expect(cls, `${name}: the breakpoint is always md`).not.toMatch(
      /\blg:h-\d/,
    );
  });
});

describe("md is cta plus the md step, its coarse-pointer floor and the 16px padding step, nothing else", () => {
  const tokens = (cls: string) => new Set(cls.split(/\s+/).filter(Boolean));
  // `pointer-coarse:min-h-11`: a touch tablet past md keeps 44.
  it("md's tokens are cta's with px-4 for px-5, plus md:min-h-10 and pointer-coarse:min-h-11", () => {
    const ctaTokens = tokens(buttonVariants({ size: "cta" }));
    const mdTokens = tokens(buttonVariants({ size: "md" }));
    ctaTokens.delete("px-5");
    expect([...mdTokens].sort()).toEqual(
      [
        ...new Set([
          ...ctaTokens,
          "px-4",
          "md:min-h-10",
          "pointer-coarse:min-h-11",
        ]),
      ].sort(),
    );
  });
  it("the deprecated `row` renders exactly `md`, and a Button without a size is `md`", () => {
    expect(buttonVariants({ size: "row" })).toBe(
      buttonVariants({ size: "md" }),
    );
    expect(buttonVariants({})).toBe(buttonVariants({ size: "md" }));
  });
});

describe("hulls — min-h-11, 40 from md under a fine pointer, no fixed height", () => {
  /**
   * The third family, and the reason it cannot live in ROWS above: a hull is
   * the transparent 44/40 HIT AREA around a smaller visible thing. It sets a
   * MINIMUM height and no height at all, so `toContain("h-11")` — which ROWS
   * asserts — is false for it by design. Asserting the wrong family's rule
   * would either fail honestly or, worse, tempt someone to add `h-11` to a
   * hull and pin the capsule's own height to the hull's.
   *
   * What it owes instead is the pair: whatever raises the minimum at mobile
   * size must release it at md, or the hull renders 44px at desktop inside a
   * 40px row — the same shape, one component over.
   */
  const HULLS: Array<[string, string]> = [["PILL_HULL", PILL_HULL]];

  it.each(HULLS)("%s is a 44 → 40 minimum, not a height", (name, cls) => {
    expect(cls, name).toContain("min-h-11");
    // The step to 40 needs md AND a fine pointer: a tablet's finger keeps
    // its 44px target. A plain
    // `md:min-h-10` would drop a touch iPad to 40.
    expect(cls, name).toMatch(/(^|\s)md:pointer-fine:min-h-10(\s|$)/);
    expect(
      cls,
      `${name}: a hull sets no height of its own — the capsule inside it does`,
    ).not.toMatch(/(?<!min-)\bh-\d/);
  });

  it.each(HULLS)("%s never uses the lg breakpoint", (name, cls) => {
    expect(cls, `${name}: the breakpoint is always md`).not.toMatch(
      /\blg:(min-)?h-\d/,
    );
  });
});

describe("the guard itself", () => {
  it("catches a min-h-11 that forgot its md release", () => {
    expect(() =>
      assertMinHeightReleased("h-11 min-h-11 md:h-10", "synthetic"),
    ).toThrow();
    expect(() =>
      assertMinHeightReleased("h-11 min-h-11 md:h-10 md:min-h-10", "synthetic"),
    ).not.toThrow();
  });
});

describe("ProblemFlag — a chip at StatusPill md; only the link's target grows", () => {
  const source = readFileSync(
    "packages/svelte/src/lib/components/ui/ProblemFlag.svelte",
    "utf8",
  );
  const pills = source.match(/<StatusPill\b[^>]*>/g) ?? [];

  it("draws a StatusPill md (28 tall, text-body) like the chips beside it, with no min-height", () => {
    // Min-h-11 md:min-h-10 drew a third chip height (40-44)
    // next to the 22/28 StatusPills, and later a hand-rolled 12px chip. The
    // drawing IS the chip; the target is the hit-area's job.
    expect(pills.length).toBe(2);
    for (const pill of pills) expect(pill).toContain('size="md"');
    expect(source).not.toMatch(/\bmin-h-(?:9|10|11)\b/);
  });

  it("the link grows its target to 44 on a coarse pointer (hit-area), the static pill does not", () => {
    expect(source).toMatch(/<a[\s\S]*?hit-area[\s\S]*?<\/a>/);
    const statics = pills.filter((p) => p.includes("data-testid={testId}"));
    expect(statics.length).toBe(1);
    expect(statics[0]).not.toContain("hit-area");
  });

  it("keeps a focus indicator in forced-colors (the focus-ring outline, never outline-none)", () => {
    // The outline is the indicator, and forced colours keep it.
    expect(source).toContain("focus-visible:focus-ring");
    expect(source).not.toContain("outline-none");
    expect(source).not.toMatch(/focus-visible:ring-2/);
  });
});
