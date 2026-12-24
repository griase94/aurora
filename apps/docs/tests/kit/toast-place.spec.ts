/**
 * Where a toast stands: right beside the page column on a window much wider
 * than the page, in the window's corner otherwise, above a docked
 * SelectionBar, and clear of an open modal's act. Measured, because the unit
 * tests have no layout.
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
    // It leaves from there, too: its place is read in the moment it goes.
    const from = (await toast.boundingBox())!.x;
    await toast.evaluate((el) => {
      const seen = window as unknown as { leftAt?: number };
      new MutationObserver((_, observer) => {
        if (el.getAttribute("data-removed") !== "true") return;
        observer.disconnect();
        seen.leftAt = el.getBoundingClientRect().x;
      }).observe(el, { attributes: true, attributeFilter: ["data-removed"] });
    });
    await page.getByRole("button", { name: "Undo" }).click();
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { leftAt?: number }).leftAt),
      )
      .toBeDefined();
    const left = await page.evaluate(
      () => (window as unknown as { leftAt: number }).leftAt,
    );
    expect(Math.abs(left - from)).toBeLessThanOrEqual(1);
  });

  test("the stack follows a column that moves without changing its width", async ({
    page,
  }) => {
    const { toast, end } = await raise(page, "page");
    await expect
      .poll(async () => Math.abs((await toast.boundingBox())!.x - end))
      .toBeLessThanOrEqual(1);
    // What a sidebar does when it opens: the box around the page gives up room
    // at its start, and the frame, which fills it, gets narrower.
    await page.locator("[data-page-shell]").evaluate((el) => {
      el.parentElement!.style.paddingInlineStart = "300px";
    });
    const column = page.locator('[data-slot="page-shell-column"]');
    await expect
      .poll(async () => {
        const box = (await column.boundingBox())!;
        const now = box.x + box.width;
        const x = (await toast.boundingBox())!.x;
        return now - end > 50 && Math.abs(x - now) <= 1;
      })
      .toBe(true);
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

test.describe("while a modal is open", () => {
  const OVER_MODAL = "components-feedback-toast--over-modal";

  async function openWithToast(
    page: Page,
    surface: "dialog" | "sheet",
    width: number,
  ) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`${storyUrl(OVER_MODAL)}&args=surface:${surface}`, {
      waitUntil: "load",
    });
    await page.getByRole("button", { name: "Edit member" }).click();
    const toast = page.locator("[data-sonner-toast]");
    await expect(toast).toBeVisible();
    return { toast, modal: page.locator(`[data-slot="${surface}-content"]`) };
  }
  /** How far the toast's foot, or its far side, stands from the given line. */
  const settled = async (read: () => Promise<number>) => {
    let last = Number.NaN;
    await expect
      .poll(async () => {
        const now = await read();
        const still = now === last;
        last = now;
        return still;
      })
      .toBe(true);
    return last;
  };

  test("the toast stands on a docked dialog and drops back when it closes", async ({
    page,
  }) => {
    const { toast, modal } = await openWithToast(page, "dialog", 390);
    const gap = await settled(async () => {
      const [t, m] = [
        (await toast.boundingBox())!,
        (await modal.boundingBox())!,
      ];
      return Math.round(m.y - (t.y + t.height));
    });
    expect(gap).toBe(16);
    await page.getByRole("button", { name: "Done" }).click();
    await expect(modal).toHaveCount(0);
    await expect
      .poll(async () => {
        const t = (await toast.boundingBox())!;
        return Math.round(844 - (t.y + t.height));
      })
      .toBe(16);
  });

  test("on a phone the toast stands above a side sheet's footer", async ({
    page,
  }) => {
    const { toast, modal } = await openWithToast(page, "sheet", 390);
    const footer = modal.locator('[data-slot="sheet-footer"]');
    const gap = await settled(async () => {
      const [t, f] = [
        (await toast.boundingBox())!,
        (await footer.boundingBox())!,
      ];
      return Math.round(f.y - (t.y + t.height));
    });
    expect(gap).toBe(16);
  });

  test("on a desktop the toast stands beside a side sheet", async ({
    page,
  }) => {
    const { toast, modal } = await openWithToast(page, "sheet", 1440);
    const gap = await settled(async () => {
      const [t, m] = [
        (await toast.boundingBox())!,
        (await modal.boundingBox())!,
      ];
      return Math.round(m.x - (t.x + t.width));
    });
    expect(gap).toBe(16);
  });
});
