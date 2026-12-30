/**
 * The robustness sweep for PeriodPicker: its widths, boxes, units and German
 * words across the sampled matrix, and what only a browser can show: the list
 * near the window's end, and the control in a narrow and in a wide place.
 */
import { expect, test } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const TITLE = "components-choice-periodpicker";

const stories = [
  ...new Set([
    ...pickFitStories([TITLE]),
    `${TITLE}--widths`,
    `${TITLE}--containers`,
    `${TITLE}--german`,
    `${TITLE}--status`,
  ]),
];

for (const c of fitCases("period-picker", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

for (const { unit, label, least } of [
  { unit: "month", label: "Month", least: 12 },
  { unit: "quarter", label: "Quarter", least: 4 },
  { unit: "year", label: "Year", least: 4 },
])
  test(`near the window's end the list of ${unit}s opens above, whole`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openStory(page, `${TITLE}--units`);
    const control = page.getByRole("group", { name: label, exact: true });
    // 100px left under it: room for a title and no choice.
    await control.evaluate((el) => {
      const at = el.getBoundingClientRect();
      document.body.style.paddingTop = `${window.innerHeight - 100 - at.bottom}px`;
    });
    await control.locator('[data-slot="period-picker-trigger"]').click();
    const surface = page.locator("[data-popover-content]");
    await expect(surface).toBeVisible();
    await expect
      .poll(() =>
        surface.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const seen = [
            ...el.querySelectorAll('[data-slot="period-picker-choice"]'),
          ].filter((c) => {
            const r = c.getBoundingClientRect();
            const body = c
              .closest('[data-slot="popover-body"]')!
              .getBoundingClientRect();
            return r.top >= body.top - 0.5 && r.bottom <= body.bottom + 0.5;
          });
          const trigger = document
            .querySelector(
              '[data-slot="period-picker-trigger"][aria-expanded="true"]',
            )!
            .getBoundingClientRect();
          const above = box.top >= 0 && box.bottom <= trigger.top;
          return above && seen.length;
        }),
      )
      .toBeGreaterThanOrEqual(least);
  });

test("the list has neither blank ground nor a scrollbar for a few pixels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 1000 });
  await openStory(page, `${TITLE}--units`);
  for (const label of ["Month", "Quarter"]) {
    const control = page.getByRole("group", { name: label, exact: true });
    await control.locator('[data-slot="period-picker-trigger"]').click();
    const surface = page.locator("[data-popover-content]");
    await expect(surface).toBeVisible();
    const spare = await surface.evaluate((el) => {
      const least = getComputedStyle(el).minBlockSize;
      const box = el as HTMLElement;
      box.style.minBlockSize = "0";
      const own = box.offsetHeight;
      box.style.minBlockSize = "";
      return parseFloat(least) - own;
    });
    expect(Math.abs(spare), label).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
    await expect(surface).toHaveCount(0);
  }
});

test("a list with little room has no blank ground under it", async ({
  page,
}) => {
  for (const [width, height] of [
    [390, 844],
    [744, 700],
    [1440, 500],
  ] as const) {
    await page.setViewportSize({ width, height });
    await openStory(page, `${TITLE}--list`);
    const surfaces = page.locator("[data-popover-content]");
    await expect(surfaces).toHaveCount(3);
    const blank = await surfaces.evaluateAll((els) =>
      els.map((el) => {
        const last = el.querySelector(
          '[data-slot="popover-footer"], [data-slot="popover-body"]:last-child',
        )!;
        return Math.round(
          el.getBoundingClientRect().bottom -
            last.getBoundingClientRect().bottom,
        );
      }),
    );
    for (const px of blank)
      expect(px, `${width} x ${height}`).toBeLessThanOrEqual(1);
  }
});

