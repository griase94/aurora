/**
 * The robustness sweep for Switch: its "Widths" and "Containers" stories
 * (found by `pickFitStories`) across the sampled matrix.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLES = ["components-choice-switch"];

const stories = [
  ...new Set([
    "components-choice-switch--widths",
    "components-choice-switch--containers",
    ...pickFitStories(TITLES),
  ]),
];

for (const c of fitCases("switch", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
