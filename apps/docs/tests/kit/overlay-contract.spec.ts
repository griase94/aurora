/**
 * The cross-overlay contract, against the built Handbook, for Dialog at 390
 * and 1440: focus is trapped and returned, Esc closes one layer of a nested
 * stack, the page behind is hidden from assistive technology while a modal is
 * open and restored after, a toast stays pressable over a modal, the dialog
 * docks or centres by its box, and inside an OverlayScope the box is the
 * scope's. Later overlay families add their stories here.
 */
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { storyUrl } from "./_helpers/story-url";

const DIALOG = "components-overlays-dialog--playground";
const NESTED = "components-overlays-dialog--nested";
const TOAST = "components-overlays-dialog--over-toast";
const SCOPES = "foundations-overlay--scopes";
const SURFACE = '[data-slot="dialog-content"]';

const WIDTHS = [
  { width: 390, presentation: "docked" },
  { width: 1440, presentation: "centered" },
] as const;

async function open(page: Page, story: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator("#storybook-root").waitFor();
}

/** Press Tab `times` times (Shift when `back`), the focus staying inside `selector` each time. */
async function tabStaysIn(
  page: Page,
  selector: string,
  times: number,
  back = false,
) {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    expect(
      await page.evaluate(
        (sel) => !!document.activeElement?.closest(sel),
        selector,
      ),
    ).toBe(true);
  }
}

for (const { width, presentation } of WIDTHS) {
  test.describe(`Dialog at ${width}`, () => {
    test("focus is trapped while open and returns to the trigger", async ({
      page,
    }) => {
      await open(page, DIALOG, width);
      const trigger = page.getByRole("button", { name: "Create customer" });
      await trigger.click();
      await expect(page.locator(SURFACE)).toBeVisible();
      await expect
        .poll(() =>
          page.evaluate((s) => !!document.activeElement?.closest(s), SURFACE),
        )
        .toBe(true);
      await tabStaysIn(page, SURFACE, 8);
      await tabStaysIn(page, SURFACE, 4, true);
      await page.keyboard.press("Escape");
      await expect(page.locator(SURFACE)).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });

    test(`it is ${presentation}`, async ({ page }) => {
      await open(page, DIALOG, width);
      await page.getByRole("button", { name: "Create customer" }).click();
      await expect(page.locator(SURFACE)).toHaveAttribute(
        "data-presentation",
        presentation,
      );
    });

    test("the background is aria-hidden while open and restored after", async ({
      page,
    }) => {
      await open(page, DIALOG, width);
      const trigger = page.locator('[data-slot="dialog-trigger"]');
      const hidden = () =>
        trigger.evaluate((el) => !!el.closest('[aria-hidden="true"]'));
      expect(await hidden()).toBe(false);
      await trigger.click();
      await expect(page.locator(SURFACE)).toBeVisible();
      await expect.poll(hidden).toBe(true);
      await page.keyboard.press("Escape");
      await expect(page.locator(SURFACE)).toHaveCount(0);
      await expect.poll(hidden).toBe(false);
    });

    test("Esc closes exactly one layer of a nested stack", async ({ page }) => {
      await open(page, NESTED, width);
      await page.getByRole("button", { name: "Edit customer" }).click();
      await expect(page.locator(SURFACE)).toHaveCount(1);
      await page.getByRole("button", { name: "Delete customer…" }).click();
      await expect(page.locator(SURFACE)).toHaveCount(2);
      await page.keyboard.press("Escape");
      await expect(page.locator(SURFACE)).toHaveCount(1);
      await page.keyboard.press("Escape");
      await expect(page.locator(SURFACE)).toHaveCount(0);
    });

    test("a toast stays pressable over a modal, and the modal stays open", async ({
      page,
    }) => {
      await open(page, TOAST, width);
      await page.getByRole("button", { name: "Open dialog" }).click();
      await expect(page.locator(SURFACE)).toBeVisible();
      await page.getByRole("button", { name: "Save draft" }).click();
      // The toaster wrapper is never aria-hidden: a screen reader hears the toast.
      const toaster = page.locator('[data-slot="toaster"]');
      await expect(toaster.getByRole("button", { name: "Undo" })).toBeVisible();
      expect(
        await toaster.evaluate((el) => !!el.closest('[aria-hidden="true"]')),
      ).toBe(false);
      await toaster.getByRole("button", { name: "Undo" }).click();
      await expect(page.locator("[data-undone]")).toHaveAttribute(
        "data-undone",
        "1",
      );
      await expect(page.locator(SURFACE)).toBeVisible();
    });

    test("an open modal has no axe violation (aria-hidden-focus aside)", async ({
      page,
    }) => {
      await open(page, DIALOG, width);
      await page.getByRole("button", { name: "Create customer" }).click();
      await expect(page.locator(SURFACE)).toBeVisible();
      await page.waitForTimeout(500);
      const results = await new AxeBuilder({ page })
        // aria-hidden-focus: the page behind a modal is aria-hidden but not
        // inert, by design (the surface traps focus, and inert would take the
        // toaster out of reach). The hidden page keeps its focusable
        // elements, which this rule reports on every open modal.
        .disableRules(["aria-hidden-focus"])
        .analyze();
      expect(results.violations.map((v) => v.id)).toEqual([]);
    });
  });
}

