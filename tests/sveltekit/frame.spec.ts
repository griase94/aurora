/**
 * The app frame's drawer with a history entry of its own (`navHistoryEntry`)
 * in a built SvelteKit app, on each major: Back closes the drawer and leaves
 * the page alone, and a link in the drawer leads to a page whose Back shows
 * the page before, not only its address. A stand-in for the router cannot
 * show the second: SvelteKit takes two entries with one navigation index for
 * the same page.
 *
 * The pages are examples/sveltekit/src/routes/frame/[scroll]/.
 */
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

const shell = (page: Page) => page.locator('[data-slot="app-shell"]');
const drawer = (page: Page) =>
  page.locator('[data-slot="app-shell-nav-panel"]');
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const field = (page: Page) => page.locator('[data-frame="field"]');
/** The browser's own Back and Forward, in a task of their own. */
const back = (page: Page) =>
  page.evaluate(() => void setTimeout(() => history.back()));
const forward = (page: Page) =>
  page.evaluate(() => void setTimeout(() => history.forward()));

async function open(page: Page) {
  await page.locator('[data-slot="app-shell-menu-button"]').click();
  await expect(shell(page)).toHaveAttribute("data-drawer", "open");
}
const closed = (page: Page) =>
  expect(shell(page)).toHaveAttribute("data-drawer", "closed");

/** The first page, from the server and at work: a press before that is nobody's. */
async function ready(page: Page) {
  await expect(heading(page)).toHaveText("First page");
  await expect(shell(page)).toHaveAttribute("data-measured", "");
}

/** The first page, with another page of the app before it. */
async function start(page: Page, scroll = "document") {
  await page.goto("router");
  await page.goto(`frame/${scroll}`);
  await ready(page);
}

test("Back closes the drawer and keeps the page and what was typed", async ({
  page,
}) => {
  await start(page);
  await field(page).fill("half a form");
  await open(page);
  await back(page);
  await closed(page);
  await expect(page).toHaveURL(/\/frame\/document$/);
  await expect(field(page)).toHaveValue("half a form");
  // Forward onto the drawer's entry: nobody goes back to an open menu.
  await forward(page);
  await page.waitForTimeout(300);
  await closed(page);
});

test("closed by Escape the drawer takes its entry along: the next Back leaves the page", async ({
  page,
}) => {
  await start(page);
  await open(page);
  await page.keyboard.press("Escape");
  await closed(page);
  await page.waitForFunction(
    () => !JSON.stringify(history.state).includes("menu"),
  );
  await back(page);
  await expect(page).toHaveURL(/\/router$/);
});

test("a link in the drawer: Back shows the page before, Forward the next one, the drawer closed", async ({
  page,
}) => {
  await start(page);
  await open(page);
  await drawer(page).getByRole("link", { name: "Next" }).click();
  await expect(heading(page)).toHaveText("Next page");
  await closed(page);

  await back(page);
  await expect(page).toHaveURL(/\/frame\/document$/);
  await expect(heading(page)).toHaveText("First page");
  await closed(page);

  await forward(page);
  await expect(page).toHaveURL(/\/next$/);
  await expect(heading(page)).toHaveText("Next page");
  await closed(page);

  // One Back per page: nothing of the drawer lies between them.
  await back(page);
  await expect(heading(page)).toHaveText("First page");
  await back(page);
  await expect(page).toHaveURL(/\/router$/);
});

test("a link out of the frame is followed as well", async ({ page }) => {
  await start(page);
  await open(page);
  await drawer(page).getByRole("link", { name: "Elsewhere" }).click();
  await expect(heading(page)).toHaveText("Router");
  await back(page);
  await expect(heading(page)).toHaveText("First page");
  await closed(page);
});

test("a reload with the drawer open shows the page without it", async ({
  page,
}) => {
  await start(page);
  await open(page);
  await page.reload();
  await ready(page);
  await closed(page);
  // Opened again it has an entry of its own: one Back closes it and goes over the one from before the reload.
  await open(page);
  await back(page);
  await closed(page);
  await expect(page).toHaveURL(/\/frame\/document$/);
  await page.waitForFunction(
    () => !JSON.stringify(history.state).includes("menu"),
  );
  await back(page);
  await expect(page).toHaveURL(/\/router$/);
});

for (const scroll of ["document", "main"])
  test(`the page stays where it was scrolled to when Back closes the drawer (scroll ${scroll})`, async ({
    page,
  }) => {
    await start(page, scroll);
    const place = () =>
      page.evaluate(
        (s) =>
          s === "main"
            ? document.querySelector("main")!.scrollTop
            : window.scrollY,
        scroll,
      );
    await page.evaluate(
      (s) =>
        (s === "main" ? document.querySelector("main")! : window).scrollTo(
          0,
          400,
        ),
      scroll,
    );
    await expect.poll(place).toBe(400);
    // Pressed where it stands: `click()` brings a button out from under the scroll padding first, a finger does not.
    const box = (await page
      .locator('[data-slot="app-shell-menu-button"]')
      .boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(shell(page)).toHaveAttribute("data-drawer", "open");
    await back(page);
    await closed(page);
    await page.waitForTimeout(400);
    expect(await place()).toBe(400);
  });
