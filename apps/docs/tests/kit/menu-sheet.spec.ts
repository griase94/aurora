/**
 * A DropdownMenu as a sheet, in a browser: a finger on a phone opens the
 * sheet and picks a row in it, a mouse gets the menu beside its trigger, the
 * rows stand on the title's edge at a thumb's height, and long rows and both
 * writing directions stay inside.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const ID = "components-overlays-dropdownmenu";
const SHEET = '[data-slot="sheet-content"]';
const MENU = '[role="menu"]';
const ROW = "[data-menu-row]";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(`${ID}--${story}`), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
}
const still = (el: Locator) =>
  expect
    .poll(() =>
      el.evaluate((node) => node.getAnimations({ subtree: true }).length),
    )
    .toBe(0);

/** Where the first text of each element starts, in the window. */
const textStarts = (els: Locator) =>
  els.evaluateAll((all) =>
    all.map((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let text = walker.nextNode();
      while (text && !text.textContent!.trim()) text = walker.nextNode();
      const range = document.createRange();
      range.selectNodeContents(text!);
      const [first] = [...range.getClientRects()].filter((r) => r.width > 0);
      return Math.round(first!.left);
    }),
  );

test.describe("under a finger", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("a tap opens the sheet, titled with the trigger's name, and a tap picks a row", async ({
    page,
  }) => {
    await open(page, "auto");
    const trigger = page.getByRole("button", {
      name: "Actions for invoice 2026-031",
    });
    await trigger.tap();
    const sheet = page.locator(SHEET);
    await expect(sheet).toHaveCount(1);
    await still(sheet);
    await expect(
      page.getByRole("menu", { name: "Actions for invoice 2026-031" }),
    ).toBeVisible();
    const box = (await sheet.boundingBox())!;
    expect(box.x).toBe(0);
    expect(box.y + box.height).toBeCloseTo(844, 0);

    // A checkbox row switches and the sheet stays; a locked one does nothing.
    const pin = page.getByRole("menuitemcheckbox", { name: "Keep at the top" });
    await pin.tap();
    await expect(pin).toHaveAttribute("aria-checked", "true");
    await page
      .getByRole("menuitem", { name: "Send to the customer" })
      .tap({ force: true });
    await expect(sheet).toHaveCount(1);

    await page.getByRole("menuitem", { name: "Edit" }).tap();
    await expect(sheet).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(page.locator("body")).not.toHaveCSS("pointer-events", "none");
  });

  test("a tap on the page behind closes it, and the next menu opens", async ({
    page,
  }) => {
    await open(page, "auto");
    await page
      .getByRole("button", { name: "Actions for invoice 2026-031" })
      .tap();
    const sheet = page.locator(SHEET);
    await still(sheet);
    // Away from the opener: a second tap beside the first is a double tap.
    await page.touchscreen.tap(195, 200);
    await expect(sheet).toHaveCount(0);
    await page.getByRole("button", { name: "Sort the invoices" }).tap();
    await expect(sheet).toHaveCount(1);
    await still(sheet);
    await expect(page.locator('[data-slot="sheet-title"]')).toHaveText(
      "Sort the invoices",
    );
    await page.getByRole("menuitemradio", { name: "Due soonest" }).tap();
    await expect(sheet).toHaveCount(0);
  });

  // Three dots at the foot of the page, where the rows come to stand.
  for (const how of ["mouse", "finger"] as const)
    test(`the press of a ${how} that opens the sheet picks no row under it`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, "auto");
      const trigger = page.getByRole("button", {
        name: "Actions for invoice 2026-031",
      });
      await trigger.evaluate((el) =>
        Object.assign(el.style, {
          position: "fixed",
          insetBlockEnd: "120px",
          insetInlineStart: "160px",
        }),
      );
      const box = (await trigger.boundingBox())!;
      const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
      const sheet = page.locator(SHEET);
      const under = () =>
        page.evaluate(
          ([x, y]) =>
            !!document.elementFromPoint(x, y)?.closest("[data-menu-row]"),
          at,
        );
      if (how === "mouse") {
        await page.mouse.move(...at);
        await page.mouse.down();
        await expect(sheet).toHaveCount(1);
        await still(sheet);
        expect(await under()).toBe(true);
        await page.mouse.up();
      } else {
        await page.touchscreen.tap(...at);
        await expect(sheet).toHaveCount(1);
        await still(sheet);
        expect(await under()).toBe(true);
      }
      await page.waitForTimeout(400);
      await expect(sheet).toHaveCount(1);
      // The next press is for the row under it.
      const edit = page.getByRole("menuitem", { name: "Edit" });
      if (how === "mouse") await edit.click();
      else await edit.tap();
      await expect(sheet).toHaveCount(0);
    });

  test("rows are 48px high at 16px, and icons and labels start on the title's edge", async ({
    page,
  }) => {
    await open(page, "auto");
    await page.getByRole("button", { name: "Sort the invoices" }).tap();
    const sheet = page.locator(SHEET);
    await still(sheet);
    const rows = sheet.locator(ROW);
    for (const h of await rows.evaluateAll((all) =>
      all.map((el) => el.getBoundingClientRect().height),
    ))
      expect(h).toBeGreaterThanOrEqual(48);
    await expect(rows.first()).toHaveCSS("font-size", "16px");
    const [title] = await textStarts(
      sheet.locator('[data-slot="sheet-title"]'),
    );
    expect(new Set(await textStarts(rows))).toEqual(new Set([title]));

    // Away from the opener: a second tap beside the first is a double tap.
    await page.touchscreen.tap(195, 200);
    await expect(sheet).toHaveCount(0);
    await page
      .getByRole("button", { name: "Actions for invoice 2026-031" })
      .tap();
    await still(sheet);
    const icon = (await sheet
      .locator('[data-slot="dropdown-menu-item-leading"]')
      .first()
      .boundingBox())!;
    expect(icon.width).toBe(20);
    expect(Math.abs(icon.x - title!)).toBeLessThanOrEqual(1);
    // One column for the labels: the icon and 12px behind it.
    expect(new Set(await textStarts(sheet.locator(ROW)))).toEqual(
      new Set([title! + 32]),
    );
  });
});

test("a mouse gets the menu beside its trigger, on a narrow window too", async ({
  page,
}) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await open(page, "auto");
    const trigger = page.getByRole("button", {
      name: "Actions for invoice 2026-031",
    });
    await trigger.click();
    const menu = page.locator(MENU);
    await expect(menu).toBeVisible();
    await expect(page.locator(SHEET)).toHaveCount(0);
    await expect(menu).toHaveAccessibleName("Actions for invoice 2026-031");
    await still(menu);
    const [t, m] = [
      (await trigger.boundingBox())!,
      (await menu.boundingBox())!,
    ];
    expect(m.y - (t.y + t.height)).toBeLessThan(12);
  }
});

for (const width of [320, 390])
  test(`long rows stay inside the sheet at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, "as-sheet");
    const sheets = page.locator(SHEET);
    await expect(sheets).toHaveCount(2);
    for (const sheet of await sheets.all()) {
      const spill = await sheet.evaluate((el) => {
        const edge = el.getBoundingClientRect();
        return [...el.querySelectorAll("[data-menu-row], [data-menu-row] *")]
          .map((part) => part.getBoundingClientRect())
          .filter((r) => r.left < edge.left + 1 || r.right > edge.right - 1)
          .length;
      });
      expect(spill).toBe(0);
    }
  });
