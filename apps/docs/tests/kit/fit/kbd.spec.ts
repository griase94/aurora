/**
 * The robustness sweep for Kbd: the narrow, long-content, zoom and size
 * stories across the sampled matrix. Kbd has no "Widths" story yet, so the
 * stories that stand in for it are listed; `pickFitStories` joins the family's
 * own the day it gets them.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-data-display-kbd";

const stories = [
  ...new Set([
    `${TITLE}--narrow`,
    `${TITLE}--long-content`,
    `${TITLE}--zoom`,
    `${TITLE}--sizes`,
    ...pickFitStories([TITLE]),
  ]),
];

for (const c of fitCases("kbd", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
