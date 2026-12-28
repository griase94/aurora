/**
 * The robustness sweep for Stepper: its widths and containers, the longest
 * labels and every state, across the sampled matrix (320 px and 200 % text
 * included). The columns of text never share room, and no line runs into a mark.
 */
import { expect, test } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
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

// Where the browser has no dictionary for the language, nothing parts and this holds anyway.
test("a short word in a description stays whole", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${TITLE}--long-labels`);
  const description = page.locator('[data-slot="stepper-description"]').first();
  const broken = await description.evaluate((el) => {
    el.lang = "en";
    el.textContent = "We write to you if anything is unclear.";
    const word = document.createRange();
    const at = el.textContent.indexOf("anything");
    word.setStart(el.firstChild!, at);
    word.setEnd(el.firstChild!, at + "anything".length);
    const widths: number[] = [];
    for (let width = 90; width <= 300; width += 2) {
      el.style.width = `${width}px`;
      const lines = new Set(
        [...word.getClientRects()].map((r) => Math.round(r.top)),
      );
      if (lines.size > 1) widths.push(width);
    }
    return widths;
  });
  expect(broken).toEqual([]);
});
