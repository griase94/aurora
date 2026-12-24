/**
 * The robustness sweep for Disclosure: its "Widths" and "Containers" stories
 * and the long German titles across the sampled matrix.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-data-display-disclosure";

const stories = [
  ...new Set([
    `${TITLE}--widths`,
    `${TITLE}--containers`,
    `${TITLE}--long-german`,
    ...pickFitStories([TITLE]),
  ]),
];

for (const c of fitCases("disclosure", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
