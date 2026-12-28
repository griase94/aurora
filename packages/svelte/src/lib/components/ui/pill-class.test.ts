/**
 * The pill's class contract.
 *
 * What a class-string test CAN prove: that the one shared source names the
 * tokens the design decision rests on, and that a swap is visible in a diff
 * rather than only in a screenshot. What it CANNOT prove is any contrast
 * number — those are token maths (`aurora-theme-contrast.test.ts`) and
 * rendered pixels (`charakter-buttons-pills.spec.ts`, `listenkopf-a0-pills`).
 * Both halves are needed: a class name nobody has seen rendered is a claim,
 * not a change, and a pixel with no class pin behind it moves
 * silently on the next taste pass.
 */
import { describe, it, expect } from "vitest";
import {
  PILL_CAP,
  PILL_COUNT,
  PILL_DISABLED,
  PILL_HULL,
  PILL_OFF,
  PILL_OFF_ZERO,
  PILL_ON,
  PILL_ON_QUIET,
  pillCountClass,
} from "./pill-class.js";

describe("pill geometry", () => {
  it("the hull is the 44/40 hit area — and only the hull", () => {
    // `min-h-11` + `pointer-fine:min-h-10`, never `h-11`: the hull has no
    // height of its own, it is as tall as the capsule plus the touch slack.
    // That is why `control-height-canon` gives it a describe of its own
    // instead of putting it in ROWS, which asserts `h-11`.
    expect(PILL_HULL).toContain("min-h-11");
    // 40 only under a fine pointer: a tablet's finger keeps 44.
    expect(PILL_HULL).toMatch(/(^|\s)pointer-fine:min-h-10(\s|$)/);
    expect(PILL_HULL).not.toMatch(/(^|\s)md:min-h-10(\s|$)/);
    // `\b` would match inside `min-h-11` — the hyphen is a word boundary.
    expect(PILL_HULL).not.toMatch(/(^|\s)h-11(\s|$)/);
  });

  it("the capsule is 34 → 30 and never wraps", () => {
    expect(PILL_CAP).toContain("h-[34px]");
    // By the pointer: at 744 and 1024 a finger gets the taller capsule.
    expect(PILL_CAP).toContain("pointer-fine:h-[30px]");
    expect(PILL_CAP).not.toMatch(/(^|\s)(sm|md|lg):h-/);
    expect(PILL_CAP).toContain("whitespace-nowrap");
    // Start padding is the primitive's, end padding is the caller's — it
    // depends on whether a counter follows.
    expect(PILL_CAP).toContain("ps-[13px]");
    expect(PILL_CAP).not.toMatch(/\bp[er]-/);
  });

  it("the focus ring sits on the capsule, via the hull's group, as the one focus-ring", () => {
    expect(PILL_HULL).toContain("group/chip");
    // The 2px outline with a 2px gap, the same ring as every field;
    // round 1 still drew a tight box-shadow ring with no gap here.
    expect(PILL_CAP).toContain("group-focus-visible/chip:focus-ring");
    expect(PILL_ON).not.toContain("group-focus-visible/chip:shadow-[");
    expect(PILL_OFF).not.toContain("group-focus-visible/chip:shadow-[");
  });

  it("forced colours keep the boundary and the state", () => {
    expect(PILL_CAP).toContain("forced-colors:border-[ButtonText]");
    expect(PILL_ON).toContain("forced-colors:forced-color-adjust-none");
    expect(PILL_ON).toContain("forced-colors:bg-[Highlight]");
    // The brand's fill is a layer inside the pill: gone with its glow.
    expect(PILL_ON).toContain("forced-colors:before:hidden");
    // A ground of its own under a pointer would win over the Highlight there.
    expect(PILL_ON).not.toMatch(/(hover|active):bg-/);
  });
});

