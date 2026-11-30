/**
 * The smart fields reflow (WCAG 1.4.4 / 1.4.10, app#539): at 320px
 * with 200 % text, and at 390px with 200 % text, no smart-field sheet scrolls
 * the page sideways. The enlarged text is set before the page renders (as a
 * reader's zoom is), so the fields measure their chips and lines in it.
 *
 * Runs in the desktop `chromium` project with its own viewports.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORIES = [
  "components-fields-smartfield--states-sheet",
  "components-fields-smartfield--moments",
  "components-fields-emailfield--states-sheet",
  "components-fields-emailfield--moments",
  "components-fields-ibanfield--states-sheet",
  "components-fields-ibanfield--moments",
  "components-fields-moneyfield--states-sheet",
  "components-fields-moneyfield--moments",
  "components-fields-postcodecity--state-matrix",
  "components-fields-postcodecity--moments",
  "components-fields-datefield--smart-states",
  "components-fields-datefield--smart-moments",
  "components-fields-datefield--pair-fit",
];

for (const [width, size] of [
  [320, "200%"],
  [390, "200%"],
  [320, "100%"],
] as const) {
  for (const id of STORIES) {
    test(`${id} reflows at ${width}px, ${size} text`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript((fs) => {
        document.addEventListener("DOMContentLoaded", () => {
          const st = document.createElement("style");
          st.textContent = `html { font-size: ${fs} !important; }`;
          document.head.append(st);
        });
      }, size);
      await page.goto(storyUrl(id), {
        waitUntil: "load",
      });
      await page.waitForSelector("#storybook-root > *");
      await page.evaluate(() => document.fonts.ready);
      // The stills type, settle and measure their chips over a few frames:
      // wait for every still to say it is done and for the motion to end,
      // never a fixed pause.
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll("[data-smart-still]")].every((el) =>
            el.hasAttribute("data-still-done"),
          ) &&
          document
            .getAnimations()
            .every(
              (a) =>
                a.playState !== "running" ||
                a.effect?.getTiming().iterations === Infinity,
            ),
        undefined,
        { timeout: 8000, polling: 100 },
      );
      // One more frame for a ResizeObserver-driven fit to land.
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      const over = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(over, "page overflow in px").toBeLessThanOrEqual(0);
    });
  }
}
