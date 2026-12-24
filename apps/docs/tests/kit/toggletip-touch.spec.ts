/**
 * The Toggletip's touch target in a form, measured with a coarse pointer: the
 * overlay keeps the label row at its height and still takes a tap well outside
 * the circle, and the field under the label keeps its own area.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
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

    // Open, the bubble ends above the target and covers no part of it; its tip
    // reaches down to the circle and lets a tap through.
    await page.touchscreen.tap(x, y);
    const bubble = page.locator('[data-slot="toggletip-content"]');
    await expect(bubble).toHaveCount(1);
    await expect(bubble).toHaveAttribute("data-side", "top");
    await expect
      .poll(async () => {
        const b = (await bubble.boundingBox())!;
        return y - (b.y + b.height);
      })
      .toBeGreaterThanOrEqual(21.5);
    const tip = (await page
      .locator('[data-slot="toggletip-pointer"]')
      .boundingBox())!;
    expect(Math.abs(tip.x + tip.width / 2 - x)).toBeLessThan(1);
    expect(box.y - (tip.y + tip.height)).toBeLessThan(6);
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
  // Open, only the circle fills: a corner of the 44px box stays the ground.
  await row.getByRole("button").tap();
  const painted = await row
    .getByRole("button")
    .evaluate((el) => [
      getComputedStyle(el).backgroundColor,
      getComputedStyle(el, "::before").inlineSize,
    ]);
  expect(painted).toEqual(["rgba(0, 0, 0, 0)", "20px"]);

  // The bubble covers no part of the box, and its tip still reaches the circle.
  const circleTop = box.y + (box.height - 20) / 2;
  const tip = page.locator('[data-slot="toggletip-pointer"]');
  await expect(tip).toBeVisible();
  await expect
    .poll(async () => {
      const t = (await tip.boundingBox())!;
      return circleTop - (t.y + t.height);
    })
    .toBeLessThan(6);
  const bubble = (await page
    .locator('[data-slot="toggletip-content"]')
    .boundingBox())!;
  expect(bubble.y + bubble.height).toBeLessThanOrEqual(box.y + 0.5);
});

test("in a field's trailing slot the mark lines up with the text's inset", async ({
  page,
}) => {
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  const mark = (await page
    .locator('[data-slot="toggletip-trigger"]')
    .last()
    .boundingBox())!;
  const field = (await page
    .locator('[data-slot="input"]')
    .last()
    .boundingBox())!;
  const inset = field.x + field.width - (mark.x + mark.width);
  expect(inset).toBeGreaterThanOrEqual(10);
  expect(inset).toBeLessThanOrEqual(16);
});

test("at the window's edge the tip still stands on the mark", async ({
  page,
}) => {
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  // The mark at the end of a field: the bubble stops at the window's gutter
  // and can no longer centre its tip.
  const mark = page.locator('[data-slot="toggletip-trigger"]').last();
  await mark.tap();
  const tip = page.locator('[data-slot="toggletip-pointer"]');
  await expect(tip).toBeVisible();
  const box = (await mark.boundingBox())!;
  await expect
    .poll(async () => {
      const t = (await tip.boundingBox())!;
      return Math.abs(t.x + t.width / 2 - (box.x + box.width / 2));
    })
    .toBeLessThan(box.width / 2);
});

/**
 * A tap as long as a finger's. Playwright's own lifts at once, and bits-ui
 * begins to wait for the click of an outside tap 10ms after the finger is down.
 */
async function fingerTap(page: Page, target: Locator) {
  const box = (await target.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
  });
  await page.waitForTimeout(80);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

test("a tap on a field closes the bubble and leaves focus in the field", async ({
  page,
}) => {
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  const mark = page.locator('[data-slot="toggletip-trigger"]').first();
  const field = page.locator("#rate-trailing");
  await mark.tap();
  await expect(mark).toHaveAttribute("aria-expanded", "true");
  // The bubble hears a tap elsewhere once it has arrived; nobody is faster.
  await page.waitForTimeout(400);
  await fingerTap(page, field);
  await expect(page.locator('[data-slot="toggletip-content"]')).toHaveCount(0);
  await expect(field).toBeFocused();
});
