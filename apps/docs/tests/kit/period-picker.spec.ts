/**
 * PeriodPicker keeps its width: every label of the year lies unseen under the
 * shown one, so the step on stays under the pointer from May to September.
 * Only a browser with the real font can show it.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-choice-periodpicker--steady-width";

for (const width of [320, 1440]) {
  test(`the control keeps its width from May to September at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(storyUrl(STORY), { waitUntil: "load" });
    const picker = page.locator('[data-slot="period-picker"]').first();
    await picker.waitFor();
    await page.evaluate(() => document.fonts.ready);

    const boxes = [];
    for (let i = 0; i < 5; i++) {
      boxes.push(await picker.boundingBox());
      await picker.locator('[data-slot="period-picker-next"]').click();
    }
    for (const box of boxes) expect(box).toEqual(boxes[0]);
    expect(boxes[0]!.x + boxes[0]!.width).toBeLessThanOrEqual(width);
  });
}
