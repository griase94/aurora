/**
 * A busy Button keeps its width. With no icon to take over from, the mark takes
 * its room from the padding on both sides; what stands beside the button must
 * not move, and the mark and the words stay inside.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const PLAYGROUND = "components-actions-button--playground";

async function measure(page: Page, args: string) {
  await page.goto(`${storyUrl(PLAYGROUND)}&args=${args}`, {
    waitUntil: "load",
  });
  const button = page.locator('[data-slot="button"]').first();
  await button.waitFor();
  await page.evaluate(() => document.fonts.ready);
  return button.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const words = document.createRange();
    const host = el.querySelector('[data-slot="button-label"]') ?? el;
    for (const n of host.childNodes)
      if (n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
        words.selectNodeContents(n);
    const text = words.getBoundingClientRect();
    const mark = el
      .querySelector('[data-slot="button-spinner"] > svg')
      ?.getBoundingClientRect();
    return {
      width: box.width,
      height: box.height,
      before: (mark ?? text).left - box.left,
      after: box.right - text.right,
      apart: mark ? text.left - mark.right : undefined,
    };
  });
}

for (const size of ["sm", "md", "lg", "xl"])
  for (const [more, said] of [
    ["", ""],
    [";done:!false;doneLabel:Gebucht", ", with a done label"],
    [
      ";done:!false;doneLabel:Gebucht-und-an-alle-verschickt",
      ", with a done label longer than its own",
    ],
  ] as const)
    test(`${size}${said}: busy is as wide as at rest`, async ({ page }) => {
      const rest = await measure(page, `size:${size};pending:!false${more}`);
      const busy = await measure(page, `size:${size};pending:!true${more}`);
      expect(busy.width).toBeCloseTo(rest.width, 1);
      expect(busy.height).toBeCloseTo(rest.height, 1);
      expect(busy.apart, "the mark stands clear of the words").toBeGreaterThan(
        3,
      );
      expect(busy.before, "inside the start edge").toBeGreaterThan(3);
      expect(busy.after, "as far from the end as from the start").toBeCloseTo(
        busy.before,
        0,
      );
    });
