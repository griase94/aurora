/**
 * PeriodPicker keeps its size: every label of the year lies unseen under the
 * shown one, so the step on stays under the pointer from May to September, in
 * German, with a status that comes and goes, in both layouts, in a box of 320
 * and with text twice as large. Only a browser with the real font can show it.
 */
import { expect, test } from "@playwright/test";
import { openStory } from "./_helpers/open-story";

const PAGE = "components-choice-periodpicker";

for (const width of [320, 1440])
  for (const text of [100, 200])
    test(`the control keeps its size from May to September at ${width}, text ${text}%`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await openStory(page, `${PAGE}--steady-width`);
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
  await openStory(page, `${PAGE}--units`);
  await page
    .locator('[data-unit="year"] [data-slot="period-picker-trigger"]')
    .click();
  const chosen = page.locator(
    '[data-slot="period-picker-choice"][data-selected]',
  );
  await expect(chosen).toBeFocused();
  await expect(chosen).toBeInViewport({ ratio: 1 });
});

test("the steps stand at the ends, and the chevron 6px after the name and its status", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 844 });
  await openStory(page, `${PAGE}--status`);
  await page.locator('[data-slot="period-picker"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  const drawn = await page
    .locator('[data-slot="period-picker"]')
    .evaluateAll((pickers) =>
      pickers.map((picker) => {
        const box = (selector: string) =>
          picker.querySelector(selector)!.getBoundingClientRect();
        const frame = picker.getBoundingClientRect();
        const trigger = box('[data-slot="period-picker-trigger"]');
        const label = box('[data-slot="period-picker-label"]');
        const mark = box(".open-mark");
        const last =
          picker.querySelector(".open-mark")!.previousElementSibling!;
        return {
          stretched: frame.width >= picker.parentElement!.clientWidth,
          fill: picker.getAttribute("data-layout") === "fill",
          start: box('[data-slot="period-picker-previous"]').left - frame.left,
          end: frame.right - box('[data-slot="period-picker-next"]').right,
          gap: mark.left - last.getBoundingClientRect().right,
          offCentre:
            (label.left + mark.right) / 2 - (trigger.left + trigger.right) / 2,
        };
      }),
    );
  expect(drawn.length).toBeGreaterThan(3);
  for (const picker of drawn) {
    expect(picker.stretched).toBe(picker.fill);
    expect(picker.start).toBeCloseTo(3, 0);
    expect(picker.end).toBeCloseTo(3, 0);
    expect(picker.gap).toBeCloseTo(6, 0);
    expect(Math.abs(picker.offCentre)).toBeLessThanOrEqual(1);
  }
});

for (const way of ["a step", "a choice in the list"])
  test(`${way} that is a link keeps the old period when the person stays on the page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 844 });
    await openStory(page, `${PAGE}--links`);
    const label = page.locator('[data-slot="period-picker-trigger"]').first();
    await expect(label).toHaveAttribute("aria-label", /^March 2026/);
    await page.evaluate(() => {
      // The story's router never sees the click, so the browser follows the link.
      document.body.addEventListener("click", (e) => e.stopPropagation());
      window.addEventListener("beforeunload", (e) => e.preventDefault());
    });
    const asked = page.waitForEvent("dialog");
    // The click waits for the dialog, and the dialog for its answer.
    const click =
      way === "a step"
        ? page.locator('[data-slot="period-picker-next"]').first().click()
        : label
            .click()
            .then(() => page.locator('[data-period="2026-04"]').click());
    const dialog = await asked;
    expect(dialog.type()).toBe("beforeunload");
    await dialog.dismiss();
    await click;
    await expect(label).toHaveAttribute("aria-label", /^March 2026/);
    // It stays so: nothing sets the asked one again.
    await page.waitForTimeout(300);
    await expect(label).toHaveAttribute("aria-label", /^March 2026/);
  });
