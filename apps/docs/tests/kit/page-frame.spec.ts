/**
 * The page frame: PageShell's gutter by its own container width inside an
 * AppShell, the list column centred and capped, the local-nav disclosure;
 * PageHeader's heading level and icon actions on the title line; the
 * Breadcrumbs overflow menu by keyboard, the back link of a narrow trail and
 * the separators mirrored right to left.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const IN_SHELL = "components-page-frames-pageshell--in-shell";
const SHELL_STATES = "components-page-frames-pageshell--states";
const HEADER_STATES = "components-page-frames-pageheader--states";
const CRUMB_KEYBOARD = "components-page-frames-breadcrumbs--keyboard";
const CRUMB_STATES = "components-page-frames-breadcrumbs--states";
const CRUMB_RTL = "components-page-frames-breadcrumbs--rtl";

/** The gutter PageShell owes a container this wide. */
const gutterFor = (width: number) =>
  width >= 1024 ? 32 : width >= 640 ? 24 : 16;

for (const width of [320, 390, 768, 1280, 1920]) {
  test(`inside an AppShell at ${width}px the gutter follows the PageShell's own width`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(IN_SHELL), { waitUntil: "load" });
    const column = page.locator('[data-slot="page-shell-column"]');
    await expect(column).toBeVisible();
    const m = await column.evaluate((el) => {
      const cs = getComputedStyle(el);
      const root = el.parentElement!.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return {
        container: root.width,
        start: parseFloat(cs.paddingInlineStart),
        end: parseFloat(cs.paddingInlineEnd),
        width: box.width,
        before: box.left - root.left,
        after: root.right - box.right,
      };
    });
    expect(m.start).toBe(gutterFor(m.container));
    expect(m.end).toBe(m.start);
    if (width <= 390) expect(m.start).toBe(16);
    if (width === 1920) expect(m.start).toBe(32);
    // The list column: capped at 1200px, centred in its container.
    expect(m.width).toBeLessThanOrEqual(1200);
    expect(Math.abs(m.before - m.after)).toBeLessThanOrEqual(1);
    if (m.container > 1200) expect(m.width).toBe(1200);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

// topbarAlign="column": the top bar's content edges and the notice's line up
// with the PageShell column's content edges, the sidebar shown or collapsed.
// 1100 and 1220 px are where the shell's gutter and the column's pad differ.
for (const [width, sidebar] of [
  [768, "rail"],
  [1100, "rail"],
  [1220, "shown"],
  [1280, "shown"],
  [1280, "collapsed"],
  [1920, "shown"],
  [1920, "collapsed"],
] as const) {
  test(`at ${width}px (${sidebar}) the top bar and the notice line up with the page column`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(IN_SHELL), { waitUntil: "load" });
    const shell = page.locator('[data-slot="app-shell"]');
    await expect(shell).toHaveAttribute("data-measured", "");
    await expect(shell).toHaveAttribute("data-topbar-align", "column");
    if (sidebar === "collapsed") {
      await page.locator('[data-slot="app-shell-collapse-toggle"]').click();
      await expect(shell).toHaveAttribute("data-sidebar", "collapsed");
    }
    const e = await page.evaluate(() => {
      const content = (sel: string) => {
        const el = document.querySelector(sel)!;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
          start: r.left + parseFloat(cs.paddingLeft),
          end: r.right - parseFloat(cs.paddingRight),
        };
      };
      return {
        column: content('[data-slot="page-shell-column"]'),
        bar: content('[data-slot="app-shell-topbar-row"]'),
        notice: content('[data-slot="app-shell-notice"]'),
      };
    });
    for (const part of [e.bar, e.notice]) {
      expect(Math.abs(part.start - e.column.start)).toBeLessThanOrEqual(1);
      expect(Math.abs(part.end - e.column.end)).toBeLessThanOrEqual(1);
    }
  });
}

test("below 56rem the local nav is a disclosure that opens in place", async ({
  page,
}) => {
  await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
  const frame = page.getByTestId("nav-closed");
  const toggle = frame.locator('[data-slot="page-shell-nav-toggle"]');
  const nav = frame.locator('[data-slot="page-shell-nav"]');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(nav).toBeHidden();
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(nav).toBeVisible();
  // From 56rem the nav is a column and the disclosure is gone.
  const wide = page.getByTestId("nav-columns");
  await expect(
    wide.locator('[data-slot="page-shell-nav-toggle"]'),
  ).toBeHidden();
  await expect(wide.locator('[data-slot="page-shell-nav"]')).toBeVisible();
});

