/**
 * Keyboard focus inside the anchored overlays: a menu
 * item reached with the arrow keys wears the one focus ring, inset over
 * the highlight well, because the well alone measures 1.1:1 on the menu.
 * And focus on the way out of a Popover, with real keys: Storybook's
 * `userEvent.tab` goes on from the control the key was pressed on, not from
 * the trigger the Popover hands focus to, so a play cannot show it.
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

test.describe("leaving an anchored Popover by keyboard", () => {
  const trigger = (page: Page) =>
    page.getByRole("button", { name: "Hourly rate" });

  /** The story's own play is over and its Popover shut; then open it with `key`. */
  async function openWith(page: Page, key: string) {
    await page.goto(storyUrl("components-overlays-popover--keyboard"), {
      waitUntil: "load",
    });
    await page.waitForFunction(() => {
      const { __STORYBOOK_PREVIEW__: preview } = window as unknown as {
        __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } };
      };
      return ["finished", "completed"].includes(
        preview?.currentRender?.phase ?? "",
      );
    });
    const surface = page.locator("[data-popover-content]");
    await expect(surface).toHaveCount(0);
    await trigger(page).focus();
    await page.keyboard.press(key);
    await expect(surface.locator("a[href]")).toBeFocused();
    return surface;
  }

  test("Tab past its last control goes on to the control after the trigger", async ({
    page,
  }) => {
    const surface = await openWith(page, "Enter");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Next control" }),
    ).toBeFocused();
    await expect(surface).toHaveCount(0);
    // Its way out is over: focus is still there.
    await expect(
      page.getByRole("button", { name: "Next control" }),
    ).toBeFocused();
  });

  test("Shift+Tab from its first control and Esc go back to the trigger", async ({
    page,
  }) => {
    for (const key of ["Shift+Tab", "Escape"]) {
      const surface = await openWith(page, "Space");
      await page.keyboard.press(key);
      await expect(trigger(page)).toBeFocused();
      await expect(surface).toHaveCount(0);
      await expect(trigger(page)).toBeFocused();
    }
  });
});

test.describe("leaving a Popover inside another surface by keyboard", () => {
  const surfaces = (page: Page) => page.locator("[data-popover-content]");

  /** Open the popover, and the one inside it, from where the focus is. */
  async function openBoth(page: Page) {
    for (const name of ["Rate details", "Exceptions"]) {
      const trigger = page.getByRole("button", { name }).last();
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("dialog", { name }).locator("a[href]").first(),
      ).toBeFocused();
    }
    await expect(surfaces(page)).toHaveCount(2);
  }

  test("its focus goes in once: a key right after opening is not lost", async ({
    page,
  }) => {
    await page.goto(storyUrl("components-overlays-popover--nested"), {
      waitUntil: "load",
    });
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      document.addEventListener("focusin", (e) => {
        const on = e.target as HTMLElement;
        seen.push(on.textContent?.trim() ?? "");
        // The next stop, in the very moment the first one has the focus.
        if (on.matches("[data-popover-content] a[href]"))
          on.closest("[data-popover-content]")
            ?.querySelector("button")
            ?.focus();
      });
    });
    await page.getByRole("button", { name: "Rate details" }).press("Enter");
    const inner = page.getByRole("button", { name: "Exceptions" });
    await expect(inner).toBeFocused();
    // Past the start of its way in, where bits-ui begins its focus again.
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(() => (window as unknown as { seen: string[] }).seen),
    ).toEqual(["Rate details", "How rates are set", "Exceptions"]);
  });

  test("Tab past the inner one's last control closes both and goes on after the outer trigger", async ({
    page,
  }) => {
    await page.goto(storyUrl("components-overlays-popover--nested"), {
      waitUntil: "load",
    });
    await openBoth(page);
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Next control" }),
    ).toBeFocused();
    await expect(surfaces(page)).toHaveCount(0);
  });

  test("in a dialog it goes round to the dialog's first control, Shift+Tab to its own trigger", async ({
    page,
  }) => {
    await page.goto(storyUrl("components-overlays-popover--nested"), {
      waitUntil: "load",
    });
    await page.getByRole("button", { name: "Edit the rate" }).click();
    const dialog = page.locator('[data-slot="dialog-content"]');
    await expect(dialog).toBeVisible();
    await openBoth(page);
    await page.keyboard.press("Shift+Tab");
    await expect(
      page.getByRole("button", { name: "Exceptions" }),
    ).toBeFocused();
    await expect(surfaces(page)).toHaveCount(1);

    await page.keyboard.press("Tab");
    await expect(
      dialog.locator('[data-slot="dialog-close-anchor"] button'),
    ).toBeFocused();
    await expect(surfaces(page)).toHaveCount(0);
    await expect(dialog).toBeVisible();
  });
});

