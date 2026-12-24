/**
 * The robustness sweep for Sparkline: its widths and containers, the longest content
 * and every state, across the sampled matrix (320 px and 200 % text included).
 * The readout and the line never share room, and a long value stays whole.
 */
import { expect, test } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-charts-sparkline";

const stories = [
  ...new Set([
    `${TITLE}--long-content`,
    `${TITLE}--states`,
    `${TITLE}--under-a-figure`,
    ...pickFitStories([TITLE]),
  ]),
];

const options = {
  parts: ['[data-slot="sparkline-readout"]', '[data-slot="sparkline-plot"]'],
};

for (const c of fitCases("sparkline", stories, options)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

test("in a card the line has a row of its own, however wide the card is", async ({
  page,
}) => {
  for (const width of [390, 1440, 3440]) {
    await page.setViewportSize({ width, height: 1000 });
    await openStory(page, "components-data-display-statcard--with-a-trend");
    const cards = await page
      .locator('[data-slot="stat-card"]')
      .evaluateAll((all) =>
        all.map((card) => {
          const delta = card.querySelector('[data-slot="delta"]')!;
          const line = card.querySelector('[data-slot="sparkline"]')!;
          return {
            under:
              line.getBoundingClientRect().top -
              delta.getBoundingClientRect().bottom,
            start:
              line.getBoundingClientRect().left -
              delta.getBoundingClientRect().left,
          };
        }),
      );
    expect(cards, `${width}px`).toHaveLength(3);
    for (const { under, start } of cards) {
      expect(under, `${width}px`).toBeGreaterThanOrEqual(0);
      expect(Math.abs(start), `${width}px`).toBeLessThan(1);
    }
  }
});
