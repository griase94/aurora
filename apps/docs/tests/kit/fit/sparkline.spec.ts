/**
 * The robustness sweep for Sparkline: its widths and containers, the longest content
 * and every state, across the sampled matrix (320 px and 200 % text included).
 * The readout and the line never share room, and a long value stays whole.
 */
import { test } from "@playwright/test";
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
