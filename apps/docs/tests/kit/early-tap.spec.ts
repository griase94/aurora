/**
 * A tap beside an open surface closes it, however short the finger is down:
 * the click may come before bits-ui listens for it. Six openings each, since
 * who comes first is a race; without `overlay/early-tap.ts` most of them lose.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ hasTouch: true, isMobile: true });

for (const { name, id, surface, width, at } of [
  {
    name: "Dialog",
    id: "components-overlays-dialog--playground",
    surface: '[data-slot="dialog-content"]',
    width: 390,
    at: [195, 40],
  },
  {
    name: "Popover",
    id: "components-overlays-popover--playground",
    surface: "[data-popover-content]",
    width: 820,
    at: [600, 900],
  },
] as const)
  test(`${name}: the shortest tap beside it closes it`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1180 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(storyUrl(id), { waitUntil: "load" });
    const opened = page.locator(surface);
    for (let round = 0; round < 6; round++) {
      await page.locator("#storybook-root button").first().tap();
      await expect(opened).toHaveCount(1);
      // The rest of the tap that opened it counts for nothing for a second.
      await page.waitForTimeout(1100);
      await page.touchscreen.tap(at[0], at[1]);
      await expect(opened).toHaveCount(0);
    }
  });
