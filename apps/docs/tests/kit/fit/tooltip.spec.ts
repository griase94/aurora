/**
 * The robustness sweep for Tooltip and Toggletip: the narrow stories and the
 * "Widths" and "Containers" stories of both pages across the sampled matrix.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLES = ["components-overlays-tooltip", "components-overlays-toggletip"];

const stories = [
  ...new Set([...TITLES.map((t) => `${t}--narrow`), ...pickFitStories(TITLES)]),
];

for (const c of fitCases("tooltip", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
