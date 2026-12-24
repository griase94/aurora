/**
 * A form in a dialog asks before typed input is lost, whichever way a person
 * closes it, on each SvelteKit major and on a touch phone. The dialog is the
 * example the skill `aurora-building-screens` gives for this
 * (references/dialogs.md), so what an app copies is what runs here:
 * examples/sveltekit/src/routes/keeps-input/EntryDialog.svelte.
 */
import { devices, expect, test, type Page } from "@playwright/test";

const dialog = (page: Page) =>
  page.locator('[data-slot="dialog-content"]').filter({
    has: page.locator("#entry-title"),
  });
const question = (page: Page) =>
  page.getByRole("alertdialog", { name: "Discard this entry?" });
const title = (page: Page) => page.locator("#entry-title");
const opener = (page: Page) => page.getByRole("button", { name: "Edit entry" });

/** The dialog open on the second page, so that Back has a page to go to inside the app. */
async function openDialog(page: Page) {
  await page.goto("keeps-input");
  await page.getByRole("link", { name: "Next page" }).click();
  await expect(page.locator('[data-keeps="page"]')).toHaveText("2");
  await opener(page).click();
  await expect(title(page)).toBeVisible();
}

/** The person is still on the second page, and the router has undone a refused Back. */
async function stays(page: Page) {
  await expect(page).toHaveURL(/\?page=2$/);
  await expect(page.locator('[data-keeps="page"]')).toHaveText("2");
}

const WAYS: Record<string, (page: Page, touch: boolean) => Promise<unknown>> = {
  Esc: (page) => page.keyboard.press("Escape"),
  "the close button": (page) =>
    dialog(page).getByRole("button", { name: "Schließen" }).click(),
  "a press outside": async (page, touch) => {
    if (!touch) return page.mouse.click(5, 5);
    // A finger counts for nothing until the dialog stands: `trial` waits for that.
    await title(page).tap({ trial: true });
    return page.touchscreen.tap(20, 20);
  },
  Cancel: (page) =>
    dialog(page).getByRole("button", { name: "Cancel" }).click(),
  Back: (page) => page.evaluate(() => history.back()),
};

function everyWay(touch: boolean) {
  for (const [way, close] of Object.entries(WAYS)) {
    test(`${way} asks when something was typed, and closes when nothing was`, async ({
      page,
    }) => {
      await openDialog(page);
      await title(page).fill("Bread");
      await close(page, touch);
      await expect(question(page)).toBeVisible();

      await page.getByRole("button", { name: "Keep editing" }).click();
      await expect(question(page)).toBeHidden();
      await expect(title(page)).toHaveValue("Bread");
      await expect(title(page)).toBeFocused();
      await stays(page);

      await close(page, touch);
      await question(page).getByRole("button", { name: "Discard" }).click();
      await expect(title(page)).toBeHidden();
      await expect(opener(page)).toBeFocused();
      await stays(page);

      // What was thrown away does not come back, and an untouched form asks nothing.
      await opener(page).click();
      await expect(title(page)).toHaveValue("");
      await close(page, touch);
      await expect(title(page)).toBeHidden();
      await expect(question(page)).toBeHidden();
      await stays(page);
    });
  }
}

