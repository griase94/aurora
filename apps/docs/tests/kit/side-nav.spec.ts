/**
 * SideNav keyboard and structure: disclosure navigation (Tab through links
 * and toggles, Enter and Space flip a group), the rail's non-portalled
 * flyout (focus in, Tab from the trigger, Escape back, the opposite arrow
 * under dir=rtl), one `aria-current`, and a SideNav without `layout` that
 * stays expanded beside a rail.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const RAIL_STORY = "components-page-frames-sidenav--rail";
const PLAYGROUND = "components-page-frames-sidenav--playground";
const RTL = "components-page-frames-sidenav--rtl";
const LOCAL_NAV = "components-page-frames-sidenav--local-nav";

const EXPANDED = '[data-slot="side-nav"][data-layout="expanded"]';
const RAIL = '[data-slot="side-nav"][data-layout="rail"]';
const TOGGLE = '[data-slot="side-nav-toggle"]';

/** The first rail trigger and the flyout it controls. */
async function railTrigger(page: Page, scope = RAIL) {
  const trigger = page.locator(`${scope} ${TOGGLE}`).first();
  await expect(trigger).toBeVisible();
  const flyout = page.locator(
    `[id="${await trigger.getAttribute("aria-controls")}"]`,
  );
  return { trigger, flyout };
}

test("Tab walks the links and the group toggles in reading order", async ({
  page,
}) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  await page.locator(`${EXPANDED} [data-slot="side-nav-link"]`).first().focus();
  const seen: string[] = [];
  for (let i = 0; i < 4; i++) {
    seen.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return `${el.getAttribute("data-slot")}:${el.getAttribute("aria-expanded") ?? ""}`;
      }),
    );
    await page.keyboard.press("Tab");
  }
  // Dashboard link, Jobs link, Jobs toggle (open: the current page is inside), its first child.
  expect(seen).toEqual([
    "side-nav-link:",
    "side-nav-link:",
    "side-nav-toggle:true",
    "side-nav-link:",
  ]);
});

test("Enter and Space toggle a group", async ({ page }) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const toggle = page.locator(`${EXPANDED} ${TOGGLE}`).first();
  await toggle.focus();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
});

test("exactly one link carries aria-current and its group is open", async ({
  page,
}) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const nav = page.locator(EXPANDED).first();
  await expect(nav.locator("[aria-current]")).toHaveCount(1);
  await expect(nav.locator("[aria-current]")).toHaveText(/Open/);
  await expect(nav.locator(`${TOGGLE}[aria-expanded="true"]`)).toHaveCount(1);
});

test("a rail flyout opened by keyboard takes focus, and Escape gives it back", async ({
  page,
}) => {
  await page.goto(storyUrl(RAIL_STORY), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await expect(flyout).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("ArrowRight");
  await expect(flyout).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(
    await flyout.evaluate(
      (el, t) => el.contains(document.activeElement) && el !== t,
      null,
    ),
  ).toBe(true);
  expect(await flyout.evaluate((el) => getComputedStyle(el).position)).toBe(
    "fixed",
  );
  // Non-portalled: the flyout is the trigger's next sibling.
  expect(
    await trigger.evaluate((el) =>
      el.nextElementSibling?.getAttribute("data-slot"),
    ),
  ).toBe("side-nav-flyout");
  await page.keyboard.press("Escape");
  await expect(flyout).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("Tab from an open rail trigger enters the flyout", async ({ page }) => {
  await page.goto(storyUrl(RAIL_STORY), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(flyout).toBeVisible();
  await trigger.focus();
  await page.keyboard.press("Tab");
  expect(
    await flyout.evaluate((el) => el.contains(document.activeElement)),
  ).toBe(true);
});

test("the flyout title is a link to the parent's href", async ({ page }) => {
  await page.goto(storyUrl(RAIL_STORY), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.focus();
  await page.keyboard.press("ArrowRight");
  const title = flyout.locator('a[data-slot="side-nav-flyout-title"]');
  await expect(title).toHaveAttribute("href", "/jobs");
});

test("under dir=rtl ArrowLeft opens the flyout and ArrowRight closes it", async ({
  page,
}) => {
  await page.goto(storyUrl(RTL), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.focus();
  await page.keyboard.press("ArrowRight");
  await expect(flyout).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  await expect(flyout).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(flyout).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("a SideNav without layout stays expanded beside a rail", async ({
  page,
}) => {
  await page.goto(storyUrl(LOCAL_NAV), { waitUntil: "load" });
  await expect(page.locator(RAIL)).toHaveCount(1);
  const local = page.locator(
    '[data-testid="local-nav"] [data-slot="side-nav"]',
  );
  await expect(local).toHaveAttribute("data-layout", "expanded");
  await expect(local.locator('[aria-current="page"]')).toHaveText(/Team/);
});
