/**
 * The robustness sweep for Delta: its widths and containers, the longest content
 * and every state, across the sampled matrix (320 px and 200 % text included).
 * The figure and its period never share room, and a long number stays whole.
 */
import { test } from "@playwright/test";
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
