/**
 * PeriodPicker keeps its size: every label of the year lies unseen under the
 * shown one, so the step on stays under the pointer from May to September, in
 * German, with a status that comes and goes, in both layouts, in a box of 320
 * and with text twice as large. Only a browser with the real font can show it.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const PAGE = "components-choice-periodpicker";

for (const width of [320, 1440])
  for (const text of [100, 200])
    test(`the control keeps its size from May to September at ${width}, text ${text}%`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(storyUrl(`${PAGE}--steady-width`), { waitUntil: "load" });
      await page
        .locator('[data-case="fit"] [data-slot="period-picker"]')
        .waitFor();
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = `${size}%`;
      }, text);
      await page.evaluate(() => document.fonts.ready);

      for (const name of ["fit", "fill", "container"]) {
        const picker = page.locator(
          `[data-case="${name}"] [data-slot="period-picker"]`,
        );
        const next = picker.locator('[data-slot="period-picker-next"]');
        const label = picker.locator('[data-slot="period-picker-trigger"]');
        await picker.scrollIntoViewIfNeeded();
        const boxes = [];
        for (const month of ["Mai", "Juni", "Juli", "August", "September"]) {
          await expect(label).toHaveAttribute(
            "aria-label",
            new RegExp(`^${month} 2026`),
          );
          boxes.push({
            picker: await picker.boundingBox(),
            next: await next.boundingBox(),
          });
          await next.click();
        }
        for (const box of boxes) expect(box, name).toEqual(boxes[0]);
        const box = boxes[0]!.picker!;
        expect(box.x + box.width, name).toBeLessThanOrEqual(width);
      }
    });

test("the list of years opens with the chosen one in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(storyUrl(`${PAGE}--units`), { waitUntil: "load" });
  await page
    .locator('[data-unit="year"] [data-slot="period-picker-trigger"]')
    .click();
  const chosen = page.locator(
    '[data-slot="period-picker-choice"][data-selected]',
  );
  await expect(chosen).toBeFocused();
  await expect(chosen).toBeInViewport({ ratio: 1 });
});
