/**
 * Card, measured in the browser: what a press on a link card reaches, that the
 * parts of every card stand on the same lines, that a list and a table run to
 * the ring with their text under the title, and what paper and forced colours
 * show.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-data-display-card";

const open = (page: Page, story: string) =>
  page.goto(storyUrl(`${STORY}--${story}`), { waitUntil: "load" });
const hash = (page: Page) => new URL(page.url()).hash;
const box = async (el: Locator) => (await el.boundingBox())!;

test.describe("a link card", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, "link-cards");
  });

  test("a press on its empty ground, on its text or on a figure follows the link", async ({
    page,
  }) => {
    const first = page.getByTestId("link-card");
    const card = await box(first);
    // The corner of the inset: nothing is drawn there.
    await page.mouse.click(card.x + card.width - 6, card.y + card.height - 6);
    await expect(page).toHaveURL(/#studio-4$/);

    await open(page, "link-cards");
    const text = await box(first.locator('[data-slot="card-content"]'));
    await page.mouse.click(text.x + 20, text.y + 10);
    await expect(page).toHaveURL(/#studio-4$/);

    const figure = await box(page.locator('[data-slot="money"]').first());
    await page.mouse.click(
      figure.x + figure.width / 2,
      figure.y + figure.height / 2,
    );
    await expect(page).toHaveURL(/#studio-5$/);
  });

  test("a press on a button of its head or foot does not", async ({ page }) => {
    const card = page.getByTestId("link-card");
    await card.getByRole("button", { name: "Edit Studio 4" }).click();
    await card.getByRole("button", { name: "Reserve" }).click();
    await expect(page.getByTestId("presses")).toHaveText("Buttons pressed: 2");
    expect(hash(page)).toBe("");
    // A disabled one swallows the press; it does not hand it to the card.
    const off = await box(card.getByRole("button", { name: "Release" }));
    await page.mouse.click(off.x + off.width / 2, off.y + off.height / 2);
    expect(hash(page)).toBe("");
  });

  test("a hover lifts it and moves nothing", async ({ page }) => {
    const card = page.getByTestId("link-card");
    const shadow = () => card.evaluate((el) => getComputedStyle(el).boxShadow);
    const [rest, before] = [await shadow(), await box(card)];
    await page.mouse.move(before.x + 6, before.y + before.height - 6);
    await expect.poll(shadow).not.toBe(rest);
    expect(await box(card)).toEqual(before);
  });

  test("the feet of one row stand on one line", async ({ page }) => {
    const feet = await page
      .locator('[data-slot="card-actions"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom));
    expect(feet.length).toBe(2);
    expect(Math.abs(feet[0]! - feet[1]!)).toBeLessThan(1);
  });
});

test("Enter follows the link, whose outline runs round the whole card", async ({
  page,
}) => {
  await open(page, "keyboard");
  const card = page.locator('[data-slot="card"]');
  const link = page.getByRole("link", { name: "Studio 4" });
  // The story's own play has run through once.
  await expect(page.getByRole("button", { name: "Reserve" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(link).toBeFocused();
  const ring = await link.evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return { style: s.outlineStyle, width: s.width, height: s.height };
  });
  const size = await box(card);
  expect(ring.style).toBe("solid");
  expect(parseFloat(ring.width)).toBeCloseTo(size.width, 0);
  expect(parseFloat(ring.height)).toBeCloseTo(size.height, 0);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#studio-4$/);
});

for (const hasTouch of [false, true])
  test.describe(hasTouch ? "coarse pointer" : "fine pointer", () => {
    test.use(hasTouch ? { hasTouch: true, isMobile: true } : {});
    test("the line under a caps label stands at one height, with a button, a figure or nothing beside it", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await open(page, "headings");
      const heights = await Promise.all(
        ["caps-action", "caps-figure", "caps-plain"].map((id) =>
          page
            .getByTestId(id)
            .locator('[data-slot="card-head"]')
            .evaluate((el) => el.getBoundingClientRect().height),
        ),
      );
      for (const h of heights)
        expect(Math.abs(h - heights[2]!)).toBeLessThan(0.6);
    });
  });

test("a button beside the title does not make the head taller", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "aside");
  const grown = await page
    .locator('[data-slot="card-head"]')
    .evaluateAll((els) =>
      els
        .slice(0, 4)
        .map(
          (el) =>
            el.getBoundingClientRect().height -
            el.querySelector('[data-slot="card-text"]')!.getBoundingClientRect()
              .height,
        ),
    );
  expect(grown).toHaveLength(4);
  for (const extra of grown) expect(Math.abs(extra)).toBeLessThan(1.5);
});

for (const width of [390, 1280])
  test(`rows and cells stand under the title at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "insets");
    const start = (id: string, selector: string) =>
      page
        .getByTestId(id)
        .locator(selector)
        .first()
        .evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().left;
        });
    for (const [id, part] of [
      ["inset-table", "thead th"],
      ["inset-list", '[data-slot="entity-row-title"] span'],
    ] as const)
      expect(
        Math.abs(
          (await start(id, part)) -
            (await start(id, '[data-slot="card-title"]')),
        ),
      ).toBeLessThan(1);
    // The list has no frame of its own inside the card.
    await expect(
      page.getByTestId("inset-list").locator('[data-slot="entity-list"]'),
    ).toHaveCSS("box-shadow", "none");
  });

test("a sticky table head still sticks to the page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await open(page, "sticky-head");
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  const head = await box(
    page.getByTestId("sticky").locator("thead th").first(),
  );
  expect(Math.abs(head.y)).toBeLessThan(1);
});

test("paper has an edge without a shadow, and no buttons", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await open(page, "print");
  const card = page.locator('[data-slot="card"]');
  await expect(card).toHaveCSS("outline-style", "solid");
  await expect(card).toHaveCSS("break-inside", "avoid");
  await expect(page.locator('[data-slot="card-actions"]')).toBeHidden();
  // Tailwind keeps the empty layers of its shadow list: none of them has a size.
  expect(
    await card.evaluate((el) =>
      /[1-9]\d*(\.\d+)?px/.test(getComputedStyle(el).boxShadow),
    ),
  ).toBe(false);
});

test("forced colours draw the edge", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "print");
  await expect(page.locator('[data-slot="card"]')).toHaveCSS(
    "outline-style",
    "solid",
  );
});
