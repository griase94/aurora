/**
 * The chosen day of DateField's calendar where two of its marks meet: chosen
 * and out of bounds, chosen and in the neighbouring month, and any day under
 * the mouse in High Contrast. The calendar puts both attributes on such a day;
 * here the second one is added to a drawn day, so only the styles are asked.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const look = (day: Locator) =>
  day.evaluate((el) => {
    const { backgroundColor, color, borderTopColor } = getComputedStyle(el);
    return { backgroundColor, color, borderTopColor };
  });

const DAY = '[data-testid^="date-calendar-day-"]';

async function openCalendar(page: Page, theme: "Light" | "Dark" = "Light") {
  await page.goto(storyUrl("components-fields-datefield--phone-sheet", theme), {
    waitUntil: "load",
  });
  // Colours change in a transition; these tests read where it ends.
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  const chosen = page.locator(`${DAY}[data-selected]`);
  await chosen.waitFor();
  return chosen;
}

for (const theme of ["Light", "Dark"] as const) {
  test(`a chosen day out of bounds keeps its figure (${theme})`, async ({
    page,
  }) => {
    const chosen = await openCalendar(page, theme);
    const rest = await look(chosen);
    await chosen.evaluate((el) => el.setAttribute("data-unavailable", ""));
    expect(await look(chosen)).toEqual(rest);
  });

  test(`a chosen day of the neighbouring month is as quiet as its neighbours (${theme})`, async ({
    page,
  }) => {
    const chosen = await openCalendar(page, theme);
    const outside = await look(
      page.locator(`${DAY}[data-outside-month]`).first(),
    );
    await chosen.evaluate((el) => el.setAttribute("data-outside-month", ""));
    expect(await look(chosen)).toEqual(outside);
  });
}

test("in High Contrast a day under the mouse keeps the system's ground, the chosen one its own pair", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  const chosen = await openCalendar(page);
  const other = page
    .locator(
      `${DAY}:not([data-selected], [data-unavailable], [data-outside-month], [data-cal-today])`,
    )
    .first();
  const rest = { chosen: await look(chosen), other: await look(other) };
  await other.hover();
  const under = await look(other);
  expect(under.backgroundColor).toBe(rest.other.backgroundColor);
  expect(under.color).toBe(rest.other.color);
  expect(under.borderTopColor).not.toBe(rest.other.borderTopColor);
  await chosen.hover();
  expect(await look(chosen)).toEqual(rest.chosen);
  await chosen.evaluate((el) => el.setAttribute("data-unavailable", ""));
  expect(await look(chosen)).toEqual(rest.chosen);
});
