/**
 * Keyboard focus inside the anchored overlays: a menu
 * item reached with the arrow keys wears the one focus ring, inset over
 * the highlight well, because the well alone measures 1.1:1 on the menu.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

/** Press Tab until the active element matches `selector`; fails after 30. */
async function tabTo(page: Page, selector: string) {
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const hit = await page.evaluate(
      (sel) => document.activeElement?.matches(sel) ?? false,
      selector,
    );
    if (hit) return;
  }
  throw new Error(`Tab never reached ${selector}`);
}

test("a menu item reached by keyboard wears the focus ring, not only the well", async ({
  page,
}) => {
  // The well alone measures 1.1:1 against the menu.
  await page.goto(storyUrl("components-overlays-rowactionsmenu--playground"), {
    waitUntil: "load",
  });
  await tabTo(page, '[data-slot="row-actions-trigger"]');
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(200);
  const ring = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const cs = getComputedStyle(el);
    return {
      slot: el.getAttribute("data-slot"),
      style: cs.outlineStyle,
      width: Number.parseFloat(cs.outlineWidth),
      color: cs.outlineColor,
    };
  });
  expect(ring.slot).toBe("dropdown-menu-item");
  expect(ring.style).toBe("solid");
  expect(ring.width).toBe(2);
  expect(ring.color).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
});

test("a dialog's X reached by keyboard wears the one focus ring", async ({
  page,
}) => {
  await page.goto(storyUrl("components-overlays-dialog--playground"), {
    waitUntil: "load",
  });
  await page.getByRole("button", { name: "Create customer" }).click();
  await page.locator('[data-slot="dialog-content"]').waitFor();
  // Shift+Tab walks back from the first field to the X, the way a keyboard does.
  for (
    let i = 0;
    i < 4 &&
    !(await page.evaluate(() =>
      document.activeElement?.matches('[data-overlay-close="dialog"]'),
    ));
    i++
  )
    await page.keyboard.press("Shift+Tab");
  const ring = await page.evaluate(() => {
    const cs = getComputedStyle(document.activeElement as HTMLElement);
    return {
      style: cs.outlineStyle,
      width: Number.parseFloat(cs.outlineWidth),
    };
  });
  expect(ring.style).toBe("solid");
  expect(ring.width).toBeGreaterThanOrEqual(2);
});
