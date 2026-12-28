/**
 * The robustness sweep for Stepper: its widths and containers, the longest
 * labels and every state, across the sampled matrix (320 px and 200 % text
 * included). The columns of text never share room, and no line runs into a mark.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-status-identity-stepper";

const stories = [
  ...new Set([
    `${TITLE}--long-labels`,
    `${TITLE}--states`,
    `${TITLE}--widths`,
    `${TITLE}--containers`,
    ...pickFitStories([TITLE]),
  ]),
];

const options = {
  parts: [
    '[data-slot="stepper-mark"]',
    '[data-slot="stepper-line"]',
    '[data-slot="stepper-text"]',
    '[data-slot="stepper-body"]',
  ],
};

for (const c of fitCases("stepper", stories, options)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
