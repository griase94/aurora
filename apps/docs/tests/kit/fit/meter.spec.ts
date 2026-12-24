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

for (const c of fitCases("meter", stories)) {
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
  // The story: nothing, a part, 99.6 %, all.
  expect(gaps).toHaveLength(4);
  expect(gaps[2]).toBeGreaterThanOrEqual(2);
  expect(gaps[3]).toBeLessThan(0.5);
});

test("a small part of a stacked bar is at least 4 px wide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(storyUrl(`${STACKED}--edges`));
  const widths = await page
    .locator('[data-slot="stacked-meter-part"]')
    .evaluateAll((parts) => parts.map((p) => p.getBoundingClientRect().width));
  expect(widths).toHaveLength(3);
  for (const width of widths) expect(width).toBeGreaterThanOrEqual(3.99);
});
