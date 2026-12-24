/**
 * The query row's look: every box in it is one height, a pill is a filter
 * and nothing else, and the gaps say what belongs together (8px inside a
 * group, 16px between the search, the filters and the tools).
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-data-display-list-query-queryrow--playground";

async function open(page: Page, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  await page.getByTestId("list-query-row").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

for (const width of [768, 1024, 1440, 3440]) {
  test(`one box height, pills only for filters at ${width}`, async ({
    page,
  }) => {
    await open(page, width);
    const row = page.getByTestId("list-query-row").first();
    const search = row.locator('[data-slot="search-field"] > div').first();
    const sort = row.locator('[data-look="box"]');
    await expect(search).toBeVisible();
    await expect(sort).toBeVisible();
    const height = (l: typeof sort) =>
      l.evaluate((el) => el.getBoundingClientRect().height);
    expect(await height(search)).toBe(40);
    expect(await height(sort)).toBe(40);
    const corner = (l: typeof sort) =>
      l.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
    expect(await corner(sort)).toBe(await corner(search));

    // Two filters side by side stand 8px apart.
    const caps = await row
      .getByTestId("list-query-triggers")
      .locator('[data-slot="facet-trigger"]')
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right };
        }),
      );
    expect(caps.length).toBeGreaterThan(1);
    for (let i = 1; i < caps.length; i++)
      expect(Math.round(caps[i]!.left - caps[i - 1]!.right)).toBe(8);

    // Nothing leaves the row, and nothing scrolls sideways.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}
