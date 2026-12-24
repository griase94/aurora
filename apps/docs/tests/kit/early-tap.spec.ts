/**
 * A tap beside an open surface closes it, however short the finger is down:
 * the click may come before bits-ui listens for it. Six openings each, since
 * who comes first is a race; without `overlay/early-tap.ts` most of them lose.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ hasTouch: true, isMobile: true });

const SURFACES = [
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
] as const;

for (const { name, id, surface, width, at } of SURFACES)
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

for (const { name, id, surface, width } of SURFACES)
  test(`${name}: a control in it keeps its click after a scroll that began beside it`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(storyUrl(id), { waitUntil: "load" });
    await page.locator("#storybook-root button").first().tap();
    await expect(page.locator(surface)).toHaveCount(1);
    await page.waitForTimeout(1100);
    const on = await page.locator(surface).evaluate(async (node) => {
      const box = document.createElement("input");
      box.type = "checkbox";
      node.append(box);
      const touch = (el: Element, clientX: number, clientY: number) =>
        el.dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: true,
            pointerType: "touch",
            clientX,
            clientY,
          }),
        );
      // No click follows a scroll, so bits-ui goes on waiting for one.
      touch(document.body, innerWidth - 2, 2);
      await new Promise((done) => setTimeout(done, 40));
      const { x, y } = box.getBoundingClientRect();
      touch(box, x + 2, y + 2);
      box.click();
      return box.checked;
    });
    expect(on).toBe(true);
    await expect(page.locator(surface)).toHaveCount(1);
  });

test("Popover: a mouse press on a control that cancels its own press closes it", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(storyUrl("components-overlays-popover--playground"), {
    waitUntil: "load",
  });
  // As the trigger of a menu or a Select does.
  await page.evaluate(() => {
    const other = document.createElement("button");
    other.id = "other";
    other.style.cssText =
      "position:fixed;inset:auto auto 8px 8px;inline-size:120px;block-size:40px";
    other.addEventListener("pointerdown", (e) => e.preventDefault());
    document.body.append(other);
  });
  await page.locator("#storybook-root button").first().click();
  await expect(page.locator("[data-popover-content]")).toHaveCount(1);
  await page.locator("#other").click();
  await expect(page.locator("[data-popover-content]")).toHaveCount(0);
  expect(errors).toEqual([]);
});
