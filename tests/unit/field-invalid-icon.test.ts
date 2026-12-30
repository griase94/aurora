// The invalid icon and the read-only lock inside a field are data-URI
// backgrounds, and a data URI cannot read a custom property. Each stroke is
// therefore a literal hex that must equal its role in each mode:
// --sev-critical-accent, the mark role the invalid edge wears, and --ink-500.
// This test fails when the theme moves one of them and styles/form-fields.css
// does not follow.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELD_CLASS } from "@aurora/svelte/field-class";
import { DARK, LIGHT, px } from "./helpers/aurora-tokens";
import { unlayer } from "./helpers/unlayer";

const fields = unlayer(
  readFileSync("packages/svelte/src/lib/styles/form-fields.css", "utf8"),
);

function block(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("\n}", start));
}

function iconStroke(
  css: string,
  selector: string,
  icon = "--field-invalid-icon",
): string {
  const m = block(css, selector).match(
    new RegExp(`${icon}:[^;]*?stroke='%23([0-9a-fA-F]{6})'`),
  );
  expect(m, `${icon} in ${selector}`).not.toBeNull();
  return `#${(m?.[1] ?? "").toLowerCase()}`;
}

describe("--field-invalid-icon follows --sev-critical-accent", () => {
  it("Light", () => {
    const light = px("--sev-critical-accent", LIGHT).toLowerCase();
    expect(
      iconStroke(fields, ":root,\n[data-aurora-brand],\n[data-theme]"),
    ).toBe(light);
  });

  it("Dark", () => {
    const dark = px("--sev-critical-accent", DARK).toLowerCase();
    expect(
      iconStroke(
        fields,
        '.dark,\n[data-theme].dark,\n[data-aurora-mode="dark"],\n[data-theme][data-aurora-mode="dark"]',
      ),
    ).toBe(dark);
  });

  it("FIELD_CLASS paints it only on aria-invalid, at the trailing edge", () => {
    expect(FIELD_CLASS).toContain(
      "aria-invalid:bg-(image:--field-invalid-icon)",
    );
    expect(FIELD_CLASS).toContain("aria-invalid:pe-9");
    expect(FIELD_CLASS).not.toMatch(/(^| )bg-\(image:/);
  });
});

describe("--field-readonly-icon follows --ink-500", () => {
  it.each([
    ["Light", ":root,\n[data-aurora-brand],\n[data-theme]", LIGHT],
    [
      "Dark",
      '.dark,\n[data-theme].dark,\n[data-aurora-mode="dark"],\n[data-theme][data-aurora-mode="dark"]',
      DARK,
    ],
  ])("%s", (_, selector, tokens) => {
    expect(iconStroke(fields, selector, "--field-readonly-icon")).toBe(
      px("--ink-500", tokens).toLowerCase(),
    );
  });

  // Every scope that sets the lock's grey itself needs the one of forced
  // colours too: `!important` on the page does not reach past its own value.
  it("forced colours take one grey in every scope that draws the lock", () => {
    const forced = fields.slice(
      fields.indexOf("@media (forced-colors: active)"),
    );
    expect(
      iconStroke(
        forced,
        ":root,\n  [data-aurora-brand],\n  [data-theme],\n  .dark,\n  [data-aurora-mode]",
        "--field-readonly-icon",
      ),
    ).toBe("#767676");
  });
});