test("the list of years ends in the middle of a row", async ({ page }) => {
  await openStory(page, `${TITLE}--units`);
  const control = page.getByRole("group", { name: "Year", exact: true });
  for (const height of [400, 460, 500, 700, 1000]) {
    await page.setViewportSize({ width: 1024, height });
    await control.locator('[data-slot="period-picker-trigger"]').click();
    const surface = page.locator("[data-popover-content]");
    await expect(surface).toBeVisible();
    const part = await surface
      .locator('[data-slot="popover-body"]')
      .evaluate((el) => {
        el.scrollTop = 0;
        const row = el.querySelector<HTMLElement>(
          '[data-slot="period-picker-choice"]',
        )!.offsetHeight;
        return (((el as HTMLElement).clientHeight - 4) % row) / row;
      });
    expect(part, `${height}px`).toBeGreaterThan(0.4);
    expect(part, `${height}px`).toBeLessThan(0.6);
    await page.keyboard.press("Escape");
    await expect(surface).toHaveCount(0);
  }
});

for (const pointer of ["a mouse", "a finger"])
  test.describe(`with ${pointer}`, () => {
    test.use({
      hasTouch: pointer === "a finger",
      isMobile: pointer === "a finger",
    });
    test("no name breaks inside a word in a narrow card", async ({ page }) => {
      await page.setViewportSize({ width: 744, height: 1024 });
      for (const [story, name] of [
        ["widths", "Period, fill, 280"],
        ["looks", "Period, split"],
      ] as const) {
        await openStory(page, `${TITLE}--${story}`);
        const control = page.getByRole("group", { name });
        for (const width of [192, 214, 224, 230, 232, 244, 256, 264]) {
          const lines = await control.evaluate((el, w) => {
            el.style.width = `${w}px`;
            el.dataset["layout"] = "fill";
            const text = el.querySelector(".shown")!.firstChild!;
            text.textContent = "September 2026";
            const month = document.createRange();
            month.setStart(text, 0);
            month.setEnd(text, "September".length);
            return month.getClientRects().length;
          }, width);
          expect(lines, `${name}, ${width}px`).toBe(1);
        }
      }
    });
  });

test("fill ends at 30rem, and in a form with the form", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${TITLE}--widths`);
  const wide = page.getByRole("group", { name: "Period, fill, 960" });
  expect((await wide.boundingBox())!.width).toBe(480);
  // In a form it ends where the other fields end.
  await wide.evaluate((el) =>
    el.parentElement!.setAttribute("data-slot", "field-group"),
  );
  expect((await wide.boundingBox())!.width).toBe(960);
  const phone = page.getByRole("group", { name: "Period, fill, 360" });
  expect((await phone.boundingBox())!.width).toBe(360);
});

test("the upgrade note's recipe keeps the full row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${TITLE}--widths`);
  const wide = page.getByRole("group", { name: "Period, fill, 960" });
  expect((await wide.boundingBox())!.width).toBe(480);
  // As the note has it, where the upgrade command puts it.
  await page.addStyleTag({
    content: `@layer aurora.components {
      [data-slot="period-picker"][data-layout="fill"][data-slot][data-layout] { max-inline-size: 100%; }
    }`,
  });
  expect((await wide.boundingBox())!.width).toBe(960);
});

test.describe("in a sheet, on a phone", () => {
  test.use({
    viewport: { width: 390, height: 600 },
    isMobile: true,
    hasTouch: true,
  });
  test("the list of years opens at the chosen one", async ({ page }) => {
    await openStory(page, `${TITLE}--units`);
    const control = page.getByRole("group", { name: "Year", exact: true });
    const trigger = control.locator('[data-slot="period-picker-trigger"]');
    const list = page.locator('[data-slot="period-picker-grid"]');
    // The newest year stands first, so an older one is needed.
    await trigger.tap();
    await list.getByRole("button", { name: "2018" }).tap();
    await expect(list).toHaveCount(0);
    await trigger.tap();
    await expect(list).toBeVisible();
    const chosen = list.locator('[aria-current="true"]');
    await expect(chosen).toHaveCount(1);
    // A sheet puts its regions back to the top in the frames after it opens.
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          ),
        ),
    );
    await expect(chosen).toBeInViewport({ ratio: 1 });
    const { scrolled, off } = await chosen.evaluate((el) => {
      const body = el.closest('[data-slot="sheet-body"]')!;
      const view = body.getBoundingClientRect();
      const at = el.getBoundingClientRect();
      return {
        scrolled: body.scrollTop,
        off: Math.abs(at.top + at.height / 2 - (view.top + view.height / 2)),
      };
    });
    expect(scrolled).toBeGreaterThan(0);
    expect(off).toBeLessThan(1.5);
  });
});
