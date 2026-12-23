/**
 * Where a toast stands: right beside the page column on a window much wider
 * than the page, in the window's corner otherwise, and above a docked
 * SelectionBar. Measured, because the unit tests have no layout.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-feedback-toast--beside-the-page";

async function raise(page: Page, anchor: "page" | "window") {
  await page.goto(`${storyUrl(STORY)}&args=anchor:${anchor}`, {
    waitUntil: "load",
  });
  await page.getByRole("button", { name: "Remove Lia Bruun" }).click();
  const toast = page.locator("[data-sonner-toast]");
  await expect(toast).toBeVisible();
  const column = (await page
    .locator('[data-slot="page-shell-column"]')
    .boundingBox())!;
  return { toast, end: column.x + column.width };
}

test.describe("on a 3440px window", () => {
  test.use({ viewport: { width: 3440, height: 1440 } });

  test("the toast starts where the page column ends", async ({ page }) => {
    const { toast, end } = await raise(page, "page");
    await expect
      .poll(async () => Math.abs((await toast.boundingBox())!.x - end))
      .toBeLessThanOrEqual(1);
    // It leaves from there, too.
    const from = (await toast.boundingBox())!.x;
    await page.getByRole("button", { name: "Undo" }).click();
    const leaving = page.locator('[data-sonner-toast][data-removed="true"]');
    if (await leaving.count())
      expect((await leaving.boundingBox())!.x).toBeCloseTo(from, 0);
  });

  test("anchor=window keeps the corner", async ({ page }) => {
    const { toast } = await raise(page, "window");
    const box = (await toast.boundingBox())!;
    expect(3440 - (box.x + box.width)).toBeCloseTo(24, 0);
  });

  test("the stack follows the window while a toast shows", async ({ page }) => {
    const { toast } = await raise(page, "page");
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect
      .poll(async () => {
        const box = (await toast.boundingBox())!;
        return Math.round(1440 - (box.x + box.width));
      })
      .toBe(24);
  });
});

test("a docked selection bar lifts the stack by its height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { toast } = await raise(page, "page");
  const bottom = async () => {
    const box = (await toast.boundingBox())!;
    return Math.round(800 - (box.y + box.height));
  };
  await expect.poll(bottom).toBe(16);
  // What a docked SelectionBar publishes on the document root.
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--au-selection-bar-dock-h",
      "72px",
    ),
  );
  await expect.poll(bottom).toBe(88);
});
