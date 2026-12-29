/**
 * The robustness sweep for TimeField, and what only a browser can show: it
 * stands level with a date, the list opens at its time and fits the screen,
 * under a finger it is a sheet with 44 px options, and on the 12-hour clock a
 * key in the field switches the half of the day.
 */
import { devices, expect, test } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TIME = "components-fields-timefield";

const stories = [
  ...new Set([
    `${TIME}--widths`,
    `${TIME}--with-date`,
    ...pickFitStories([TIME]),
  ]),
];

for (const c of fitCases("time-field", stories, {})) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

for (const width of [390, 1440]) {
  test(`level with a date at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openStory(page, `${TIME}--with-date`);
    const frames = page.locator('[data-slot="smart-shell"]');
    await expect(frames).toHaveCount(2);
    const [day, time] = await frames.evaluateAll((els) =>
      els.map((el) => {
        const box = el.getBoundingClientRect();
        const input = getComputedStyle(el.querySelector("input")!);
        return {
          top: box.top,
          height: box.height,
          width: box.width,
          font: input.fontSize,
          cut:
            el.querySelector("input")!.scrollWidth >
            el.querySelector("input")!.clientWidth + 1,
        };
      }),
    );
    expect(Math.abs(day!.top - time!.top)).toBeLessThan(0.5);
    expect(Math.abs(day!.height - time!.height)).toBeLessThan(0.5);
    expect(Math.abs(day!.width - time!.width)).toBeLessThan(1);
    expect(time!.font).toBe(day!.font);
    expect(time!.cut).toBe(false);
  });
}

test("the list opens at the chosen time, on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${TIME}--overview`);
  await page.getByRole("button", { name: "Choose a time" }).click();
  const list = page.getByRole("listbox");
  await expect(list).toBeFocused();
  const chosen = page.getByRole("option", { selected: true });
  await expect(chosen).toBeInViewport({ ratio: 1 });
  // A mouse opened it: no ring until a key is pressed.
  await expect(chosen).toHaveAttribute("data-active", "pointer");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('[data-active="key"]')).toHaveCount(1);
  // Beside it, not a list as long as the day.
  const region = page.locator("[data-scroll-region]", { has: list });
  expect((await region.boundingBox())!.height).toBeLessThan(420);
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
});

test("capped by its width in a wide column, the time still shows whole", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${TIME}--sizes`);
  const input = page.getByLabel("Start, 10rem wide");
  await expect(input).toHaveValue("10:30 PM");
  const { frame, cut } = await input.evaluate((el: HTMLInputElement) => ({
    frame: el.closest('[data-slot="smart-shell"]')!.getBoundingClientRect()
      .width,
    cut: el.scrollWidth > el.clientWidth,
  }));
  expect(frame).toBeCloseTo(160, 0);
  expect(cut).toBe(false);
});

test("in forced colours the open list has one edge", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${TIME}--overview`);
  await page.getByRole("button", { name: "Choose a time" }).click();
  await expect(page.getByRole("listbox")).toBeFocused();
  const edges = await page
    .locator('[data-slot="popover-content"]')
    .evaluate((el) => {
      const drawn = (style: string, width: string) =>
        style !== "none" && parseFloat(width) > 0;
      const s = getComputedStyle(el);
      return [
        drawn(s.borderTopStyle, s.borderTopWidth),
        drawn(s.outlineStyle, s.outlineWidth),
      ].filter(Boolean).length;
    });
  expect(edges).toBe(1);
});

test("one press on an offered neighbour takes it", async ({ page }) => {
  await openStory(page, `${TIME}--bounds`);
  const slot = page.getByLabel("Slot");
  await slot.fill("");
  await slot.pressSequentially("0907");
  await page.keyboard.press("Tab");
  const offers = page.locator('[data-slot="time-field-offers"] button');
  await expect(offers).toHaveCount(2);
  await offers.last().click();
  await expect(slot).toHaveValue(/9:15/);
  await expect(slot).toHaveAttribute("aria-invalid", "false");
});

test.describe("under a finger", () => {
  const { viewport, isMobile, hasTouch } = devices["Pixel 7"];
  test.use({ viewport, isMobile, hasTouch });

  test("the list is a sheet with options a finger hits", async ({ page }) => {
    await openStory(page, `${TIME}--overview`);
    await page.getByRole("button", { name: "Choose a time" }).tap();
    const chosen = page.getByRole("option", { selected: true });
    await expect(chosen).toBeInViewport();
    expect((await chosen.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.getByRole("option").first().scrollIntoViewIfNeeded();
    await page.getByRole("option").first().tap();
    await expect(page.getByRole("listbox")).toHaveCount(0);
    // The keyboard stays away: the time is whole.
    await expect(page.getByLabel("Start")).not.toBeFocused();
  });

  test("a width caps nothing on a phone, so the clock stays", async ({
    page,
  }) => {
    await openStory(page, `${TIME}--sizes`);
    await page.getByLabel("Start, 10rem wide").tap();
    const field = page.locator('[data-slot="time-field"]', {
      has: page.getByLabel("Start, 10rem wide"),
    });
    await expect(
      field.locator('[data-slot="time-field-period"]'),
    ).toBeVisible();
    await expect(
      field.locator('[data-slot="time-field-trigger"]'),
    ).toBeVisible();
  });

  test("a key in the field switches AM and PM", async ({ page }) => {
    await openStory(page, `${TIME}--twelve-hours`);
    const opens = page.getByLabel("Opens");
    expect(await opens.getAttribute("inputmode")).toBe("numeric");
    await opens.tap();
    const half = page.locator('[data-slot="time-field-period"]');
    expect((await half.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await half.tap();
    await expect(opens).toHaveValue("9:30 PM");
    await expect(opens).toBeFocused();
  });
});
