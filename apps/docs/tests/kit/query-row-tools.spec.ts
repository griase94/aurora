/**
 * The query row's look: every box in it is one height, a pill is a filter
 * and nothing else, and the gaps say what belongs together (8px inside a
 * group, 16px between the search, the filters and the tools).
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-data-display-list-query-queryrow--with-tools";

async function open(page: Page, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  await page.getByTestId("list-query-row").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

for (const width of [768, 1024, 1280, 1440, 3440]) {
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
    // At 1024 the row is 60rem and may hold one filter beside its menu.
    expect(caps.length).toBeGreaterThan(width === 1024 ? 0 : 1);
    for (let i = 1; i < caps.length; i++)
      expect(Math.round(caps[i]!.left - caps[i - 1]!.right)).toBe(8);

    // The page's actions stand 8px from the sort, on its line.
    const tools = row.locator('[data-slot="query-row-tools"]');
    const rect = (l: typeof sort) =>
      l.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, middle: r.top + r.height / 2 };
      });
    await expect(tools).toBeVisible();
    const [a, b] = [await rect(sort), await rect(tools)];
    expect(Math.round(b.left - a.right)).toBe(8);
    expect(Math.abs(b.middle - a.middle)).toBeLessThanOrEqual(1);
    // 16px between the groups; from 60rem of row on they share a line.
    const lead = await rect(row.getByTestId("list-head-view-switch"));
    const field = await rect(search);
    const area = await rect(row.getByTestId("list-query-triggers"));
    expect(Math.round(field.left - lead.right)).toBe(16);
    if (width >= 1024) {
      expect(Math.abs(field.middle - area.middle)).toBeLessThanOrEqual(1);
      expect(Math.abs(field.middle - a.middle)).toBeLessThanOrEqual(1);
      expect(Math.round(area.left - field.right)).toBe(16);
      expect(Math.round(a.left - area.right)).toBe(16);
    }

    // Nothing leaves the row, and nothing scrolls sideways.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}

test("a crowded row keeps one line from 60rem on, two below it", async ({
  page,
}) => {
  await open(page, 1440);
  const row = page.getByTestId("list-query-row").first();
  // Tools as wide as the line can hold, which leave the filters 11rem. What
  // real tools need is the cases above.
  const height = (px: number) =>
    row.evaluate(async (el, width) => {
      let qr: HTMLElement = el;
      while (!getComputedStyle(qr).containerName.includes("qr"))
        qr = qr.parentElement!;
      qr.style.width = `${width}px`;
      const kids = [...el.children] as HTMLElement[];
      const tools = kids.at(-1)!;
      const lead = kids[0]!.getBoundingClientRect().width;
      tools.style.width = `${960 - lead - 240 - 176 - 3 * 16}px`;
      await new Promise((done) => setTimeout(done, 200));
      return el.getBoundingClientRect().height;
    }, px);
  expect(await height(960)).toBe(40);
  expect(await height(976)).toBe(40);
  expect(await height(950)).toBeGreaterThan(80);
});

test("a search with tokens is as high as the controls beside it at 1440", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    storyUrl("components-data-display-list-query-queryrow--anatomies"),
    { waitUntil: "load" },
  );
  const field = page
    .locator('[data-slot="search-field"] > div')
    .filter({ has: page.locator('[data-testid^="list-query-token-"]') })
    .first();
  await expect(field).toBeVisible();
  // One line of it: the first token's middle is 20px under the field's edge.
  const middle = await field.evaluate((el) => {
    const token = el.querySelector('[data-testid^="list-query-token-"]')!;
    const r = token.getBoundingClientRect();
    return r.top + r.height / 2 - el.getBoundingClientRect().top;
  });
  expect(Math.abs(middle - 20)).toBeLessThanOrEqual(1);
});

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("the search and the sort are 44 at 1024", async ({ page }) => {
    await open(page, 1024);
    expect(
      await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
    ).toBe(true);
    const row = page.getByTestId("list-query-row").first();
    for (const box of [
      row.locator('[data-slot="search-field"] > div').first(),
      row.locator('[data-look="box"]'),
    ])
      expect(
        await box.evaluate((el) => el.getBoundingClientRect().height),
      ).toBe(44);
  });
});
