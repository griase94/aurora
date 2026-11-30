/**
 * Aurora's consumer fixtures: every fixture (one Playwright project
 * each, playwright.examples.config.ts) renders the package's components
 * styled, with no `@source` of its own for Aurora.
 *
 * The fixtures' own markup names no utility class (examples/*\/src/
 * Specimens.svelte), so every class asserted here comes from an Aurora
 * component, and Tailwind generated it only because the package's CSS entry
 * scans the package. Without that `@source` the Button computes no radius,
 * no fill and no padding: the checks below fail on exactly that.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { AURORA_LAYERS } from "../../packages/svelte/src/lib/styles/layers";
import { layerOrder, openDialog, openFixture, styleOf } from "./look";

/** The contract's order, `aurora` itself where its first sublayer stands. */
const EXPECTED_LAYERS = AURORA_LAYERS.flatMap((l) =>
  l === "aurora.tokens" ? ["aurora", l] : [l],
);

const px = (v: string) => Number.parseFloat(v);

test.beforeEach(async ({ page }) => {
  await openFixture(page);
});

test("fixes the cascade layers in the contract's order, Tailwind's own included", async ({
  page,
}) => {
  expect(await layerOrder(page)).toEqual(EXPECTED_LAYERS);
});

test("loads Inter from the package's font entry", async ({ page }) => {
  expect(
    await page.evaluate(() => document.fonts.check('16px "Inter Variable"')),
  ).toBe(true);
  const button = await styleOf(page, '[data-specimen="button"]', [
    "font-family",
  ]);
  expect(button["font-family"]).toMatch(/^"Inter Variable"/);
});

test("styles the Button from the package's own scan", async ({ page }) => {
  const s = await styleOf(page, '[data-specimen="button"]', [
    "border-top-left-radius",
    "height",
    "padding-left",
    "background-image",
    "color",
    "font-weight",
  ]);
  // rounded-control (10px), the default size and its inset, the duo fill
  // behind a white label, the label's 600.
  expect(s["border-top-left-radius"]).toBe("10px");
  expect(px(s["height"]!)).toBeGreaterThanOrEqual(40);
  expect(px(s["padding-left"]!)).toBeGreaterThanOrEqual(12);
  expect(s["background-image"]).toMatch(/^linear-gradient/);
  expect(s["color"]).toBe("rgb(255, 255, 255)");
  expect(s["font-weight"]).toBe("600");

  const outline = await styleOf(page, '[data-specimen="button-outline"]', [
    "border-top-width",
    "border-top-style",
    "background-color",
  ]);
  expect(outline["border-top-width"]).toBe("1px");
  expect(outline["border-top-style"]).toBe("solid");
});

test("styles the SmartField from the package's own scan", async ({ page }) => {
  const input = page.locator('[data-specimens] input[name="code"]');
  await expect(input).toHaveValue("2026");
  const shell = await input.evaluate((el: HTMLElement) => {
    // The edge and the corner sit on the field's shell, the input's
    // nearest ancestor that draws a border.
    let n: HTMLElement | null = el;
    while (n && Number.parseFloat(getComputedStyle(n).borderTopWidth) === 0)
      n = n.parentElement;
    const cs = getComputedStyle(n ?? el);
    return {
      radius: cs.borderTopLeftRadius,
      border: cs.borderTopWidth,
      height: n?.getBoundingClientRect().height ?? 0,
      font: getComputedStyle(el).fontSize,
    };
  });
  expect(px(shell.radius)).toBeGreaterThanOrEqual(10);
  expect(px(shell.border)).toBeGreaterThanOrEqual(1);
  expect(shell.height).toBeGreaterThanOrEqual(40);
  // The lead role (15px) on a desktop; phones get 16px so iOS never zooms.
  expect(shell.font).toBe("15px");
  // The FieldGroup's label is the kit's, not the browser's.
  const label = await styleOf(page, "[data-specimens] label", [
    "font-weight",
    "font-family",
  ]);
  expect(label["font-family"]).toMatch(/^"Inter Variable"/);
});

test("styles the Dialog from the package's own scan", async ({ page }) => {
  const dialog = await openDialog(page);
  await expect(dialog).toBeVisible();
  const s = await styleOf(page, '[data-specimen="dialog"]', [
    "border-top-left-radius",
    "background-color",
    "position",
    "box-shadow",
  ]);
  // rounded-surface (14px) on the card ground, fixed over the page.
  expect(s["border-top-left-radius"]).toBe("14px");
  expect(s["background-color"]).toBe("rgb(255, 255, 255)");
  expect(s["position"]).toBe("fixed");
  expect(s["box-shadow"]).not.toBe("none");
  const scrim = await styleOf(page, '[data-slot="dialog-overlay"]', [
    "background-color",
    "position",
  ]);
  expect(scrim["position"]).toBe("fixed");
  expect(scrim["background-color"]).not.toBe("rgba(0, 0, 0, 0)");
  const title = await styleOf(page, '[data-slot="dialog-title"]', [
    "font-weight",
  ]);
  expect(title["font-weight"]).toBe("600");
});

test("passes axe (WCAG 2.2 AA), with the Dialog closed and open", async ({
  page,
}) => {
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const closed = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(closed.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  await openDialog(page);
  const open = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(open.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