test("a popover pressed before its code is there opens when it arrives, focus inside", async ({
  page,
}) => {
  let late: (() => void) | undefined;
  const arrival = new Promise<void>((resolve) => (late = resolve));
  let asked = 0;
  await page.route(/\/popover-surface-[^/]*\.js/, async (route) => {
    asked++;
    await arrival;
    await route.continue();
  });
  await page.goto(storyUrl("components-overlays-popover--playground"), {
    waitUntil: "domcontentloaded",
  });
  const trigger = page.locator('[data-slot="popover-trigger"]').first();
  await trigger.click();
  // Asked for by itself: without this the test would pass on a bundle that
  // carries the surface with the page.
  await expect.poll(() => asked).toBeGreaterThan(0);
  await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
  late!();
  const surface = page.locator(
    '[data-slot="popover-content"][data-state="open"]',
  );
  await expect(surface).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect
    .poll(() => surface.evaluate((el) => el.contains(document.activeElement)))
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(surface).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

for (const { surface, story, trigger, close } of [
  {
    surface: "dialog",
    story: "components-overlays-dialog--playground",
    trigger: "Create customer",
    close: "Create customer",
  },
  {
    surface: "popover",
    story: "components-overlays-popover--playground",
    trigger: "",
    close: "",
  },
]) {
  test(`an Enter that closes a ${surface} and is still held does not open it again`, async ({
    page,
  }) => {
    await page.goto(storyUrl(story), { waitUntil: "load" });
    const opener = trigger
      ? page.getByRole("button", { name: trigger }).first()
      : page.locator('[data-slot="popover-trigger"]').first();
    await opener.focus();
    await page.keyboard.press("Enter");
    const open = page.locator(
      `[data-slot="${surface}-content"][data-state="open"]`,
    );
    await expect(open).toBeVisible();
    const act = close
      ? open.getByRole("button", { name: close })
      : open.getByRole("button", { name: "Save rate" });
    await act.focus();
    // Down again without an up is what a held key sends: `repeat` is true.
    await page.keyboard.down("Enter");
    await expect(opener).toBeFocused();
    for (let i = 0; i < 3; i++) await page.keyboard.down("Enter");
    await page.waitForTimeout(100);
    await expect(open).toHaveCount(0);
    await page.keyboard.up("Enter");
    // A press of its own opens it as ever.
    await page.waitForTimeout(600);
    await page.keyboard.press("Enter");
    await expect(open).toBeVisible();
  });
}

test("a field that closes its dialog on Enter's way down does not open it again", async ({
  page,
}) => {
  await page.goto(storyUrl("components-overlays-dialog--playground"), {
    waitUntil: "load",
  });
  const opener = page.getByRole("button", { name: "Create customer" }).first();
  await opener.click();
  const open = page.locator('[data-slot="dialog-content"][data-state="open"]');
  const field = open.getByRole("textbox").first();
  await field.focus();
  // What an app's own handler does: it closes and lets the key go on.
  await field.evaluate((el) =>
    el.addEventListener("keydown", (e) => {
      if ((e as KeyboardEvent).key === "Enter")
        document
          .querySelector<HTMLElement>('[data-overlay-close="dialog"]')!
          .click();
    }),
  );
  await page.keyboard.press("Enter");
  await expect(opener).toBeFocused();
  await page.waitForTimeout(300);
  await expect(open).toHaveCount(0);
});
