/**
 * The robustness sweep for GlobalSearch, and what only a layout can show: where
 * its list stands in the app's bar, that nothing pinned lies over it, that the
 * phone's search fills the screen, and the keys on a real page.
 */
import { expect, test, type Page } from "@playwright/test";
import { letLinksWork, openStory } from "../_helpers/open-story";
import { sampledMatrix } from "./matrix";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const SEARCH = "components-page-frames-globalsearch";

for (const c of fitCases(
  "global-search",
  [...new Set([`${SEARCH}--long-content`, ...pickFitStories([SEARCH])])],
  {
    // The list is never under 20rem, so in a narrower box it stands out over its neighbours.
    cells: sampledMatrix().filter((cell) => cell.container >= 20),
    parts: [
      '[data-slot="global-search-hit"]',
      '[data-slot="global-search-field"]',
    ],
  },
)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

const slot = (page: Page, name: string) =>
  page.locator(`[data-slot="global-search${name}"]`);
const box = async (page: Page, name: string) =>
  (await slot(page, name).first().boundingBox())!;
const wide = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

for (const width of [600, 700, 744, 1024, 1440, 3440])
  test(`${width} px: the list stands inside the window and over everything`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openStory(page, `${SEARCH}--hits`);
    if (width < 640) {
      // The bar has no room for a field: the search has the window.
      // The shell keeps the scrollbar's place free, so nothing shifts: where a
      // scrollbar takes room, no fixed box gets it, and `clientWidth` hides that.
      const free = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.style.cssText = "position:fixed;inset:0;visibility:hidden";
        document.body.append(probe);
        const { width } = probe.getBoundingClientRect();
        probe.remove();
        return width;
      });
      expect(free).toBeGreaterThanOrEqual(width - 20);
      expect(await box(page, "-layer")).toMatchObject({
        x: 0,
        y: 0,
        width: free,
        height: 900,
      });
      const onTop = await slot(page, "-layer").evaluate((el) =>
        [0.02, 0.5, 0.98].every((at) =>
          el.contains(
            document.elementFromPoint(el.clientWidth * at, innerHeight * at),
          ),
        ),
      );
      expect(onTop).toBe(true);
      return;
    }
    const field = await box(page, "-field");
    const list = await box(page, "-panel");
    expect(list.width).toBeGreaterThanOrEqual(Math.max(field.width, 320) - 1);
    // One edge of the list is an edge of the field.
    const start = Math.abs(list.x - field.x);
    const end = Math.abs(list.x + list.width - field.x - field.width);
    expect(Math.min(start, end)).toBeLessThan(1);
    expect(list.y - field.y - field.height).toBeCloseTo(6, 0);
    expect(list.x).toBeGreaterThanOrEqual(0);
    expect(list.x + list.width).toBeLessThanOrEqual(width);
    expect(list.y + list.height).toBeLessThanOrEqual(900);
    const onTop = await slot(page, "-panel").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [0.02, 0.5, 0.98].every((at) =>
        el.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height * at),
        ),
      );
    });
    expect(onTop).toBe(true);
  });

test("an open list stays inside the window while a tablet is turned", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 744 });
  await openStory(page, `${SEARCH}--hits`);
  await expect(slot(page, "-panel")).toBeVisible();
  for (const width of [744, 1024, 832]) {
    await page.setViewportSize({ width, height: 1024 });
    await expect
      .poll(async () => {
        const list = await box(page, "-panel");
        const over = await page.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          return scrollWidth - clientWidth;
        });
        return list.x >= 0 && list.x + list.width <= width && over <= 0;
      })
      .toBe(true);
  }
});

