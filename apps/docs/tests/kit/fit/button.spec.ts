/**
 * The sample family of the robustness sweep (fit/sweep.ts): the buttons'
 * label and size stories across the sampled matrix. Button has no "Widths"
 * story yet, so two stories that carry long labels and every size stand in;
 * `pickFitStories` joins the family's own the day it gets them.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-actions-button";

const stories = [
  ...new Set([
    `${TITLE}--long-labels`,
    `${TITLE}--sizes`,
    ...pickFitStories([TITLE]),
  ]),
];

// The field frame forwards a press to its bare input (input.svelte, handleFrameDown).
const targetFrames = ["[data-slot=input]"];

for (const c of fitCases("button", stories, { targetFrames })) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
