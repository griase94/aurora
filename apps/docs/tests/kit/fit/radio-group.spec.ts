/**
 * The robustness sweep for RadioGroup: its "Widths" and "Containers" stories
 * (found by `pickFitStories`) across the sampled matrix.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLES = ["components-choice-radiogroup"];

const stories = [
  ...new Set([
    "components-choice-radiogroup--widths",
    "components-choice-radiogroup--containers",
    ...pickFitStories(TITLES),
  ]),
];

for (const c of fitCases("radio-group", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