describe("pill surfaces", () => {
  it("inactive is card-white behind the hairline, not a tinted fill", () => {
    expect(PILL_OFF).toContain("bg-card");
    expect(PILL_OFF).toContain("shadow-(--pill-edge-ring)");
    expect(PILL_OFF).toContain("text-ink-700");
    // The tint (--c-fill-1) and edge (--c-edge) are the look this
    // replaces; leaving either behind would mean two pill looks again.
    expect(PILL_OFF).not.toContain("--c-fill");
    expect(PILL_OFF).not.toContain("--c-edge");
    // A border would cost box width in one state and not the other, which is
    // exactly what made the row shift on selection.
    expect(PILL_OFF).not.toMatch(/\bborder\b/);
  });

  it("chosen: the fill and its glow are one layer, taken away by one share", () => {
    expect(PILL_ON).toContain("before:bg-(image:--pill-fill-on)");
    expect(PILL_ON).toContain("before:shadow-(--glow-brand)");
    expect(PILL_ON).toContain("before:opacity-(--au-chosen-fill)");
    // Not on the pill itself: there the `tint` preset could not lift it off.
    expect(PILL_ON).not.toMatch(/(^|\s)bg-\(image:/);
    expect(PILL_ON).not.toMatch(/(^|\s)shadow-\(--glow-brand\)/);
    // Not the primary button's gesture, nor a ramp white fails on.
    expect(PILL_ON).not.toContain("--c-duo");
    expect(PILL_ON).not.toContain("--gradient-cta");
  });

  it("chosen: ground, ink and ring are the roles the look axis moves", () => {
    for (const role of ["bg", "text", "shadow"])
      expect(PILL_ON).toMatch(
        new RegExp(`(^|\\s)${role}-\\(--au-pill-on-(ground|ink|ring)\\)`),
      );
  });

  it("a chosen pill answers a pointer and a press in both looks", () => {
    expect(PILL_ON).toContain("hover:shadow-(--au-pill-on-ring-hover)");
    expect(PILL_ON).toContain("active:shadow-(--au-pill-on-ring-press)");
    expect(PILL_ON).toContain("active:before:shadow-(--c-press)");
  });

  it("the layer stays inside its pill, and every pill stacks alike", () => {
    expect(PILL_CAP).toMatch(/(^|\s)relative isolate(\s|$)/);
    expect(PILL_ON).toContain("before:-z-10");
    expect(PILL_ON).toContain("before:pointer-events-none");
  });

  it("a chosen All that narrows nothing wears the ring of the look, not one of its own", () => {
    expect(PILL_ON_QUIET).toContain("var(--au-chosen-ring)");
    expect(PILL_ON_QUIET).not.toContain("1.5px");
  });

  it("not-selectable quiets its ink, never its opacity, and stops taking clicks", () => {
    expect(PILL_DISABLED).not.toMatch(/\bopacity-/);
    expect(PILL_DISABLED).toContain("text-ink-500");
    expect(PILL_DISABLED).toContain("pointer-events-none");
  });
});

describe("pillCountClass: at rest, chosen and quiet, with and without a zero", () => {
  it("inactive with a count: recessed grey, ink digit, no ring", () => {
    const c = pillCountClass(false, false);
    expect(c).toContain("bg-(--pill-count)");
    expect(c).toContain("text-ink-700");
    expect(c).not.toContain("shadow-");
  });

  it("inactive at zero: an outline, so an empty filter reads as empty", () => {
    const c = pillCountClass(false, true);
    expect(c).toContain("bg-transparent");
    expect(c).toContain("shadow-(--pill-edge-ring)");
    expect(c).toContain("text-ink-500");
  });

  it("active with a count: the polarity flips to a bright shield", () => {
    const c = pillCountClass(true, false);
    expect(c).toContain("bg-(--pill-count-on)");
    expect(c).toContain("text-(--pill-count-on-ink)");
    // NOT bg-card: in the night that is #201a30 and the brand digit on it
    // measures 3.33:1 (see the token comment).
    expect(c).not.toContain("bg-card");
  });

  it("active at zero: an outline in the label colour on the bare fill, from a token", () => {
    const c = pillCountClass(true, true);
    // No shield under the digit: the 15 % one measured 4.18:1.
    expect(c).toContain("bg-transparent");
    expect(c).not.toContain("bg-[color-mix");
    expect(c).toContain("var(--au-pill-on-ink)_72%");
    expect(c).not.toMatch(/\bwhite\b|rgb\(255/);
  });

  it("chosen but quiet: ink on the light well, never the fill's colours", () => {
    const some = pillCountClass(true, false, true);
    expect(some).toContain("bg-(--pill-count)");
    expect(some).toContain("text-ink-900");
    const none = pillCountClass(true, true, true);
    expect(none).toContain("text-ink-700");
    expect(none).toContain("shadow-(--pill-edge-ring)");
    for (const c of [some, none]) {
      expect(c).not.toContain("--pill-count-on");
      expect(c).not.toContain("primary-foreground");
      // The chip paints the Highlight pair itself, and its counter inverts it.
      expect(c).toContain("forced-colors:text-[Highlight");
    }
    // Quiet is a look of a chosen pill: at rest it changes nothing.
    expect(pillCountClass(false, true, true)).toBe(pillCountClass(false, true));
  });

  it("the geometry is shared by all of them", () => {
    expect(PILL_COUNT).toContain("h-[19px]");
    expect(PILL_COUNT).toContain("min-w-[22px]");
    expect(PILL_COUNT).toContain("tabular-nums");
    for (const active of [true, false]) {
      for (const zero of [true, false]) {
        expect(pillCountClass(active, zero)).not.toContain("h-[");
        expect(pillCountClass(active, zero, true)).not.toContain("h-[");
      }
    }
  });
});

describe("a zero-count chip at rest", () => {
  it("steps its label back to ink-500 and keeps the edge, the hover and the press", () => {
    expect(PILL_OFF_ZERO).toContain("text-ink-500");
    expect(PILL_OFF_ZERO).not.toContain("text-ink-700");
    for (const shared of [
      "bg-card",
      "shadow-(--pill-edge-ring)",
      "hover:text-ink-900",
      "active:bg-(--pill-fill-press)",
    ]) {
      expect(PILL_OFF_ZERO).toContain(shared);
      expect(PILL_OFF).toContain(shared);
    }
    // Muted, never disabled: it stays a live question.
    expect(PILL_OFF_ZERO).not.toContain("pointer-events-none");
  });
});
