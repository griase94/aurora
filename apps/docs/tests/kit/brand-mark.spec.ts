/**
 * BrandMark in a browser: which image the nearest mode shows, and what a
 * narrow slot leaves. CSS decides both, so they need a layout.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

/** The logo forms on screen inside `scope`, by scheme where they have one. */
const shown = (page: Page, scope: string) =>
  page
    .locator(scope)
    .locator(
      '[data-slot="brand-mark-image"], [data-slot="brand-mark-monogram"]',
    )
    .evaluateAll((els) =>
      els
        .filter((el) => el.getClientRects().length > 0)
        .map((el) => (el as HTMLElement).dataset["scheme"] ?? "tile"),
    );

for (const colorScheme of ["light", "dark"] as const) {
  test(`the nearest mode picks the logo on a ${colorScheme} device`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(
      storyUrl("components-status-identity-brandmark--nested-modes"),
      { waitUntil: "load" },
    );
    await page.locator('[data-scope="dark"]').waitFor();
    expect(await shown(page, '[data-scope="dark"]')).toEqual(["dark"]);
    expect(await shown(page, '[data-scope="dark-light"]')).toEqual(["light"]);
    expect(await shown(page, '[data-scope="light"]')).toEqual(["light"]);
    expect(await shown(page, '[data-scope="light-dark"]')).toEqual(["dark"]);
  });
}

// The page's scope is `<html data-theme>`. The story's root names a brand
// without an id, so it repaints no surface and the page picks the logo.
for (const theme of ["Light", "Dark"] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`a root without a brand id keeps the logo of a ${theme} page on a ${colorScheme} device`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(
        storyUrl("components-status-identity-brandmark--playground", theme),
        { waitUntil: "load" },
      );
      await page.locator('[data-slot="brand-mark"]').waitFor();
      await expect(page.locator("html.dark")).toHaveCount(
        theme === "Dark" ? 1 : 0,
      );
      expect(await shown(page, '[data-slot="brand-mark"]')).toEqual([
        theme.toLowerCase(),
      ]);
    });
  }
}

test("a name of one long word stays whole on its line and ends in dots where the slot is too narrow", async ({
  page,
}) => {
  await page.goto(storyUrl("components-status-identity-brandmark--narrow"), {
    waitUntil: "load",
  });
  const name = page.locator('[data-slot="brand-mark-name"]');
  await expect(name).toBeVisible();
  const line = (await name.boundingBox())!.height;
  await name.evaluate((el) => (el.textContent = "Kundendienstplattform"));
  // Room enough: the whole word.
  expect(await name.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await page
    .locator('[data-fit-part="narrow"]')
    .evaluate((el) => (el.style.width = "160px"));
  await expect
    .poll(() => name.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeGreaterThan(0);
  expect((await name.boundingBox())!.height).toBeLessThanOrEqual(line + 0.5);
  await expect(name).toHaveCSS("text-overflow", "ellipsis");
});

test("a rail always shows the brand, and no name runs out of it", async ({
  page,
}) => {
  await page.goto(storyUrl("components-status-identity-brandmark--rail"), {
    waitUntil: "load",
  });
  for (const id of ["mark", "no-mark", "no-logo", "hug"]) {
    const rail = page.locator(`[data-rail="${id}"]`);
    await rail.waitFor();
    expect(await shown(page, `[data-rail="${id}"]`), id).toHaveLength(1);
    expect((await rail.boundingBox())!.width, id).toBeGreaterThanOrEqual(24);
    expect(
      await rail.evaluate((el) => el.scrollWidth - el.clientWidth),
      id,
    ).toBeLessThanOrEqual(0);
  }
});
