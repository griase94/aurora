/**
 * Guards for the colour of pinned chrome (surfaces-chrome.css). The painted
 * result is measured in apps/docs/tests/kit/pinned-ground.spec.ts; this is the
 * fast lane.
 *
 * - every overlay surface that raises itself says what it paints,
 * - the bar and both fades read the same three names in the same order,
 * - a bar of the kit that wants the surface's colour names no fill of its own.
 */
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const UI = resolve(__dirname, "../components/ui");
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const flat = (css: string) => css.replace(/\s+/g, " ");
const css = flat(
  strip(readFileSync(join(__dirname, "surfaces-chrome.css"), "utf8")),
);

/** The declarations of the rule whose selector is exactly this. */
function rule(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("}", start));
}

describe("the colour of pinned chrome", () => {
  it("is one chain, read by the bar and by both fades", () => {
    const chain =
      "background: var( --au-pinned-fill, var(--au-pinned-ground, var(--_pinned-page, var(--au-surface-raised))) )";
    const paint =
      "inset 0 0 0 100vmax var(--au-pinned-fill, transparent), var(--au-pinned-lift, 0 0 transparent)";
    expect(css.split(chain)).toHaveLength(4);
    expect(css.split(paint)).toHaveLength(4);
  });

  it("starts both fades 1px inside the bar and under its content", () => {
    for (const [side, edge] of [
      ["above", "0 0"],
      ["below", "0 100%"],
    ]) {
      const start = css.indexOf(`@utility pinned-fade-${side} {`);
      const fade = css.slice(start, css.indexOf("transition:", start));
      expect(start, side).toBeGreaterThan(-1);
      // The box spans the bar; the mask leaves the fade and 1px of the bar.
      expect(fade).toContain(
        `${edge} / 100% calc(var(--au-pinned-fade, 24px) + 1px) no-repeat`,
      );
      // Below the content, yet never below the host's own ground.
      expect(fade).toContain("z-index: -1");
      expect(fade).toContain(
        "&:is([data-scrolled], [data-stuck]) { isolation: isolate; }",
      );
    }
  });

  it("draws the line of data-aurora-pinned in the row of the bar the mask leaves", () => {
    for (const [side, edge] of [
      ["above", "start"],
      ["below", "end"],
    ]) {
      const start = css.indexOf(`@utility pinned-fade-${side} {`);
      const fade = css.slice(start, css.indexOf("transition:", start));
      expect(fade).toContain(
        `border-block-${edge}: max(0px, 1px - var(--au-pinned-fade, 24px) * 99) solid var(--au-pinned-edge, transparent);`,
      );
      // In the shadow list a gradient as the fill would take the line with it.
      expect(fade).not.toContain("0 var(--au-pinned-edge");
    }
  });

  it("follows the level of each overlay", () => {
    const modal = rule(
      ':is([data-slot="dialog-content"], [data-slot="sheet-content"])',
    );
    expect(modal).toContain("--au-pinned-ground: var(--popover)");
    expect(modal).toContain("--au-pinned-lift: var(--elev-4-surface)");
    const popover = rule(
      ':is( [data-slot="popover-content"], [data-slot="combobox-content"], [data-slot="dropdown-menu-content"] )',
    );
    expect(popover).toContain("--au-pinned-ground: var(--popover)");
    expect(popover).toContain("--au-pinned-lift: var(--elev-3-surface)");
    // A fill named around an overlay is another bar's.
    for (const surface of [modal, popover])
      expect(surface).toContain("--au-pinned-fill: initial");
    // Fullscreen paints no shadow, so nothing in it repeats one.
    expect(
      rule('[data-slot="dialog-content"][data-presentation="fullscreen"]'),
    ).toContain("--au-pinned-lift: 0 0 transparent");
  });

  it("knows every surface of level 4 that holds an app's own content", () => {
    const raised = globSync("**/*.css", { cwd: UI })
      .filter((file) =>
        /box-shadow:\s*var\(--(?:au-)?elev-4(?:-lip)?\)/.test(
          strip(readFileSync(join(UI, file), "utf8")),
        ),
      )
      .sort();
    // The shell's drawer holds the shell's own bars, which name their fill.
    expect(raised).toEqual([
      "app-shell/app-shell.css",
      "dialog/dialog.css",
      "sheet/sheet.css",
    ]);
  });

  it("the shell's drawer keeps the sidebar's ground: no light film of the step", () => {
    const shell = strip(
      readFileSync(join(UI, "app-shell/app-shell.css"), "utf8"),
    );
    const shadow = /box-shadow:\s*var\(--au-elev-4[^;]*;/.exec(shell)?.[0];
    expect(shadow).toContain("--_drawer-dir");
    expect(shadow).not.toMatch(/--au-elev-4(?:-surface)?\)/);
  });

  it("leaves a sticky form footer on the surface it stands on", () => {
    const source = readFileSync(join(UI, "FormFooter.svelte"), "utf8");
    const classes = /STICKY_FOOTER =\s*([^;]+);/.exec(source)?.[1] ?? "";
    expect(classes).toContain("[--_pinned-page:var(--background)]");
    // It takes no fill from further out, and names none.
    expect(classes.match(/\[--au-pinned-fill:[^\]]*\]/g)).toEqual([
      "[--au-pinned-fill:initial]",
    ]);
  });
});
