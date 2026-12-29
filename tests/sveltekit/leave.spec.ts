/**
 * A link out of an open surface, in a built SvelteKit app on each major: the
 * next page opens, Back shows the page before with the surface closed, and
 * nothing of the surface lies between the two. Only a real router can show it:
 * SvelteKit takes two entries with one navigation index for the same page, and
 * Back then changes the address alone.
 *
 * The pages are examples/sveltekit/src/routes/leave/.
 */
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const surface = (page: Page) => page.getByRole("dialog");
/** The browser's own Back and Forward, in a task of their own. */
const back = (page: Page) =>
  page.evaluate(() => void setTimeout(() => history.back()));
const forward = (page: Page) =>
  page.evaluate(() => void setTimeout(() => history.forward()));

for (const [name, opener, role] of [
  ["a sheet with a history entry", "Create", "link"],
  ["a sheet without one", "Plain", "link"],
  ["a dialog with a history entry", "Edit", "button"],
] as const)
  test(`${name}: a link leads on, and Back shows the page before it`, async ({
    page,
  }) => {
    await page.goto("router");
    await page.goto("leave");
    await page.getByRole("button", { name: opener }).click();
    await expect(surface(page)).toBeVisible();
    await surface(page).getByRole(role, { name: "Next" }).click();
    await expect(heading(page)).toHaveText("Next page");
    await expect(page).toHaveURL(/\/leave\/next$/);
    await expect(surface(page)).toHaveCount(0);

    await back(page);
    await expect(page).toHaveURL(/\/leave$/);
    await expect(heading(page)).toHaveText("First page");
    await expect(surface(page)).toHaveCount(0);

    await forward(page);
    await expect(heading(page)).toHaveText("Next page");
    await expect(surface(page)).toHaveCount(0);

    // One Back per page: nothing of the surface lies between them.
    await back(page);
    await expect(heading(page)).toHaveText("First page");
    await back(page);
    await expect(page).toHaveURL(/\/router$/);
  });
