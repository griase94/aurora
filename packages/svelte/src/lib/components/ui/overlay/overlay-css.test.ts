/**
 * Text checks on the overlay foundation's stylesheet.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "overlay.css"), "utf8");

describe("overlay.css", () => {
  it("reads RTL from a dir attribute, never from the direction pseudo-class (the build lowers it to a language match)", () => {
    expect(css).not.toMatch(/:dir\(/);
  });

  it("sets the refusal direction on the dir elements themselves, so the nearest one wins", () => {
    const rule = (selector: string) =>
      new RegExp(`(^|\\n)\\s*${selector.replace(/[[\]"]/g, "\\$&")}\\s*\\{\\s*--_ov-refuse-dir:\\s*(-?1);`).exec(css)?.[2];
    expect(rule(":root")).toBe("1");
    expect(rule('[dir="ltr"]')).toBe("1");
    expect(rule('[dir="rtl"]')).toBe("-1");
    // The surface inherits it and never sets it itself (that would beat an LTR island).
    expect(css).not.toMatch(/\[data-overlay-surface\][^{]*\{[^}]*--_ov-refuse-dir:/);
    expect(css).not.toMatch(/\[dir="rtl"\]\s+\[data-overlay-surface\]/);
  });

  it("steps a parent back over --dur-base, but not while the parent closes itself", () => {
    const rule = /\[data-overlay-surface\]\[data-nested-open\]:not\(:where\(\[data-closed\], \[data-state="closed"\]\)\) \{([^}]*)\}/.exec(css)?.[1];
    expect(rule).toMatch(/scale: var\(--au-overlay-behind-scale\);/);
    expect(rule).toMatch(/transition-duration: var\(--dur-base\);/);
  });
});

describe("the edge of an anchored surface", () => {
  // The shadow's hairline lies inside a border, and the ground outside it is a second rim.
  const UI = join(__dirname, "..");
  it.each(["popover/popover-surface.svelte", "dropdown-menu/dropdown-menu-content.svelte"])(
    "%s keeps an outline for forced colours, and no border",
    (file) => {
      const source = readFileSync(join(UI, file), "utf8");
      expect(source).toContain("outline! outline-transparent! outline-offset-0!");
      const classes = /"(origin-[^"]*shadow-elev-3[^"]*)"/.exec(source)?.[1]?.split(" ") ?? [];
      expect(classes).toContain("shadow-elev-3");
      expect(classes.filter((c) => /^border/.test(c))).toEqual([]);
    }
  );

  it("a Popover that scrolls by keyboard keeps the outline and shows its focus", () => {
    expect(readFileSync(join(UI, "popover/popover-surface.svelte"), "utf8")).toContain(
      '"outline outline-transparent outline-offset-0 focus-visible:focus-ring-inset"'
    );
  });

  it("the tooltip's bubble does the same", () => {
    const bubble = /\[data-slot="tooltip-content"\] \{([^}]*)\}/.exec(readFileSync(join(UI, "tooltip/tooltip.css"), "utf8"))?.[1];
    expect(bubble).toContain("outline: 1px solid transparent !important;");
    expect(bubble).not.toMatch(/\n\s*border:/);
  });
});
