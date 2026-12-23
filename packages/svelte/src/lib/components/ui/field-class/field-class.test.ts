// field-class.test.ts
//
// Verifies the shared FIELD_CLASS + CHECKBOX_CLASS constants carry the exact
// Aurora tokens the field baseline promises.
// The height CANON itself (flat h-11 for fields vs h-11 md:h-10 for row
// controls) is pinned app-wide in tests/unit/control-height-canon.test.ts.
import { describe, it, expect } from "vitest";
import {
  FIELD_CLASS,
  FIELD_HEIGHT,
  FIELD_SURFACE,
  FIELD_SHELL_CLASS,
  CHECKBOX_CLASS,
} from "./index.js";

describe("FIELD_CLASS", () => {
  it("reads the md control token for its height", () => {
    expect(FIELD_CLASS).toContain("h-control-md");
    expect(FIELD_CLASS).toContain("min-h-control-md");
  });

  it("fills its column unless --au-field-width narrows it", () => {
    expect(FIELD_CLASS).toContain("w-[min(100%,var(--au-field-width,100%))]");
    expect(FIELD_CLASS).not.toMatch(/(^| )w-full( |$)/);
  });

  it("wears the control radius role, not a literal", () => {
    expect(FIELD_CLASS).toContain("rounded-control");
    expect(FIELD_CLASS).not.toMatch(/rounded-\[/);
  });

  it("wears the field edge, never the card's hairline", () => {
    expect(FIELD_CLASS).toMatch(/(^| )border( |$)/);
    expect(FIELD_CLASS).toContain("border-field-edge");
    expect(FIELD_CLASS).toContain("border-field-edge-hover");
    // At rest: only disabled and read-only fields drop to the hairline.
    const rest = FIELD_CLASS.split(" ").filter((c) => !c.includes(":"));
    expect(rest).not.toContain("border-hairline");
  });

  it("invalid beats hover: the hover step skips invalid and disabled fields", () => {
    // A bare `hover:` border outranks the unvariant `border-severity-critical`
    // the portal IBAN fields mark invalid with, so their red edge went grey
    // exactly when the member pointed at the field to fix it.
    expect(FIELD_CLASS).toMatch(
      /(^| )enabled:hover:not-aria-invalid:\[&:not\(\[readonly\]\)\]:border-field-edge-hover( |$)/,
    );
    expect(FIELD_CLASS).not.toMatch(/(^| )hover:border-field-edge-hover( |$)/);
  });

  it("invalid is the red border only: no halo for focus to fight", () => {
    expect(FIELD_CLASS).toMatch(/(^| )aria-invalid:border-severity-critical-accent( |$)/);
    expect(FIELD_CLASS).not.toMatch(/aria-invalid:ring-/);
  });

  it("contains bg-card (a theme surface that inverts in dark, not bg-white)", () => {
    expect(FIELD_CLASS).toContain("bg-card");
    expect(FIELD_CLASS).not.toContain("bg-white");
  });

  it("sets the value at 16px (no iOS focus zoom) and text-lead with a fine pointer, keyed on the pointer only", () => {
    expect(FIELD_CLASS).toContain("px-3");
    expect(FIELD_CLASS).toMatch(/(^| )text-base( |$)/);
    // iPadOS zooms into any focused input under 16px, so the 15px step
    // waits for a mouse or trackpad; a touch screen keeps 16px at every width.
    expect(FIELD_CLASS).toMatch(/(^| )pointer-fine:text-lead( |$)/);
    expect(FIELD_CLASS).not.toMatch(/md:pointer-fine:text-lead/);
    expect(FIELD_CLASS).not.toMatch(/(^| )md:text-lead( |$)/);
    // sm (640) is still a phone in landscape: the 16px floor holds to md.
    expect(FIELD_CLASS).not.toMatch(/(^| )sm:text-/);
  });

  it("themes the browser surfaces: placeholder and autofill", () => {
    expect(FIELD_CLASS).toContain("placeholder:text-placeholder");
    expect(FIELD_CLASS).toContain("forced-colors:placeholder:text-[GrayText]");
    // A held transition, not round 1's inset shadow: the shadow painted the
    // card over the invalid icon and over the read-only/disabled fill.
    expect(FIELD_CLASS).toContain("autofill:[transition:background-color_600000s");
    expect(FIELD_CLASS).toContain("background-image_600000s_0s_allow-discrete]");
    expect(FIELD_CLASS).not.toMatch(/autofill:shadow-/);
  });

  it("disabled and read-only keep the value legible: no opacity", () => {
    expect(FIELD_CLASS).not.toMatch(/opacity-/);
    expect(FIELD_CLASS).toContain("disabled:text-ink-500");
    expect(FIELD_CLASS).toContain("disabled:bg-(--au-field-disabled-ground)");
  });

  it("read-only has one look, multiplied by the two knobs; invalid and disabled keep theirs", () => {
    const RO = "[&:not(select)[readonly]]:enabled:not-aria-invalid:";
    const own = FIELD_CLASS.split(" ").filter((c) => c.includes("[readonly]") && !c.includes("hover:"));
    expect(own.length).toBeGreaterThan(0);
    // Every rule asks for the same state: the box, the red edge and the well come back whole.
    for (const c of own) expect(c.startsWith(RO), c).toBe(true);
    for (const c of ["border-field-edge-readonly", "bg-(--au-field-readonly-ground)", "bg-(image:--field-readonly-icon)"])
      expect(own).toContain(RO + c);
    // A length reads its knob, 1 on a page without the token stylesheet.
    const lengths = own.filter((c) => c.includes("calc("));
    expect(lengths.map((c) => c.slice(RO.length).split("-[")[0])).toEqual(
      expect.arrayContaining(["border", "ps", "pe", "bg-size", "h", "min-h"]),
    );
    for (const c of lengths) expect(c).toMatch(/var\(--au-readonly-(box|lock),1\)/);
  });

  it("FIELD_SURFACE is FIELD_CLASS without the height (what Textarea wears)", () => {
    expect(FIELD_CLASS.startsWith(`${FIELD_HEIGHT} ${FIELD_SURFACE} `)).toBe(true);
    expect(FIELD_SURFACE).not.toMatch(/(^|[ :])(min-)?h-/);
  });

  it("focus is the focus-ring outline, never a box-shadow ring the invalid state can override", () => {
    expect(FIELD_CLASS).toContain("focus-visible:focus-ring");
    expect(FIELD_CLASS).not.toMatch(/\boutline-(none|hidden)\b/);
    expect(FIELD_CLASS).not.toMatch(/focus-visible:ring-/);
  });

  it("does NOT contain any hardcoded hex color", () => {
    expect(FIELD_CLASS).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("FIELD_SHELL_CLASS", () => {
  // The smart fields' shell speaks FIELD_SURFACE's grammar, keyed on the
  // inner input: one field anatomy, whether the edge sits on the input or on
  // a wrapper around it.
  it("wears the field height canon", () => {
    expect(FIELD_SHELL_CLASS).toContain(FIELD_HEIGHT);
    expect(FIELD_CLASS).toContain("aria-invalid:pe-9");
    expect(FIELD_CLASS).not.toMatch(/\b(pr-|right_)/);
  });

  it("wears the field's radius, edge, hover step and surface roles", () => {
    expect(FIELD_SHELL_CLASS).toContain("rounded-control");
    expect(FIELD_SHELL_CLASS).toContain("border-field-edge");
    expect(FIELD_SHELL_CLASS).toMatch(/hover:\S*:border-field-edge-hover/);
    expect(FIELD_SHELL_CLASS).toContain("bg-card");
    expect(FIELD_SHELL_CLASS).toContain("text-base pointer-fine:text-lead");
  });

  it("lets a tone beat hover, and a read-only or disabled input skip it", () => {
    expect(FIELD_SHELL_CLASS).toContain(
      "hover:not-data-tone:not-has-[input:is(:disabled,[readonly])]:border-field-edge-hover",
    );
  });

  it("paints the critical mark edge for a critical tone, as FIELD_CLASS does for aria-invalid", () => {
    expect(FIELD_SHELL_CLASS).toContain("data-[tone=critical]:border-severity-critical-accent");
    expect(FIELD_CLASS).toContain("aria-invalid:border-severity-critical-accent");
  });

  it("follows FIELD_SURFACE for read-only and disabled", () => {
    const RO = "has-[input[readonly]:enabled]:not-data-tone:";
    for (const c of ["border-field-edge-readonly", "bg-(--au-field-readonly-ground)"])
      expect(FIELD_SHELL_CLASS.split(" ")).toContain(RO + c);
    // One geometry: the lengths of the shell are the field's own.
    for (const c of FIELD_CLASS.split(" ").filter((c) => /not-aria-invalid:(min-)?h-/.test(c)))
      expect(FIELD_SHELL_CLASS).toContain(RO + c.replace(/^.*not-aria-invalid:/, ""));
    expect(FIELD_SHELL_CLASS).toContain("has-[input:disabled]:bg-(--au-field-disabled-ground)");
    expect(FIELD_SHELL_CLASS).toContain("has-[input:disabled]:text-ink-500");
  });

  it("focuses with the shared focus-ring outline while its input is focus-visible", () => {
    expect(FIELD_SHELL_CLASS).toContain("has-[input:focus-visible]:focus-ring");
    expect(FIELD_SHELL_CLASS).not.toMatch(/ring-2|ring-offset/);
  });

  it("names no literal colour", () => {
    expect(FIELD_SHELL_CLASS).not.toMatch(/#[0-9a-fA-F]{3,8}|rgb\(|oklch\(/);
  });
});

describe("CHECKBOX_CLASS", () => {
  it("is the one checkbox anatomy: 16px box, hairline border, primary accent", () => {
    expect(CHECKBOX_CLASS).toContain("size-4");
    expect(CHECKBOX_CLASS).toContain("rounded");
    expect(CHECKBOX_CLASS).toContain("border-hairline");
    expect(CHECKBOX_CLASS).toContain("accent-primary");
  });

  it("never states a brand that is not ours", () => {
    // The app had accent-indigo-600 and accent-pink-600 in live checkboxes;
    // a raw palette accent ignores the theme and asserts a foreign brand.
    expect(CHECKBOX_CLASS).not.toMatch(
      /accent-(indigo|pink|blue|green|red|amber|violet|emerald|rose)-\d/,
    );
  });

  it("does not shrink in a flex row", () => {
    expect(CHECKBOX_CLASS).toContain("shrink-0");
  });
});
