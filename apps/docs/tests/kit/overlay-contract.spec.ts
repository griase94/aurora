/**
 * The cross-overlay contract, against the built Handbook, for Dialog at 390
 * and 1440: focus is trapped and returned, Esc closes one layer of a nested
 * stack, the page behind is hidden from assistive technology while a modal is
 * open and restored after, a toast stays pressable over a modal, the dialog
 * docks or centres by its box, and inside an OverlayScope the box is the
 * scope's. Sheet and BottomSheet hold the same contract (trap, Esc, scroll
 * lock, focus return, Back over a history entry), and a real-mouse pull on
 * the bottom side's grabber dismisses with reason drag. Later overlay
 * families add their stories here.
 */
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { storyUrl, type KitThemeGlobal } from "./_helpers/story-url";

const DIALOG = "components-overlays-dialog--playground";
const NESTED = "components-overlays-dialog--nested";
const TOAST = "components-overlays-dialog--over-toast";
const SCOPES = "foundations-overlay--scopes";
const SURFACE = '[data-slot="dialog-content"]';

const WIDTHS = [
  { width: 390, presentation: "docked" },
  { width: 1440, presentation: "centered" },
] as const;

async function open(
  page: Page,
  story: string,
  width: number,
  theme?: KitThemeGlobal,
) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(story, theme), { waitUntil: "load" });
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

for (const theme of ["Light", "Dark"] as const)
  test(`the page behind a modal is darker than at rest (${theme})`, async ({
    page,
  }) => {
    await open(page, DIALOG, 1440, theme);
    await page.getByRole("button", { name: "Create customer" }).click();
    const scrim = page.locator('[data-slot="dialog-overlay"]');
    await expect(scrim).toBeVisible();
    // Lightness 0 to 1, drawn by the browser itself: the ground alone, then
    // the scrim's colour over it. The blur and saturation change neither.
    const { rest, behind } = await scrim.evaluate((el) => {
      const ctx = document.createElement("canvas").getContext("2d")!;
      const light = (...fills: string[]) => {
        ctx.clearRect(0, 0, 1, 1);
        for (const fill of fills) {
          ctx.fillStyle = fill;
          ctx.fillRect(0, 0, 1, 1);
        }
        const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
        return (r + g + b) / 765;
      };
      const ground = getComputedStyle(document.body).backgroundColor;
      return {
        rest: light(ground),
        behind: light(ground, getComputedStyle(el).backgroundColor),
      };
    });
    expect(rest).toBeGreaterThan(0);
    expect(behind).toBeLessThan(rest);
  });