test.describe("with a mouse", () => {
  everyWay(false);

  for (const way of ["Esc", "Back"]) {
    test(`${way} on the question goes back to the form`, async ({ page }) => {
      await openDialog(page);
      await title(page).fill("Bread");
      await page.keyboard.press("Escape");
      await expect(question(page)).toBeVisible();
      await WAYS[way]?.(page, false);
      await expect(question(page)).toBeHidden();
      await expect(title(page)).toHaveValue("Bread");
      await expect(title(page)).toBeFocused();
      await stays(page);
    });
  }

  test("data loaded anew under the open dialog leaves what was typed", async ({
    page,
  }) => {
    await openDialog(page);
    await title(page).fill("Bread");
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.locator("#entry-date").focus();
    await expect(title(page)).toHaveValue("Bread");
    await page.keyboard.press("Escape");
    await expect(question(page)).toBeVisible();
  });

  test("a half-typed date counts as typed", async ({ page }) => {
    await openDialog(page);
    await page.locator("#entry-date").pressSequentially("12");
    await page.keyboard.press("Escape");
    await expect(question(page)).toBeVisible();
  });

  test("a save asks nothing, and the next opening starts from what was saved", async ({
    page,
  }) => {
    await openDialog(page);
    await title(page).fill("Bread");
    await page.locator("#entry-date").fill("15.03.2026");
    // The second click of a double click meets a dialog on its way out.
    await page.getByRole("button", { name: "Save" }).dblclick();
    await expect(title(page)).toBeHidden();
    await expect(question(page)).toBeHidden();
    await expect(page.locator('[data-keeps="saved"]')).toHaveText("Bread");
    await expect(page.locator('[data-keeps="saves"]')).toHaveText("1");

    await opener(page).click();
    await expect(title(page)).toHaveValue("Bread");
    await page.keyboard.press("Escape");
    await expect(title(page)).toBeHidden();
    // The dialog is gone: Back leaves the page at the first press.
    await page.evaluate(() => history.back());
    await expect(page.locator('[data-keeps="page"]')).toHaveText("1");
  });

  test("Cancel while a saved dialog leaves asks nothing", async ({ page }) => {
    await openDialog(page);
    await title(page).fill("Bread");
    await page.locator("#entry-date").fill("15.03.2026");
    // Both in one go: the second finds the dialog closed and still there.
    await dialog(page).evaluate((surface) => {
      for (const name of ["Save", "Cancel"])
        [...surface.querySelectorAll("button")]
          .find((button) => button.textContent?.trim() === name)
          ?.click();
    });
    await expect(title(page)).toBeHidden();
    await expect(page.locator('[data-keeps="saved"]')).toHaveText("Bread");

    // A question asked in that moment would wait in the next opening.
    await opener(page).click();
    await expect(title(page)).toHaveValue("Bread");
    await expect(question(page)).toBeHidden();
  });

  test("closing the tab with nothing typed asks nothing", async ({ page }) => {
    await openDialog(page);
    const asked: string[] = [];
    page.on("dialog", (prompt) => {
      asked.push(prompt.type());
      void prompt.accept();
    });
    const closed = page.waitForEvent("close");
    await page.close({ runBeforeUnload: true });
    await closed;
    expect(asked).toEqual([]);
  });

  test("closing the tab with something typed makes the browser ask", async ({
    page,
  }) => {
    await openDialog(page);
    await title(page).fill("Bread");
    const asked = page.waitForEvent("dialog");
    await page.close({ runBeforeUnload: true });
    const prompt = await asked;
    expect(prompt.type()).toBe("beforeunload");
    await prompt.dismiss();
    await expect(title(page)).toHaveValue("Bread");
  });
});

test.describe("on a touch phone", () => {
  const { defaultBrowserType: _, ...phone } = devices["Pixel 7"];
  test.use(phone);
  everyWay(true);

  test("the calendar opens over the dialog, Back closes only the calendar, a picked day counts", async ({
    page,
  }) => {
    await openDialog(page);
    const calendar = page.getByTestId("date-field-sheet");
    const day = calendar.getByText(/^15$/).first();
    await dialog(page).getByTestId("date-field-trigger").tap();
    await expect(day).toBeVisible();
    await expect(question(page)).toBeHidden();

    await page.evaluate(() => history.back());
    await expect(calendar).toBeHidden();
    await expect(title(page)).toBeVisible();
    await expect(question(page)).toBeHidden();

    await dialog(page).getByTestId("date-field-trigger").tap();
    await day.tap();
    await expect(calendar).toBeHidden();
    await expect(page.locator("#entry-date")).not.toHaveValue("");
    // Cancel, not Back: on SvelteKit 3 the calendar's own history entry stays
    // after a picked day, and the first Back only takes that one.
    await dialog(page).getByRole("button", { name: "Cancel" }).tap();
    await expect(question(page)).toBeVisible();
    await stays(page);
  });
});
