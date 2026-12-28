/** The robustness sweep for PeriodPicker: its widths, boxes, units and German words across the sampled matrix. */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-choice-periodpicker";

const stories = [
  ...new Set([
    ...pickFitStories([TITLE]),
    `${TITLE}--widths`,
    `${TITLE}--containers`,
    `${TITLE}--german`,
    `${TITLE}--status`,
  ]),
];

for (const c of fitCases("period-picker", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