test("following a link in the open disclosure closes it and hands focus to its toggle", async ({
  page,
}) => {
  await page.goto(storyUrl(SHELL_STATES), { waitUntil: "load" });
  const frame = page.getByTestId("nav-closed");
  const toggle = frame.locator('[data-slot="page-shell-nav-toggle"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  // Keep the story in place: the page's own handler runs first.
  await page.evaluate(() =>
    window.addEventListener("click", (e) => e.preventDefault()),
  );
  const link = frame.locator('[data-slot="page-shell-nav"] a[href]:visible');
  await link.first().focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
});

test("the header renders its title at headingLevel and keeps an icon action on the title line", async ({
  page,
}) => {
  await page.goto(storyUrl(HEADER_STATES), { waitUntil: "load" });
  await expect(
    page.locator('[data-slot="page-header-title"]').first(),
  ).toHaveJSProperty("tagName", "H2");
  const icon = page.getByTestId("actions-icon");
  const title = await icon
    .locator('[data-slot="page-header-title"]')
    .boundingBox();
  const action = await icon
    .locator('[data-slot="page-header-actions"] button')
    .boundingBox();
  expect(action!.height).toBeGreaterThanOrEqual(40);
  expect(
    Math.abs(action!.y + action!.height / 2 - (title!.y + title!.height / 2)),
  ).toBeLessThan(12);
  const row = page.getByTestId("actions-row");
  const rowTitle = await row
    .locator('[data-slot="page-header-title"]')
    .boundingBox();
  const rowActions = await row
    .locator('[data-slot="page-header-actions"]')
    .boundingBox();
  expect(rowActions!.y).toBeGreaterThanOrEqual(
    rowTitle!.y + rowTitle!.height - 1,
  );
});

test("the breadcrumb overflow menu works by keyboard and reports overflowOpen", async ({
  page,
}) => {
  await page.goto(storyUrl(CRUMB_KEYBOARD), { waitUntil: "load" });
  const trigger = page.locator('[data-slot="breadcrumbs-overflow-trigger"]');
  await expect(trigger).toHaveAccessibleName("Show 2 more levels");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("overflow-state")).toHaveText(
    "overflowOpen: true",
  );
  await expect(page.locator(":focus")).toHaveAttribute("href", "/customers");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(":focus")).toHaveAttribute(
    "href",
    "/customers/north",
  );
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
  await expect(page.getByTestId("overflow-state")).toHaveText(
    "overflowOpen: false",
  );
  await expect(page.locator('[aria-current="page"]')).toHaveText(
    "Service history",
  );
});

test("below a 40rem container the trail is one back link to the parent", async ({
  page,
}) => {
  await page.goto(storyUrl(CRUMB_STATES), { waitUntil: "load" });
  const narrow = page.getByTestId("narrow");
  await expect(narrow.locator('[data-slot="breadcrumbs-list"]')).toBeHidden();
  const back = narrow.locator('[data-slot="breadcrumbs-back"]');
  await expect(back).toBeVisible();
  await expect(back).toHaveAttribute("href", "/customers/north/sites/7");
  const wide = page.getByTestId("collapsed");
  await expect(wide.locator('[data-slot="breadcrumbs-list"]')).toBeVisible();
  await expect(wide.locator('[data-slot="breadcrumbs-back"]')).toBeHidden();
});

test("separators and the back chevron are mirrored right to left", async ({
  page,
}) => {
  await page.goto(storyUrl(CRUMB_RTL), { waitUntil: "load" });
  const sep = page
    .getByTestId("rtl-wide")
    .locator('[data-slot="breadcrumbs-separator"] svg')
    .first();
  await expect(sep).toBeVisible();
  expect(await sep.evaluate((el) => getComputedStyle(el).transform)).toBe(
    "matrix(-1, 0, 0, 1, 0, 0)",
  );
  const chevron = page
    .getByTestId("rtl-narrow")
    .locator('[data-slot="breadcrumbs-back"] svg');
  expect(await chevron.evaluate((el) => getComputedStyle(el).transform)).toBe(
    "matrix(-1, 0, 0, 1, 0, 0)",
  );
  for (const s of await page
    .locator('[data-slot="breadcrumbs-separator"]')
    .all())
    await expect(s).toHaveAttribute("aria-hidden", "true");
});
