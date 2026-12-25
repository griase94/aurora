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

// The press target of a row that opens lies over the whole row and is cut by the
// list on purpose (EntityRow); it is not the card's.
const options = { allowClip: ['[data-slot="entity-list"]'] };

for (const c of fitCases("card", stories, options)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}
