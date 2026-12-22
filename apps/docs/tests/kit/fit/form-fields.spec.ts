/**
 * The form fields across the sweep's matrix (fit/sweep.ts): Input, Textarea
 * and Label. None has a "Widths" story yet, so the stories that carry every
 * state and every input type stand in; `pickFitStories` joins the families'
 * own the day they get them.
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLES = [
  "components-fields-input",
  "components-fields-textarea",
  "components-fields-label",
];

const stories = [
  ...new Set([
    `${TITLES[0]}--states`,
    `${TITLES[0]}--all-variants`,
    `${TITLES[1]}--states`,
    `${TITLES[2]}--states`,
    ...pickFitStories(TITLES),
  ]),
];

// The field frame forwards a press to its bare input (input.svelte, handleFrameDown).
const targetFrames = ["[data-slot=input]"];

for (const c of fitCases("form-fields", stories, { targetFrames })) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
