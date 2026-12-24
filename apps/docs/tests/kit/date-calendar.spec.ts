/**
 * The days of DateField's calendar under a mouse. After a click the pointer
 * still rests on the day that was chosen: it keeps its fill and its figure
 * stays readable, while every other day answers with the hover's ground.
 */
import { expect, test, type Locator } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const colours = (day: Locator) =>
  day.evaluate((el) => {
    const { backgroundColor, color } = getComputedStyle(el);
    return { backgroundColor, color };
  });

for (const theme of ["Light", "Dark"])
  test(`the chosen day keeps its colours under the mouse (${theme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(
      `${storyUrl("components-fields-datefield--phone-sheet")}&globals=theme:${theme}`,
      { waitUntil: "load" },
    );
    const chosen = page.locator(
      '[data-testid^="date-calendar-day-"][data-selected]',
    );
    const other = page
      .locator(
        '[data-testid^="date-calendar-day-"]:not([data-selected], [data-unavailable], [data-outside-month])',
      )
      .first();
    await chosen.waitFor();
    const rest = { chosen: await colours(chosen), other: await colours(other) };
    await other.hover();
    await expect.poll(() => colours(other)).not.toEqual(rest.other);
    await chosen.hover();
    // The other day is back at rest, so the hover has moved on.
    await expect.poll(() => colours(other)).toEqual(rest.other);
    expect(await colours(chosen)).toEqual(rest.chosen);
  });
