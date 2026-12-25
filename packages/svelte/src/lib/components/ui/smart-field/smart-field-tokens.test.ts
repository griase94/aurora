// @vitest-environment node
/**
 * The smart field's text inks sit on the AA rungs the token contrast gate
 * already measures (tests/unit/aurora-theme-contrast.test.ts: "placeholder on
 * the field ground, on a dialog", body role, ≥ 4.5:1 in both themes).
 * A placeholder and the structural ghost carry real information (the format,
 * the assumed „DE"), so they are text under WCAG 1.4.3, not decoration.
 * Review r1 measured both at 3.18:1 on --ink-300; this pins them off it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./smart-field.css", import.meta.url), "utf8");
const AA_TEXT = /var\(--(au-field-placeholder|ink-500|ink-700|ink-900|muted-foreground)\)/;

const rule = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  expect(at, `${selector} is styled in smart-field.css`).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf("}", at));
};

describe("smart-field text inks are AA rungs", () => {
  it("the placeholder wears FIELD_SURFACE's placeholder role", () => {
    expect(rule(".smart-input::placeholder")).toMatch(
      /color:\s*var\(--placeholder\)/,
    );
  });

  it("the completion and the structural ghost are on AA rungs", () => {
    const shell = rule(".smart-shell");
    expect(shell.match(/--smart-ghost:\s*([^;]+);/)?.[1]).toMatch(AA_TEXT);
    expect(shell.match(/--smart-ghost-struct:\s*([^;]+);/)?.[1]).toMatch(
      AA_TEXT,
    );
  });

  it("in a disabled field the ghosts are no lighter than the value", () => {
    const disabled = css.match(/\.smart-shell\[data-disabled\] \{([^}]*)\}/)?.[1];
    expect(disabled).toContain("--smart-ghost: var(--ink-500)");
    expect(disabled).toContain("--smart-ghost-struct: var(--ink-500)");
  });
});
