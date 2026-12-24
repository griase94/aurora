/**
 * The robustness sweep for Card: its "Widths" and "Containers" stories, every
 * kind of aside, the link cards and the long German words across the sampled
 * matrix (from 320 px, up to 200 % text, a fine and a coarse pointer).
 */
import { test } from "@playwright/test";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-data-display-card";

const stories = [
  ...new Set([
    `${TITLE}--widths`,
    `${TITLE}--containers`,
    `${TITLE}--aside`,
    `${TITLE}--link-cards`,
    `${TITLE}--long-german`,
    ...pickFitStories([TITLE]),
  ]),
];

for (const c of fitCases("card", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
