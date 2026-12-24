/**
 * The robustness sweep for Delta: its widths and containers, the longest content
 * and every state, across the sampled matrix (320 px and 200 % text included).
 * The figure and its period never share room, and a long number stays whole.
 */
import { expect, test } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-status-identity-delta";

const stories = [
  ...new Set([
    `${TITLE}--long-content`,
    `${TITLE}--states`,
    `${TITLE}--in-a-strip`,
    ...pickFitStories([TITLE]),
  ]),
];

const options = {
  parts: ['[data-slot="delta-figure"]', '[data-slot="delta-period"]'],
};

for (const c of fitCases("delta", stories, options)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

test("in a strip the figures of one row start on one line, also where one of them wraps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openStory(page, `${TITLE}--in-a-strip`);
  const [first, second] = await page
    .locator('[data-slot="stat-card"]')
    .evaluateAll((cards) =>
      cards.map((card) => ({
        card: card.getBoundingClientRect().top,
        delta: card
          .querySelector('[data-slot="delta"]')!
          .getBoundingClientRect(),
      })),
    );
  expect(first!.card).toBe(second!.card);
  // One of the two has two lines: else this shows nothing.
  expect(Math.abs(first!.delta.height - second!.delta.height)).toBeGreaterThan(
    8,
  );
  expect(Math.abs(first!.delta.top - second!.delta.top)).toBeLessThan(1);
});
