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
import { CARD_SURFACE } from "../components/ui/card-class.js";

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
      "background-color: var( --au-pinned-fill, var(--au-pinned-ground, var(--_pinned-page, var(--au-surface-raised))) )";
    const paint =
      "box-shadow: inset 0 0 0 100vmax var(--au-pinned-fill, transparent), var(--au-pinned-lift, 0 0 transparent)";
    expect(css.split(chain)).toHaveLength(4);
    expect(css.split(paint)).toHaveLength(4);
  });

  it("starts both fades 1px inside the bar and under its content", () => {
    for (const [side, edge] of [
      ["above", "bottom"],
      ["below", "top"],
    ]) {
      const start = css.indexOf(`@utility pinned-fade-${side} {`);
      const fade = css.slice(start, css.indexOf("transition:", start));
      expect(start, side).toBeGreaterThan(-1);
      expect(fade).toContain(`${edge}: calc(100% - 1px)`);
      // Below the content, yet never below the host's own ground.
      expect(fade).toContain("z-index: -1");
      expect(fade).toContain(
        "&:is([data-scrolled], [data-stuck]) { isolation: isolate; }",
      );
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

  it("names the ground of a secondary button on every raised surface", () => {
    const raised = rule(
      ':is( [data-slot="dialog-content"], [data-slot="sheet-content"], [data-slot="popover-content"], [data-slot="combobox-content"], [data-slot="dropdown-menu-content"] )',
    );
    // Light keeps the card; in Dark it is a step on whatever the surface paints.
    expect(raised).toContain(
      "--au-button-ground: light-dark( var(--card), color-mix(in oklab, var(--ink-900) 6%, transparent) )",
    );
    // The page's look: fullscreen, and a card inside.
    expect(
      rule('[data-slot="dialog-content"][data-presentation="fullscreen"]'),
    ).toContain("--au-button-ground: initial");
    expect(CARD_SURFACE).toContain("[--au-button-ground:initial]");
    expect(readFileSync(join(UI, "button/button.svelte"), "utf8")).toContain(
      '"bg-(--au-button-ground,var(--card)) text-ink-900',
    );
  });

  it("knows every surface of level 4 that holds an app's own content", () => {
    const raised = globSync("**/*.css", { cwd: UI })
      .filter((file) =>
        /box-shadow:\s*var\(--(?:au-)?elev-4\)/.test(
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
