/**
 * One pitch for every field of a form: the way from a field's frame to the
 * next label is the same whatever the fields say, and what a field says while
 * someone types moves nothing. Only a layout can prove it.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-fields-fieldgroup--form-rhythm";
const GROUP = '[data-slot="field-group"]';

async function open(page: Page, args: string) {
  await page.goto(`${storyUrl(STORY)}&args=${args}`, { waitUntil: "load" });
  await page.locator(GROUP).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Frame to next label, px, for every field that has one below it. */
const pitches = (page: Page) =>
  page.evaluate((sel) => {
    const fields = [...document.querySelectorAll<HTMLElement>(sel)].map((g) => {
      const label = g.querySelector("label")!;
      const control = document.getElementById(label.htmlFor)!;
      const frame =
        control.closest<HTMLElement>(
          '[data-slot="smart-shell"], [data-slot="input"], [data-slot="textarea"]',
        ) ?? control;
      const row = (label.parentElement ?? label).getBoundingClientRect();
      return {
        left: row.left,
        top: row.top,
        bottom: frame.getBoundingClientRect().bottom,
      };
    });
    return fields.flatMap((f) => {
      const below = fields.filter(
        (n) => n.top > f.bottom && Math.abs(n.left - f.left) < 1,
      );
      return below.length
        ? [Math.min(...below.map((n) => n.top)) - f.bottom]
        : [];
    });
  }, GROUP);

const tops = (page: Page) =>
  page
    .locator(GROUP)
    .evaluateAll((els) =>
      els.map((e) => Math.round(e.getBoundingClientRect().top * 10) / 10),
    );

test("quick picks under a date keep a full gap to the next label", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl("components-fields-datefield--quick-picks"), {
    waitUntil: "load",
  });
  const picks = page.locator('[data-slot="date-field-quick"]').first();
  await picks.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const gap = await picks.evaluate((row) => {
    const bottom = Math.max(
      ...[...row.querySelectorAll("button")].map(
        (b) => b.getBoundingClientRect().bottom,
      ),
    );
    const below = [...document.querySelectorAll("label")]
      .map((l) => l.getBoundingClientRect().top)
      .filter((top) => top > bottom);
    return Math.min(...below) - bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(12);
});

for (const width of [390, 1440]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 1000 } });

    for (const [rhythm, px] of [
      ["regular", 32],
      ["roomy", 40],
    ] as const) {
      test(`${rhythm}: ${px} px under every field, whatever it says`, async ({
        page,
      }) => {
        for (const says of ["nothing", "hints", "errors"]) {
          await open(page, `formRhythm:${rhythm};says:${says}`);
          const all = await pitches(page);
          expect(all.length).toBeGreaterThan(3);
          for (const p of all)
            expect(
              Math.abs(p - px),
              `${says}: ${all.join(", ")}`,
            ).toBeLessThanOrEqual(1);
        }
      });
    }

    test("tight: 16 px where a field is silent", async ({ page }) => {
      await open(page, "formRhythm:tight;says:nothing");
      for (const p of await pitches(page))
        expect(Math.abs(p - 16)).toBeLessThanOrEqual(1);
    });

    test("regular: a question that comes while someone types moves nothing", async ({
      page,
    }) => {
      await open(page, "formRhythm:regular;says:nothing");
      const before = await tops(page);
      const mail = page
        .locator(GROUP)
        .nth(1)
        .locator("input:not([type=hidden])")
        .first();
      await mail.click();
      await mail.pressSequentially("max@gmial.com", { delay: 20 });
      await mail.press("Tab");
      const chip = page
        .locator(GROUP)
        .nth(1)
        .locator("[data-smart-line] [data-smart-chip]")
        .first();
      await expect(chip).toBeVisible();
      expect(await tops(page)).toEqual(before);
      // The chip keeps clear of the next label.
      const chipBox = (await chip.boundingBox())!;
      const label = (await page
        .locator(GROUP)
        .nth(2)
        .locator("label")
        .boundingBox())!;
      expect(label.y - (chipBox.y + chipBox.height)).toBeGreaterThanOrEqual(2);
    });
  });
}
