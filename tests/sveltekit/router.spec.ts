/**
 * The router adapter (`@aurora/svelte/sveltekit`) in a built SvelteKit app,
 * once per SvelteKit major (playwright.sveltekit.config.ts). The adapter
 * translates Aurora's navigate options to the installed major and reads that
 * major's history entry; its unit tests mock `$app/*`, so this is where a
 * major that renamed an option or moved a history key shows.
 *
 * The page is examples/sveltekit/src/routes/router/+page.svelte.
 */
import { expect, test, type Page } from "@playwright/test";

const at = (page: Page, name: string) =>
  page.locator(`[data-router="${name}"]`);

/** Errors the page logs or throws: none are expected on either major. */
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      errors.push(`${m.type()}: ${m.text()}`);
  });
  return errors;
}

test("typing navigates in place: focus, scroll and history stay", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("router");
  const search = at(page, "search");
  await search.scrollIntoViewIfNeeded();
  await search.focus();
  const scrollBefore = await page.evaluate(() => window.scrollY);
  const lengthBefore = await page.evaluate(() => history.length);
  expect(scrollBefore).toBeGreaterThan(0);

  await search.pressSequentially("abc", { delay: 50 });

  await expect(at(page, "query")).toHaveText("abc");
  await expect(page).toHaveURL(/\?q=abc$/);
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("abc");
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  expect(await page.evaluate(() => history.length)).toBe(lengthBefore);
  expect(errors).toEqual([]);
});

test("a shallow entry holds the panel and Back closes it", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("router");
  await at(page, "measure").click();
  // The adapter reads the entry's index from the history state: a number on
  // every major, never null.
  await expect(at(page, "index")).toHaveText(/^\d+$/);
  const start = Number(await at(page, "index").textContent());
  await expect(at(page, "shallow")).toHaveText("false");
  const lengthBefore = await page.evaluate(() => history.length);

  await at(page, "open").click();
  await expect(at(page, "panel")).toHaveText("open");
  await at(page, "measure").click();
  await expect(at(page, "index")).toHaveText(String(start + 1));
  await expect(at(page, "shallow")).toHaveText("true");
  expect(await page.evaluate(() => history.length)).toBe(lengthBefore + 1);

  await at(page, "close").click();
  await expect(at(page, "panel")).toHaveText("");
  await at(page, "measure").click();
  await expect(at(page, "index")).toHaveText(String(start));
  await expect(at(page, "shallow")).toHaveText("false");
  expect(errors).toEqual([]);
});

test("a dialog with historyEntry leaves no entry behind, and Back closes it", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("./");
  await page.goto("router");
  const dialog = page.getByRole("dialog");
  const back = () => page.evaluate(() => void setTimeout(() => history.back()));
  await at(page, "measure").click();
  await expect(at(page, "index")).toHaveText(/^\d+$/);
  const start = await at(page, "index").textContent();
  const lengthBefore = await page.evaluate(() => history.length);

  for (let i = 0; i < 2; i++) {
    await at(page, "open-dialog").click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    // The dialog's own Back lands a moment after it closed.
    await expect(async () => {
      await at(page, "measure").click();
      await expect(at(page, "index")).toHaveText(start!, { timeout: 200 });
    }).toPass({ timeout: 5000 });
    await expect(at(page, "shallow")).toHaveText("false");
  }
  // The entry it left is the one ahead, for Forward; the second opening
  // replaced it.
  expect(await page.evaluate(() => history.length)).toBe(lengthBefore + 1);

  await at(page, "open-dialog").click();
  await expect(dialog).toBeVisible();
  await back();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/router$/);
  await at(page, "measure").click();
  await expect(at(page, "index")).toHaveText(start!);

  // One Back leaves the page.
  await back();
  await expect(page).not.toHaveURL(/\/router$/);
  expect(errors).toEqual([]);
});
