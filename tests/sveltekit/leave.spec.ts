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

test("a page with state in its own entry is not gone over: the link opens, and Back shows it", async ({
  page,
}) => {
  await page.goto("router");
  await page.goto("leave");
  await page.getByRole("button", { name: "Mark" }).click();
  await expect(page.getByText("Marked")).toBeVisible();
  // Kit 3 answers for the coming entry before it has written it.
  await page.waitForFunction(() =>
    JSON.stringify(history.state).includes("marked"),
  );
  await page.getByRole("button", { name: "Plain" }).click();
  await surface(page).getByRole("link", { name: "Next" }).click();
  await expect(heading(page)).toHaveText("Next page");

  await back(page);
  await expect(page).toHaveURL(/\/leave$/);
  await expect(heading(page)).toHaveText("First page");
  await expect(surface(page)).toHaveCount(0);
  await back(page);
  await expect(page).toHaveURL(/\/router$/);
});

test("a link out of a dialog over a sheet: Back shows the page with the sheet open", async ({
  page,
}) => {
  await page.goto("leave");
  await page.getByRole("button", { name: "Create" }).click();
  await surface(page).getByRole("button", { name: "Edit too" }).click();
  await expect(page.getByRole("dialog", { name: "Edit" })).toBeVisible();
  await page
    .getByRole("dialog", { name: "Edit" })
    .getByRole("button", { name: "Next" })
    .click();
  await expect(heading(page)).toHaveText("Next page");

  await back(page);
  await expect(page).toHaveURL(/\/leave$/);
  await expect(page.getByRole("dialog", { name: "Create" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Edit" })).toHaveCount(0);
});
