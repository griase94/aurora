/**
 * The robustness sweep for Separator: the narrow, long-content and zoom
 * stories across the sampled matrix. Separator has no "Widths" story yet, so the
 * stories that stand in for it are listed; `pickFitStories` joins the family's
 * own the day it gets them.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-data-display-separator";

const stories = [
  ...new Set([
    `${TITLE}--narrow`,
    `${TITLE}--long-content`,
    `${TITLE}--zoom`,
    ...pickFitStories([TITLE]),
  ]),
];

for (const c of fitCases("separator", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