test("a popover with a title stands 4px off its button, as one without", async ({
  page,
}) => {
  await open(page, "components-overlays-popover--playground", 1440);
  const trigger = page.getByRole("button", { name: "Hourly rate" });
  await trigger.click();
  const panel = page.locator('[data-slot="popover-content"]');
  await expect(panel).toBeVisible();
  await expect
    .poll(async () => {
      const [t, p] = [
        (await trigger.boundingBox())!,
        (await panel.boundingBox())!,
      ];
      return Math.round(p.y - (t.y + t.height));
    })
    .toBe(4);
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

const SHEET_PLAYGROUND = "components-overlays-sheet--playground";
const SHEET_DRAG = "components-overlays-sheet--drag";
const BOTTOM_PLAYGROUND = "components-overlays-bottomsheet--playground";
const BOTTOM_HISTORY = "components-overlays-bottomsheet--history-entry";
const SHEET = '[data-slot="sheet-content"]';

/** Whether the page behind is scroll-locked (on the body or the root). */
function scrollLocked(page: Page): Promise<boolean> {
  return page.evaluate(() =>
    [document.body, document.documentElement].some(
      (el) => getComputedStyle(el).overflow === "hidden",
    ),
  );
}

const SHEET_FAMILIES = [
  { name: "Sheet", story: SHEET_PLAYGROUND, trigger: "Filter" },
  { name: "BottomSheet", story: BOTTOM_PLAYGROUND, trigger: "Neu anlegen" },
] as const;

for (const { width } of WIDTHS) {
  for (const family of SHEET_FAMILIES) {
    test.describe(`${family.name} at ${width}`, () => {
      test("focus is trapped and the page scroll-locked while open; Esc closes and focus returns", async ({
        page,
      }) => {
        await open(page, family.story, width);
        const trigger = page.getByRole("button", {
          name: family.trigger,
          exact: true,
        });
        await trigger.click();
        await expect(page.locator(SHEET)).toBeVisible();
        await expect
          .poll(() =>
            page.evaluate((s) => !!document.activeElement?.closest(s), SHEET),
          )
          .toBe(true);
        await expect.poll(() => scrollLocked(page)).toBe(true);
        await tabStaysIn(page, SHEET, 6);
        await tabStaysIn(page, SHEET, 3, true);
        await page.keyboard.press("Escape");
        await expect(page.locator(SHEET)).toHaveCount(0);
        await expect(trigger).toBeFocused();
        await expect.poll(() => scrollLocked(page)).toBe(false);
      });

      test("the background is aria-hidden while open and restored after", async ({
        page,
      }) => {
        await open(page, family.story, width);
        // A CSS locator: a role query no longer finds the trigger once it is
        // aria-hidden, which is the point.
        const trigger = page
          .locator("#storybook-root button", { hasText: family.trigger })
          .first();
        const hidden = () =>
          trigger.evaluate((el) => !!el.closest('[aria-hidden="true"]'));
        expect(await hidden()).toBe(false);
        await trigger.click();
        await expect(page.locator(SHEET)).toBeVisible();
        await expect.poll(hidden).toBe(true);
        await page.keyboard.press("Escape");
        await expect(page.locator(SHEET)).toHaveCount(0);
        await expect.poll(hidden).toBe(false);
      });
    });
  }

  test(`a bottom sheet is ${width === 390 ? "docked" : "a sheet"} at ${width}`, async ({
    page,
  }) => {
    await open(page, BOTTOM_PLAYGROUND, width);
    await page
      .getByRole("button", { name: "Neu anlegen", exact: true })
      .click();
    await expect(page.locator(SHEET)).toHaveAttribute(
      "data-presentation",
      width === 390 ? "docked" : "sheet",
    );
  });

  test(`BottomSheet with historyEntry closes on Back and pops its entry once on Esc at ${width}`, async ({
    page,
  }) => {
    await open(page, BOTTOM_HISTORY, width);
    const trigger = page.getByRole("button", { name: "Actions" });
    const url = page.url();
    const depth = () => page.evaluate(() => history.length);
    const before = await depth();

    await trigger.click();
    await expect(page.locator(SHEET)).toBeVisible();
    await expect.poll(depth).toBe(before + 1);
    await page.goBack();
    await expect(page.locator(SHEET)).toHaveCount(0);
    expect(page.url()).toBe(url);
    await expect(trigger).toBeVisible();

    // Forward again is a fresh entry: open, then Esc pops it, once.
    // history.length never shrinks on back(), so read the current entry: it
    // carries the sheet's key while open and no longer once Esc popped it.
    const ownsEntry = () =>
      page.evaluate(() =>
        /"actions":true/.test(JSON.stringify(history.state ?? {})),
      );
    await trigger.click();
    await expect(page.locator(SHEET)).toBeVisible();
    await expect.poll(ownsEntry).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator(SHEET)).toHaveCount(0);
    await expect.poll(ownsEntry).toBe(false);
    // The pop lands on the entry under the sheet's: nothing open, the story stays.
    expect(page.url()).toBe(url);
    await expect(trigger).toBeVisible();
  });
}

test.describe("Sheet drag to dismiss", () => {
  /** Press the grabber's middle, move `px` down in `steps` moves `pause` ms apart, release. */
  async function pull(page: Page, px: number, steps: number, pause: number) {
    const g = (await page
      .locator('[data-slot="sheet-grabber"]')
      .boundingBox())!;
    const x = g.x + g.width / 2;
    const y = g.y + g.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x, y + (px * i) / steps);
      if (pause) await page.waitForTimeout(pause);
    }
    await page.mouse.up();
  }

  test("Sheet bottom: a 40 px pull settles back, a 120 px pull closes with reason drag", async ({
    page,
  }) => {
    await open(page, SHEET_DRAG, 390);
    await page.getByRole("button", { name: "Filter invoices" }).click();
    const surface = page.locator(SHEET);
    await expect(surface).toHaveAttribute("data-has-grabber", "");
    await page.waitForTimeout(600);
    const rest = (await surface.boundingBox())!.y;

    await pull(page, 40, 8, 50);
    await page.waitForTimeout(600);
    await expect(surface).toBeVisible();
    expect(
      Math.abs((await surface.boundingBox())!.y - rest),
    ).toBeLessThanOrEqual(1);

    await pull(page, 120, 12, 16);
    await expect(surface).toHaveCount(0);
    await expect(page.locator("[data-drag-dismissals]")).toHaveAttribute(
      "data-drag-dismissals",
      "drag",
    );
  });

  test("the grabber policy bottom-sheet takes it off a plain bottom Sheet", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${storyUrl(SHEET_DRAG)}&args=grabber:bottom-sheet`, {
      waitUntil: "load",
    });
    await page.getByRole("button", { name: "Filter invoices" }).click();
    await expect(page.locator(SHEET)).toBeVisible();
    await expect(page.locator('[data-slot="sheet-grabber"]')).toHaveCount(0);
  });

  test("BottomSheet: a 120 px pull on the grabber closes it", async ({
    page,
  }) => {
    await open(page, BOTTOM_HISTORY, 390);
    await page.getByRole("button", { name: "Actions" }).click();
    const surface = page.locator(SHEET);
    await expect(surface).toHaveAttribute("data-has-grabber", "");
    await page.waitForTimeout(600);
    await pull(page, 120, 12, 16);
    await expect(surface).toHaveCount(0);
    await expect(page.locator("[data-history-changes]")).toHaveAttribute(
      "data-history-changes",
      "closed",
    );
  });
});
