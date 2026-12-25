/**
 * The robustness sweep for Banner, and what only a layout can show: one line is
 * as high as a row of controls, the words stand in the middle of the band and
 * at its edge where they should, the glyph and the cross stand on the first
 * line, a finger reaches the act, the notch is cleared once, and closing it by
 * keyboard keeps the place.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const BANNER = "components-feedback-banner";

const stories = [
  ...new Set([
    `${BANNER}--widths`,
    `${BANNER}--long-content`,
    ...pickFitStories([BANNER]),
  ]),
];

for (const c of fitCases("banner", stories, {
  parts: ['[data-slot="banner-text"]', '[data-slot="close-button"]'],
})) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

const slot = (within: Page | Locator, name: string) =>
  within.locator(`[data-slot="${name}"]`);
const box = async (at: Locator) => (await at.boundingBox())!;
/** The first line of the words, as it is drawn. */
const firstLine = (at: Locator) =>
  at.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { x, y, width, height } = range.getClientRects()[0]!;
    return { x, y, width, height };
  });
const middle = (r: { y: number; height: number }) => r.y + r.height / 2;

test("one line is as high as a row of controls, whatever the look", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${BANNER}--looks`);
  const heights = await slot(page, "banner").evaluateAll((all) =>
    all.map((el) => el.getBoundingClientRect().height),
  );
  expect(heights.length).toBeGreaterThan(0);
  for (const height of heights) expect(Math.abs(height - 40)).toBeLessThan(0.6);
});

test("auto: one line in the middle, two lines at the start edge, and never under the cross", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${BANNER}--align`);
  const one = page.getByRole("region", { name: "One line, auto" });
  const band = await box(one);
  const icon = await slot(one, "banner-icon").count();
  expect(icon).toBe(0);
  const words = await box(slot(one, "banner-words"));
  expect(
    Math.abs(words.x + words.width / 2 - (band.x + band.width / 2)),
  ).toBeLessThan(1);

  // Two lines, in a band narrower than the measure.
  await page.setViewportSize({ width: 720, height: 900 });
  const two = page.getByRole("region", { name: "Two lines, auto" });
  const narrow = await box(two);
  const line = await firstLine(slot(two, "banner-words"));
  expect(Math.abs(line.x - narrow.x - 24)).toBeLessThan(1);
  const text = await box(slot(two, "banner-text"));
  const cross = await box(slot(two, "close-button"));
  expect(text.x + text.width).toBeLessThanOrEqual(cross.x);
});

test("on a phone the words begin at the edge, and the act stands under them on it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openStory(page, `${BANNER}--with-action`);
  const first = slot(page, "banner").first();
  const line = await firstLine(slot(first, "banner-words"));
  const act = await box(first.getByRole("button", { name: "Go to April" }));
  expect(Math.abs(act.x - line.x)).toBeLessThan(0.6);
  expect(act.y).toBeGreaterThanOrEqual(line.y + line.height - 1);
});

test("on a wide band the act follows the words", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${BANNER}--with-action`);
  const first = slot(page, "banner").first();
  const words = await box(slot(first, "banner-words"));
  const act = await box(first.getByRole("button", { name: "Go to April" }));
  expect(Math.abs(middle(act) - middle(words))).toBeLessThan(1.5);
  const gap = act.x - (words.x + words.width);
  expect(gap).toBeGreaterThan(6);
  expect(gap).toBeLessThan(16);
});

test("glyph and cross stand on the first line of several", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openStory(page, `${BANNER}--long-content`);
  const root = slot(page, "banner");
  const line = middle(await firstLine(slot(root, "banner-words")));
  const glyph = await box(slot(root, "banner-icon").locator("svg"));
  const cross = await box(slot(root, "close-button").locator("svg"));
  expect(Math.abs(middle(glyph) - line)).toBeLessThan(1);
  expect(Math.abs(middle(cross) - line)).toBeLessThan(1);
});

test("an act is a text act, whatever Button it is", async ({ page }) => {
  await openStory(page, `${BANNER}--with-action`);
  for (const act of await slot(page, "banner-actions")
    .locator("a, button")
    .all()) {
    await expect(act).toHaveCSS("text-decoration-line", "underline");
    await expect(act).toHaveCSS("background-image", "none");
    await expect(act).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(act).toHaveCSS("padding-left", "0px");
  }
});

test("in a shell the banner clears the notch, and the top bar does not again", async ({
  page,
}) => {
  await openStory(page, `${BANNER}--in-app-frame`);
  const shell = slot(page, "app-shell");
  await shell.evaluate((el) =>
    el.style.setProperty("--au-app-shell-safe-top", "59px"),
  );
  await expect(slot(page, "banner")).toHaveCSS("padding-top", "59px");
  await expect(shell).toHaveAttribute("data-banner", "");
  await expect(slot(page, "app-shell-topbar")).toHaveCSS("padding-top", "0px");
});

test("under reduced motion nothing fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStory(page, `${BANNER}--dismiss`);
  await page.getByRole("button", { name: "Go offline" }).click();
  const animations = await slot(page, "banner").evaluate(
    (el) => el.getAnimations({ subtree: true }).length,
  );
  expect(animations).toBe(0);
});

test("closed by keyboard, the focus is back where it was", async ({ page }) => {
  await openStory(page, `${BANNER}--dismiss`);
  const start = page.getByRole("button", { name: "Go offline" });
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(slot(page, "banner")).toBeVisible();
  await expect(start).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(slot(page, "close-button")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(slot(page, "banner")).toHaveCount(0);
  await expect(start).toBeFocused();
});

test("it is not printed", async ({ page }) => {
  await openStory(page, `${BANNER}--tones`);
  await page.emulateMedia({ media: "print" });
  await expect(slot(page, "banner").first()).toBeHidden();
});
