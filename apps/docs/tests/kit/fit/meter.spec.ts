/**
 * The robustness sweep for Meter and StackedMeter, and the two promises of the
 * bar that only a layout can show: a little is still a dot, and nearly full
 * leaves a gap.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "../_helpers/story-url";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const METER = "components-data-display-meter";
const STACKED = "components-data-display-stackedmeter";

const stories = [
  ...new Set([
    `${METER}--widths`,
    `${METER}--long-content`,
    `${STACKED}--widths`,
    `${STACKED}--long-content`,
    ...pickFitStories([METER, STACKED]),
  ]),
];

// Past a limit its caption leaves the box where it would meet the first one.
const options = { allowClip: ['[data-slot="meter-captions"][data-at="cut"]'] };

for (const c of fitCases("meter", stories, options)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

test("nearly full leaves a gap at the end, and full does not", async ({
  page,
}) => {
  await page.goto(storyUrl(`${METER}--goal`));
  const gaps = await page
    .locator('[data-slot="meter-track"]')
    .evaluateAll((tracks) =>
      tracks.map((track) => {
        const fill = track.querySelector('[data-slot="meter-fill"]')!;
        return (
          track.getBoundingClientRect().right -
          fill.getBoundingClientRect().right
        );
      }),
    );
  // The story: nothing, a little, a part, 99.6 %, all.
  expect(gaps).toHaveLength(5);
  expect(gaps[3]).toBeGreaterThanOrEqual(2);
  expect(gaps[4]).toBeLessThan(0.5);
});

test("a little is still a dot, as wide as the bar is high", async ({
  page,
}) => {
  await page.goto(storyUrl(`${METER}--goal`));
  const fills = page.locator('[data-slot="meter-fill"]');
  const nothing = (await fills.nth(0).boundingBox())!;
  const little = (await fills.nth(1).boundingBox())!;
  expect(nothing.width).toBeLessThan(0.5);
  expect(little.width).toBeGreaterThanOrEqual(7.99);
  expect(Math.abs(little.width - little.height)).toBeLessThan(0.5);
});

test("a small part of a stacked bar is at least 6 px wide, 8 in the large one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(storyUrl(`${STACKED}--edges`));
  const widths = await page
    .locator('[data-slot="stacked-meter-part"]')
    .evaluateAll((parts) => parts.map((p) => p.getBoundingClientRect().width));
  // The story: the same three parts at `md` and at `lg`.
  expect(widths).toHaveLength(6);
  for (const width of widths.slice(0, 3))
    expect(width).toBeGreaterThanOrEqual(5.99);
  for (const width of widths.slice(3))
    expect(width).toBeGreaterThanOrEqual(7.99);
});

test("past a limit its caption stands at the cut, and ends with the bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(storyUrl(`${METER}--limit`));
  const boxes = await page
    .locator('[data-slot="meter"][data-state="over"]')
    .evaluateAll((meters) =>
      meters.map((meter) => {
        const box = (slot: string) =>
          meter
            .querySelector(`[data-slot="${slot}"]`)!
            .getBoundingClientRect();
        return {
          cut: box("meter-over").left,
          left: box("meter-limit").left,
          right: box("meter-limit").right,
          end: box("meter-track").right,
        };
      }),
    );
  // The story: a little past the limit, and far past it.
  expect(boxes).toHaveLength(2);
  expect(Math.abs(boxes[0]!.right - boxes[0]!.end)).toBeLessThan(1);
  expect(boxes[0]!.left).toBeLessThan(boxes[0]!.cut);
  expect(Math.abs(boxes[1]!.left - boxes[1]!.cut)).toBeLessThan(1);
});

test("right to left the limit's caption starts at the cut too", async ({
  page,
}) => {
  await page.goto(storyUrl(`${METER}--rtl`));
  const over = page.locator('[data-slot="meter"][data-state="over"]');
  const cut = (await over.locator('[data-slot="meter-over"]').boundingBox())!;
  const right = await over
    .locator('[data-slot="meter-limit"]')
    .evaluate((el) => el.getBoundingClientRect().right);
  expect(Math.abs(right - (cut.x + cut.width))).toBeLessThan(1);
});

test("the limit's caption never stands over the first one", async ({
  page,
}) => {
  await page.goto(storyUrl(`${METER}--widths`));
  const clear = await page
    .locator('[data-slot="meter-captions"][data-at="cut"]')
    .evaluateAll((rows) =>
      rows.map((row) => {
        const first = row.firstElementChild!.getBoundingClientRect();
        const limit = row
          .querySelector('[data-slot="meter-limit"]')!
          .getBoundingClientRect();
        // Beside it, or wrapped out of the box that clips it.
        return (
          limit.left >= first.right ||
          limit.top >= row.getBoundingClientRect().bottom - 0.5
        );
      }),
    );
  expect(clear).toEqual([true, true, true]);
});

test("a wrapped amount of the inline legend stands under the words", async ({
  page,
}) => {
  await page.goto(storyUrl(`${STACKED}--long-content`));
  const item = page.locator('[data-legend="inline"] > li').first();
  const swatch = (await item
    .locator('[data-slot="stacked-meter-swatch"]')
    .boundingBox())!;
  const value = (await item
    .locator('[data-slot="stacked-meter-value"]')
    .boundingBox())!;
  expect(value.y).toBeGreaterThan(swatch.y + swatch.height);
  expect(value.x).toBeGreaterThanOrEqual(swatch.x + swatch.width + 5);
});

test("a short list keeps name and figures on one line in a narrow card", async ({
  page,
}) => {
  await page.goto(storyUrl(`${STACKED}--anatomy`));
  const rows = page.locator('[data-legend="list"]');
  await rows.evaluate((el) => {
    el.style.inlineSize = "222px";
  });
  const heights = await rows
    .locator("> li")
    .evaluateAll((items) => items.map((li) => li.clientHeight));
  // One line of text and the row's padding; two lines are more than 50 px.
  for (const height of heights) expect(height).toBeLessThan(44);
});

test("a meter stops at 40rem and stands at the start", async ({ page }) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto(storyUrl(`${METER}--overview`));
  const widths = await page
    .locator('[data-slot="meter"], [data-slot="stacked-meter"]')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(widths.length).toBeGreaterThan(0);
  for (const width of widths) expect(width).toBeLessThanOrEqual(640.5);
});
