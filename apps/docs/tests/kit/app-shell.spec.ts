/**
 * AppShell frame: the mode per width, the drawer behind More (focus moves in,
 * Tab stays inside, Escape closes and returns focus), the skip link, scroll
 * padding under the sticky top bar, the sticky form footer resting on the
 * bottom bar with scroll="main", the shell tokens it publishes on html
 * (--tabbar-h, --fab-overhang), scroll="main" holding positioned content
 * inside main, and the navigation pinned to the inline
 * start on an ultrawide screen with the page column centred beside it.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const OVERVIEW = "components-page-frames-appshell--overview";
const RTL = "components-page-frames-appshell--rtl";
const SCROLL_MAIN = "components-page-frames-appshell--scroll-main";

const shell = (page: Page) => page.locator('[data-slot="app-shell"]');

async function open(page: Page, id: string, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
}

for (const [width, mode] of [
  [390, "bottom"],
  [768, "rail"],
  [1280, "sidebar"],
  [2560, "sidebar"],
] as const) {
  test(`the navigation is ${mode} at ${width} px`, async ({ page }) => {
    await open(page, OVERVIEW, width);
    await expect(shell(page)).toHaveAttribute("data-navigation", mode);
    const panel = page.locator('[data-slot="app-shell-nav-panel"]');
    const bar = page.locator('[data-slot="app-shell-bottom-bar"]');
    if (mode === "bottom") {
      await expect(panel).toBeHidden();
      await expect(bar).toBeVisible();
    } else {
      await expect(panel).toBeVisible();
      await expect(bar).toBeHidden();
    }
    await expect(page.locator('[data-slot="app-shell-topbar"]')).toBeVisible();
  });
}

// The gutter steps with the shell's container width. align="window" reads
// the gutter alone (align="column" may take the page column's pad instead).
for (const [width, pad] of [
  [390, 16],
  [768, 24],
  [1280, 32],
] as const) {
  test(`the top bar's inline padding is ${pad} px at ${width} px`, async ({
    page,
  }) => {
    await open(page, OVERVIEW, width);
    await shell(page).evaluate((el) =>
      el.setAttribute("data-topbar-align", "window"),
    );
    const row = page.locator('[data-slot="app-shell-topbar-row"]');
    await expect(row).toHaveCSS("padding-inline-start", `${pad}px`);
    await expect(row).toHaveCSS("padding-inline-end", `${pad}px`);
  });
}

test("More opens the drawer; focus moves in, Tab stays inside, Escape closes and returns focus", async ({
  page,
}) => {
  await open(page, OVERVIEW, 390);
  const more = page.locator('[data-slot="bottom-nav"] [data-cell="more"]');
  await more.click();
  const panel = page.locator('[data-slot="app-shell-nav-panel"]');
  await expect(panel).toHaveAttribute("role", "dialog");
  await expect(panel).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          !!document.activeElement?.closest(
            '[data-slot="app-shell-nav-panel"]',
          ),
      ),
    )
    .toBe(true);
  await expect(page.locator('[data-slot="app-shell-column"]')).toHaveAttribute(
    "inert",
    "",
  );
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).overflow,
    ),
  ).toBe("hidden");
  const box = await panel.boundingBox();
  expect(box!.x).toBe(0);
  expect(box!.width).toBeCloseTo(Math.min(320, 390 - 56), 0);
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(
        () =>
          !!document.activeElement?.closest(
            '[data-slot="app-shell-nav-panel"]',
          ),
      ),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute("aria-expanded", "false");
});

test("under dir=rtl on a phone the drawer enters from the right", async ({
  page,
}) => {
  await open(page, RTL, 390);
  await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
  const panel = page.locator('[data-slot="app-shell-nav-panel"]');
  await expect(panel).toBeVisible();
  // Wait out the slide; the open panel rests against the viewport's right edge.
  await expect
    .poll(
      async () =>
        (await panel.boundingBox())!.x + (await panel.boundingBox())!.width,
    )
    .toBe(390);
});

for (const width of [390, 768, 1280]) {
  test(`the skip link comes first and moves focus to main at ${width} px`, async ({
    page,
  }) => {
    await open(page, OVERVIEW, width);
    await page.keyboard.press("Tab");
    const skip = page.locator('[data-slot="app-shell-skip-link"]').first();
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-slot="app-shell-main"]')).toBeFocused();
  });

  test(`a focused field near the top of main is not under the top bar at ${width} px`, async ({
    page,
  }) => {
    await open(page, OVERVIEW, width);
    await page.evaluate(() => window.scrollTo(0, 400));
    await page.locator("[data-stand-in-field]").focus();
    const field = await page.locator("[data-stand-in-field]").boundingBox();
    const bar = await page
      .locator('[data-slot="app-shell-topbar"]')
      .boundingBox();
    expect(bar!.y).toBe(0);
    expect(field!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
  });
}

test("the top bar stays at the top while the page scrolls", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  await page.evaluate(() => window.scrollTo(0, 1200));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(100);
  const bar = await page
    .locator('[data-slot="app-shell-topbar"]')
    .boundingBox();
  expect(bar!.y).toBe(0);
});

test("scroll=main: the sticky form footer rests on the bottom bar", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 390);
  await expect(shell(page)).toHaveAttribute("data-navigation", "bottom");
  const footer = await page
    .locator('[data-slot="sticky-action-bar"]')
    .boundingBox();
  const bar = await page
    .locator('[data-slot="app-shell-bottom-bar"]')
    .boundingBox();
  expect(Math.abs(footer!.y + footer!.height - bar!.y)).toBeLessThanOrEqual(1);
  expect(bar!.y + bar!.height).toBeCloseTo(800, 0);
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--au-app-shell-inset-bottom")
        .trim(),
    ),
  ).toBe("0px");
});

const rootVar = (page: Page, name: string) =>
  page.evaluate(
    (n) =>
      getComputedStyle(document.documentElement).getPropertyValue(n).trim(),
    name,
  );

test("publishes --tabbar-h and --fab-overhang from the bottom bar at 390 px", async ({
  page,
}) => {
  await open(page, OVERVIEW, 390);
  const bar = (await page
    .locator('[data-slot="app-shell-bottom-bar"]')
    .boundingBox())!;
  const action = (await page
    .locator('[data-slot="bottom-nav-action"] > *')
    .boundingBox())!;
  const tabbar = parseFloat(await rootVar(page, "--tabbar-h"));
  const overhang = parseFloat(await rootVar(page, "--fab-overhang"));
  expect(Math.abs(tabbar - bar.height)).toBeLessThanOrEqual(1);
  expect(overhang).toBeGreaterThan(0);
  expect(Math.abs(overhang - (bar.y - action.y))).toBeLessThanOrEqual(1);
});

test("publishes --tabbar-h and --fab-overhang as 0px without a bottom bar at 1280 px", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  await expect.poll(() => rootVar(page, "--tabbar-h")).toBe("0px");
  expect(await rootVar(page, "--fab-overhang")).toBe("0px");
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  test(`scroll=main holds positioned content inside main: the document does not scroll at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(storyUrl(SCROLL_MAIN), { waitUntil: "load" });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    await expect(page.locator("[data-scroll-end]")).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight === window.innerHeight,
      ),
    ).toBe(true);
  });
}

test("scroll=main: the end of main clears the raised centre action", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 390);
  const main = page.locator('[data-slot="app-shell-main"]');
  await main.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const action = (await page
    .locator('[data-slot="bottom-nav-action"] > *')
    .boundingBox())!;
  const content = (await page.locator("[data-stand-in]").boundingBox())!;
  expect(content.y + content.height).toBeLessThanOrEqual(action.y + 1);
});

test("ultrawide: the sidebar is pinned to the start, the page column centred beside it", async ({
  page,
}) => {
  await open(page, OVERVIEW, 2560);
  const panel = await page
    .locator('[data-slot="app-shell-nav-panel"]')
    .boundingBox();
  expect(panel!.x).toBe(0);
  const main = await page.locator('[data-slot="app-shell-main"]').boundingBox();
  const column = await page.locator("[data-stand-in]").boundingBox();
  expect(main!.x).toBeCloseTo(panel!.width, 0);
  const before = column!.x - main!.x;
  const after = main!.x + main!.width - (column!.x + column!.width);
  expect(Math.abs(before - after)).toBeLessThanOrEqual(1);
  expect(before).toBeGreaterThan(100);
});
