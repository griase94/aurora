/**
 * The robustness sweep for Field and Fieldset: each page's "Widths" and
 * "Containers" stories (found by `pickFitStories`) across the sampled matrix.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLES = ["components-fields-field", "components-fields-fieldset"];

const stories = [
  ...new Set([
    "components-fields-field--widths",
    "components-fields-field--containers",
    "components-fields-fieldset--widths",
    ...pickFitStories(TITLES),
  ]),
];

// A bare input forwards a press to its field frame, so the frame is the target.
const targetFrames = ["[data-slot=input]"];

for (const c of fitCases("field", stories, { targetFrames })) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
