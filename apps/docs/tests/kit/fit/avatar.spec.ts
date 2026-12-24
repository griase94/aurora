/**
 * The robustness sweep for Avatar: the narrow, long-content, names and size
 * stories across the sampled matrix. Avatar has no "Widths" story, so the
 * stories that stand in for it are listed; `pickFitStories` joins the family's
 * own the day it gets them.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-status-identity-avatar";

const stories = [
  ...new Set([
    `${TITLE}--narrow`,
    `${TITLE}--long-content`,
    `${TITLE}--names`,
    `${TITLE}--sizes`,
    ...pickFitStories([TITLE]),
  ]),
];

for (const c of fitCases("avatar", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