test.describe("OverlayScope", () => {
  test("a dialog docks in a 20rem scope and centres in a 75rem one", async ({
    page,
  }) => {
    await open(page, SCOPES, 1440);
    const narrow = page.locator('[data-scope-width="20rem"]');
    const wide = page.locator('[data-scope-width="75rem"]');
    await expect(narrow.locator(SURFACE)).toHaveAttribute(
      "data-presentation",
      "docked",
    );
    await expect(wide.locator(SURFACE)).toHaveAttribute(
      "data-presentation",
      "centered",
    );
  });

  test("the scrim covers the scope only, never the page", async ({ page }) => {
    await open(page, SCOPES, 1440);
    const narrow = page.locator('[data-scope-width="20rem"]');
    await expect(narrow.locator('[data-slot="dialog-overlay"]')).toBeVisible();
    const box = async (sel: string) =>
      (await page.locator(sel).first().boundingBox())!;
    const scope = await box('[data-scope-width="20rem"]');
    const scrim = await box(
      '[data-scope-width="20rem"] [data-slot="dialog-overlay"]',
    );
    expect(scrim.width).toBeLessThanOrEqual(scope.width + 1);
    expect(scrim.height).toBeLessThanOrEqual(scope.height + 1);
    expect(scrim.x).toBeGreaterThanOrEqual(scope.x - 1);
    // The page outside stays reachable: nothing is aria-hidden or locked page-wide.
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe(
      "hidden",
    );
  });
});

const TOAST_OVER_MODAL = "components-feedback-toast--over-modal";
const TOAST_ACTION = "components-feedback-toast--with-action";
const TOAST_INSET = "components-feedback-toast--inset";

for (const { width } of WIDTHS) {
  test.describe(`Toast at ${width}`, () => {
    test("a toast's action is pressable over an open modal, and the modal stays open", async ({
      page,
    }) => {
      await open(page, TOAST_OVER_MODAL, width);
      await page.getByRole("button", { name: "Edit member" }).click();
      await expect(page.locator(SURFACE)).toBeVisible();
      const toaster = page.locator('[data-slot="toaster"]');
      const download = toaster.getByRole("button", { name: "Download" });
      await expect(download).toBeVisible();
      expect(
        await toaster.evaluate((el) => !!el.closest('[aria-hidden="true"]')),
      ).toBe(false);
      await download.click();
      await expect(page.locator("[data-downloads]")).toHaveAttribute(
        "data-downloads",
        "1",
      );
      await expect(page.locator(SURFACE)).toBeVisible();
    });
  });
}

test.describe("Toast lifetimes", () => {
  test("a toast with an action has no timer; one without leaves after its 8 s", async ({
    page,
  }) => {
    await page.clock.install();
    await open(page, TOAST_ACTION, 1440);
    // Stop the clock, so only runFor moves it and 7.9 s means 7.9 s.
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1000);
    await page.getByRole("button", { name: "With action" }).click();
    await page.getByRole("button", { name: "Without action" }).click();
    const toasts = page.locator(
      '[data-sonner-toast]:not([data-removed="true"])',
    );
    await expect(toasts).toHaveCount(2);
    await page.mouse.move(0, 0);
    await page.clock.runFor(7_900);
    await expect(toasts).toHaveCount(2);
    await page.clock.runFor(200);
    await expect(toasts).toHaveCount(1);
    await expect(toasts.getByRole("button", { name: "Discard" })).toBeVisible();
    await page.clock.runFor(30_000);
    await expect(toasts).toHaveCount(1);
  });
});

test.describe("Toast inset", () => {
  for (const width of [390, 1440]) {
    test(`the stack clears the shell bar and the sticky bar at ${width}`, async ({
      page,
    }) => {
      await open(page, TOAST_INSET, width);
      await page.getByRole("button", { name: "Save" }).click();
      const toast = page.locator("[data-inset-frame] [data-sonner-toast]");
      await expect(toast).toHaveCount(1);
      await page.waitForTimeout(500);
      const bottom = (await toast.boundingBox())!;
      const sticky = (await page
        .locator("[data-inset-frame] [data-sticky-bar]")
        .boundingBox())!;
      expect(bottom.y + bottom.height).toBeLessThanOrEqual(sticky.y + 0.5);
    });
  }
});
