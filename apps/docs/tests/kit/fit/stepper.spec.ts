/**
 * The robustness sweep for Stepper: its widths and containers, the longest
 * labels and every state, across the sampled matrix (320 px and 200 % text
 * included). The columns of text never share room, and no line runs into a mark.
 */
import { expect, test, type Page } from "@playwright/test";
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

/** Whether this browser parts words by itself: without a dictionary it does not. */
const hyphenates = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("div");
    probe.lang = "en";
    probe.style.cssText =
      "position:absolute;width:60px;hyphens:auto;overflow-wrap:normal;font-size:16px";
    probe.textContent = "representation";
    document.body.append(probe);
    const range = document.createRange();
    range.selectNodeContents(probe);
    const parts = range.getClientRects().length > 1;
    probe.remove();
    return parts;
  });

test("a short word in a description stays whole", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${TITLE}--long-labels`);
  test.skip(!(await hyphenates(page)), "no dictionary in this browser");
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

// Read from the styles, so a browser without a dictionary proves it too.
test("every text that parts words has a least length for them", async ({
  page,
}) => {
  const limits = async (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) =>
        getComputedStyle(el).getPropertyValue("hyphenate-limit-chars"),
      );
  await openStory(page, `${TITLE}--long-labels`);
  expect(await limits(".stepper-label")).toBe("10 4 4");
  expect(await limits(".stepper-status")).toBe("14 5 5");
  expect(await limits(".stepper-description")).toBe("14 5 5");
  await openStory(page, "components-status-identity-delta--overview");
  expect(await limits(".delta-period")).toBe("14 5 5");
});

test("fixed side by side on a phone, no word leaves its column", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await openStory(page, `${TITLE}--long-labels`);
  const over = await page
    .getByLabel("Jahresabschluss, immer nebeneinander")
    .evaluate((el) => {
      // Words no dictionary parts and no limit lets part.
      const words = [...el.querySelectorAll<HTMLElement>(".stepper-label")];
      for (const label of words) label.textContent = "Freigaben";
      return words.map((label) => {
        const text = document.createRange();
        text.selectNodeContents(label);
        const item = label.closest(".stepper-item")!;
        return (
          text.getBoundingClientRect().right -
          item.getBoundingClientRect().right
        );
      });
    });
  expect(over.length).toBe(4);
  for (const by of over) expect(by).toBeLessThanOrEqual(0.5);
  // There a short word parts at a syllable before it is cut anywhere; with room it stays whole.
  const label = page
    .getByLabel("Jahresabschluss, immer nebeneinander")
    .locator(".stepper-label")
    .first();
  await expect(label).toHaveCSS("hyphenate-limit-chars", "5 2 2");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(label).toHaveCSS("hyphenate-limit-chars", "10 4 4");
});
