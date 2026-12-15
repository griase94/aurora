/**
 * The Table family on the robustness sweep (fit/sweep.ts): its "Widths" and
 * "Containers" stories across the sampled matrix, left to right and right to
 * left. A table wider than its box scrolls inside its own region, so the
 * region may hold text wider than its box; the page and the story root may
 * not.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";
import { assertFitBudget, sampledMatrix } from "./matrix";

const TITLE = "components-data-display-table";

const stories = [
  ...new Set([
    `${TITLE}--widths`,
    `${TITLE}--containers`,
    ...pickFitStories([TITLE]),
  ]),
];

const options = {
  allowClip: ['[data-slot="table-scroll"]'],
  collapsedContainers: true,
};
const light = sampledMatrix().filter((c) => c.theme === "Light");
// The whole file, both directions: the sweep's 300 renders per spec.
assertFitBudget(stories.length, sampledMatrix().length + light.length);

for (const c of [
  ...fitCases("table", stories, options),
  ...fitCases("table rtl", stories, { ...options, dir: "rtl", cells: light }),
]) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