test("a low window: the list ends inside it and scrolls the chosen hit into view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 360 });
  await openStory(page, `${SEARCH}--hits`);
  const list = await box(page, "-panel");
  expect(list.y + list.height).toBeLessThanOrEqual(360);
  await slot(page, "-input").focus();
  await page.keyboard.press("ArrowUp"); // round to the last
  const last = slot(page, "-hit").last();
  await expect(last).toHaveAttribute("aria-selected", "true");
  const at = (await last.boundingBox())!;
  expect(at.y).toBeGreaterThanOrEqual(list.y);
  expect(at.y + at.height).toBeLessThanOrEqual(list.y + list.height + 1);
});

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("a phone: the button opens the whole screen with the cursor in the field, Cancel leads back", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await openStory(page, `${SEARCH}--in-app-frame`);
    const trigger = page.getByRole("button", { name: "Search", exact: true });
    const target = (await trigger.boundingBox())!;
    expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44);
    await trigger.click();
    await expect(slot(page, "-input")).toBeFocused();
    expect(await box(page, "-layer")).toMatchObject({ x: 0, y: 0, ...phone });
    // The field stands where a phone does not zoom in on it.
    const size = await slot(page, "-input").evaluate((el) =>
      parseFloat(getComputedStyle(el).fontSize),
    );
    expect(size).toBeGreaterThanOrEqual(16);
    await page.keyboard.type("berg");
    await expect(slot(page, "-hit").first()).toBeVisible();
    const row = (await slot(page, "-hit").first().boundingBox())!;
    expect(row.height).toBeGreaterThanOrEqual(44);
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(slot(page, "-layer")).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
});

test("the shortcut, the arrows across two groups, and Enter follows the link", async ({
  page,
}) => {
  await page.setViewportSize(wide);
  await openStory(page, `${SEARCH}--in-app-frame`);
  const apple = await page
    .locator('[data-slot="kbd"][data-platform="apple"]')
    .count();
  await page.keyboard.press(apple ? "Meta+k" : "Control+k");
  await expect(slot(page, "-input")).toBeFocused();
  await expect(slot(page, "-heading")).toHaveText(/Recent/);
  await page.keyboard.type("berg");
  await expect(slot(page, "-heading")).toHaveCount(3);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const job = page.getByRole("option", { name: /Boiler service/ });
  await expect(job).toHaveAttribute("aria-selected", "true");
  await page.evaluate(() => {
    document.addEventListener("click", (e) => {
      const link = (e.target as Element).closest("a");
      if (link) document.title = `followed ${link.getAttribute("href")}`;
    });
  });
  await page.keyboard.press("Enter");
  expect(await page.title()).toBe("followed /jobs/1042");
  await expect(slot(page, "-panel")).toHaveCount(0);
  await expect(slot(page, "-input")).toHaveValue("");
});

test("Enter with the modifier opens a new tab too", async ({
  page,
  context,
}) => {
  await letLinksWork(page);
  await page.setViewportSize(wide);
  await openStory(page, `${SEARCH}--hits`);
  await slot(page, "-input").focus();
  const opened = context.waitForEvent("page");
  await page.keyboard.press("ControlOrMeta+Enter");
  await (await opened).waitForURL("**/customers/berger");
  await expect(slot(page, "-input")).toHaveValue("berg");
});

test("a click with the modifier opens a new tab and leaves the page and its list", async ({
  page,
  context,
}) => {
  await letLinksWork(page);
  await page.setViewportSize(wide);
  await openStory(page, `${SEARCH}--hits`);
  const opened = context.waitForEvent("page");
  await slot(page, "-hit")
    .first()
    .click({ modifiers: ["ControlOrMeta"] });
  await (await opened).waitForURL("**/customers/berger");
  await expect(slot(page, "-hit").first()).toBeVisible();
  await expect(slot(page, "-input")).toHaveValue("berg");
});

test("a press on the button beside the list keeps the list, a press elsewhere closes it", async ({
  page,
}) => {
  await page.setViewportSize(wide);
  await openStory(page, `${SEARCH}--in-app-frame`);
  await slot(page, "-input").click();
  await page.getByRole("button", { name: "Clear recent" }).click();
  await expect(slot(page, "-input")).toBeFocused();
  await page.keyboard.type("berg");
  await expect(slot(page, "-hit").first()).toBeVisible();
  await page
    .getByText("Job 1044")
    .click({ force: true, position: { x: 2, y: 2 } });
  await expect(slot(page, "-panel")).toHaveCount(0);
  await expect(slot(page, "-input")).toHaveValue("berg");
});
