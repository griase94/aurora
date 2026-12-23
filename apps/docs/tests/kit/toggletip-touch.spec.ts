/**
 * The Toggletip's touch target in a form, measured with a coarse pointer: the
 * overlay keeps the label row at its height and still takes a tap well outside
 * the circle, and the field under the label keeps its own area.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-overlays-toggletip--touch-target";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

for (const drawn of [false, true]) {
  test(`overlay: the row keeps its height and a tap beside the circle opens (target ${drawn ? "drawn" : "hidden"})`, async ({
    page,
  }) => {
    await page.goto(`${storyUrl(STORY)}&args=showTarget:!${drawn}`, {
      waitUntil: "load",
    });
    const row = page.getByTestId("rate-overlay-row");
    const mark = row.getByRole("button");
    const rowBox = (await row.boundingBox())!;
    const box = (await mark.boundingBox())!;
    expect(box.height).toBeCloseTo(20, 0);
    expect(rowBox.height).toBeLessThan(24);

    // 20px above the circle's centre and to its right: inside 44px, outside
    // the circle.
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    for (const [dx, dy] of [
      [0, -20],
      [20, 0],
    ] as const) {
      await page.touchscreen.tap(x + dx, y + dy);
      await expect(mark).toHaveAttribute("aria-expanded", "true");
      await page.touchscreen.tap(x, y);
      await expect(mark).toHaveAttribute("aria-expanded", "false");
    }

    // Open, the bubble starts below the target and covers no part of it.
    await page.touchscreen.tap(x, y);
    const bubble = page.locator('[data-slot="toggletip-content"]');
    await expect(bubble).toHaveCount(1);
    await expect
      .poll(async () => (await bubble.boundingBox())!.y - y)
      .toBeGreaterThanOrEqual(21.5);
    await page.touchscreen.tap(x, y);
    await expect(bubble).toHaveCount(0);

    // The field right under the label keeps every point of its own.
    const field = page.locator("#rate-overlay");
    const frame = (await field.boundingBox())!;
    const hit = await page.evaluate(
      ([px, py]) =>
        document
          .elementFromPoint(px!, py!)
          ?.closest('[data-slot="toggletip-trigger"]') !== null,
      [x, frame.y + 1],
    );
    expect(hit).toBe(false);
  });
}

test("box: the button itself is 44px, and the row grows with it", async ({
  page,
}) => {
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  const row = page.getByTestId("rate-box-row");
  const box = (await row.getByRole("button").boundingBox())!;
  expect(box.width).toBeCloseTo(44, 0);
  expect(box.height).toBeCloseTo(44, 0);
  expect((await row.boundingBox())!.height).toBeCloseTo(44, 0);
});
