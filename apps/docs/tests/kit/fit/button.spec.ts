/**
 * The sample family of the robustness sweep (fit/sweep.ts): the buttons'
 * label and size stories across the sampled matrix. Button has no "Widths"
 * story yet, so two stories that carry long labels and every size stand in;
 * `pickFitStories` joins the family's own the day it gets them.
 */
import { fitFamily, pickFitStories } from "./sweep";

const TITLE = "components-actions-button";

fitFamily("button", [
  ...new Set([
    `${TITLE}--long-labels`,
    `${TITLE}--sizes`,
    ...pickFitStories([TITLE]),
  ]),
]);
