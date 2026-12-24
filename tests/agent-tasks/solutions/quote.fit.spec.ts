/**
 * The robustness sweep for Quote: the narrow, long-content, list and size
 * stories across the sampled matrix. Quote has no "Widths" story, so the
 * stories that stand in for it are listed; `pickFitStories` joins the family's
 * own the day it gets them.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-data-display-quote";

const stories = [
  ...new Set([
    `${TITLE}--narrow`,
    `${TITLE}--long-content`,
    `${TITLE}--in-list`,
    `${TITLE}--sizes`,
    ...pickFitStories([TITLE]),
  ]),
];

for (const c of fitCases("quote", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
