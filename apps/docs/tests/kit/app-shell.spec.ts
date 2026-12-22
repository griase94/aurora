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

/**
 * The box fixed elements are laid out in: the layout viewport minus a classic
 * scrollbar or a reserved gutter (Linux CI keeps a 15 px gutter even while
 * the drawer locks scrolling, and clientWidth does not show it then).
 */
async function fixedBox(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;inset:0;visibility:hidden;pointer-events:none";
    document.body.append(probe);
    const r = probe.getBoundingClientRect();
    probe.remove();
    return { left: r.left, right: r.right, width: r.width };
  });
}

const OVERVIEW = "components-page-frames-appshell--overview";
const RTL = "components-page-frames-appshell--rtl";
const SCROLL_MAIN = "components-page-frames-appshell--scroll-main";
const TOP_BOTTOM = "components-page-frames-appshell--top-navigation-bottom";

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
  const vw = (await fixedBox(page)).width;
  expect(box!.width).toBeCloseTo(Math.min(320, vw - 56), 0);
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
  // Wait out the slide; the open panel rests against the right edge of the
  // box fixed elements are laid out in.
  const { right } = await fixedBox(page);
  await expect
    .poll(
      async () =>
        (await panel.boundingBox())!.x + (await panel.boundingBox())!.width,
    )
    .toBe(right);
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

test("the bars and the docked navigation have the documented sizes", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  const size = async (slot: string) =>
    (await page.locator(`[data-slot="${slot}"]`).boundingBox())!;
  expect((await size("app-shell-topbar")).height).toBeCloseTo(56, 0);
  expect((await size("app-shell-nav-panel")).width).toBeCloseTo(240, 0);
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(shell(page)).toHaveAttribute("data-navigation", "rail");
  expect((await size("app-shell-nav-panel")).width).toBeCloseTo(96, 0);
});

// The story's page is an app's own frame: it carries data-page-shell and reads
// the names the root lifts for it, stepped by the window. The widths are where
// the window and the main area beside a rail or a sidebar take different steps.
for (const width of [390, 700, 1100, 1240, 1920]) {
  test(`the top bar stands on the edges of an app's own page frame at ${width} px`, async ({
    page,
  }) => {
    await open(page, OVERVIEW, width);
    const off = () =>
      page.evaluate(() => {
        const content = (sel: string) => {
          const el = document.querySelector(sel)!;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return [
            r.left + parseFloat(cs.paddingLeft),
            r.right - parseFloat(cs.paddingRight),
          ];
        };
        const [bar, frame] = [
          content('[data-slot="app-shell-topbar-row"]'),
          content("[data-stand-in]"),
        ];
        return Math.max(...bar.map((edge, i) => Math.abs(edge - frame[i]!)));
      });
    await expect.poll(off).toBeLessThanOrEqual(0.5);
  });
}

test("the top bar follows an app's own page frame by --page-max and --page-pad", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1920);
  const row = page.locator('[data-slot="app-shell-topbar-row"]');
  const start = await row.evaluate((el) => {
    const root = document.documentElement.style;
    root.setProperty("--page-max", "1300px");
    root.setProperty("--page-pad", "20px");
    return (el.getBoundingClientRect().width - 1300) / 2 + 20;
  });
  await expect
    .poll(async () =>
      Math.abs(
        parseFloat(
          await row.evaluate((el) => getComputedStyle(el).paddingInlineStart),
        ) - start,
      ),
    )
    .toBeLessThanOrEqual(0.5);
});

test("scroll=main: the top inset is 0 inside main and stays on html", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 1280);
  expect(parseFloat(await rootVar(page, "--au-app-shell-inset-top"))).toBe(56);
  const main = page.locator('[data-slot="app-shell-main"]');
  expect(
    await main.evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--au-app-shell-inset-top").trim(),
    ),
  ).toBe("0px");
  await expect(main).toHaveCSS("scrollbar-gutter", "stable");
});

// navigation="top" with bottomItems: the phone-only hide of the link strip
// once outranked the 40rem rule that shows the links in the top bar.
for (const [width, linksShown] of [
  [1280, true],
  [390, false],
] as const) {
  test(`top navigation with a bottom bar: the top links ${linksShown ? "show" : "give way to the bar"} at ${width} px`, async ({
    page,
  }) => {
    await open(page, TOP_BOTTOM, width);
    const links = page.locator('[data-slot="app-shell-top-nav"]');
    const bar = page.locator('[data-slot="app-shell-bottom-bar"]');
    if (linksShown) {
      await expect(links).toBeVisible();
      await expect(links.locator("a").first()).toBeVisible();
      await expect(bar).toBeHidden();
    } else {
      await expect(links).toBeHidden();
      await expect(bar).toBeVisible();
    }
  });
}

// The drawer and its scrim stand on the overlay layer, above sticky chrome
// in main (StickyActionBar sits on the sticky layer).
test("at 390 px the open drawer and its scrim paint above a sticky action bar in main", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 390);
  const sab = (await page
    .locator('[data-slot="sticky-action-bar"]')
    .boundingBox())!;
  await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
  await expect(page.locator('[data-slot="app-shell-nav-panel"]')).toBeVisible();
  for (const x of [sab.x + sab.width / 2, sab.x + sab.width - 4]) {
    const hit = await page.evaluate(
      ([px, py]) =>
        !!document
          .elementFromPoint(px, py)
          ?.closest(
            '[data-slot="app-shell-nav-panel"], [data-slot="app-shell-scrim"]',
          ),
      [x, sab.y + sab.height / 2],
    );
    expect(hit).toBe(true);
  }
});

// The docked panel caps the rail flyout inside it: while a flyout is open
// the panel steps up to the overlay layer, above sticky content in main.
test("at 768 px an open rail flyout paints above content in main on the sticky layer", async ({
  page,
}) => {
  await open(page, OVERVIEW, 768);
  await page.locator('[data-slot="app-shell-main"]').evaluate((main) => {
    const cover = document.createElement("div");
    cover.dataset.cover = "";
    cover.style.cssText =
      "position:fixed;inset:0;z-index:40;background:transparent";
    main.append(cover);
  });
  const trigger = page
    .locator('[data-slot="app-shell-nav-panel"] [data-slot="side-nav-toggle"]')
    .first();
  await trigger.focus();
  await page.keyboard.press("ArrowRight");
  const flyout = page.locator(
    `[id="${await trigger.getAttribute("aria-controls")}"]`,
  );
  await expect(flyout).toBeVisible();
  const box = (await flyout.boundingBox())!;
  const hit = await page.evaluate(
    ([px, py]) =>
      !!document
        .elementFromPoint(px, py)
        ?.closest('[data-slot="side-nav-flyout"]'),
    [box.x + box.width / 2, box.y + box.height / 2],
  );
  expect(hit).toBe(true);
});

// Pinned chrome is opaque and draws no edge of its own; --tabbar-h is the
// bar's row alone.
test("at 390 px the top bar and the bottom bar draw no edge, and --tabbar-h is the bar's row", async ({
  page,
}) => {
  await open(page, OVERVIEW, 390);
  const edges = await page.evaluate(() => ({
    top: getComputedStyle(
      document.querySelector('[data-slot="app-shell-topbar"]')!,
    ).borderBottomWidth,
    bar: getComputedStyle(document.querySelector('[data-slot="bottom-nav"]')!)
      .borderTopWidth,
  }));
  expect(edges).toEqual({ top: "0px", bar: "0px" });
  const row = (await page
    .locator('[data-slot="bottom-nav-row"]')
    .boundingBox())!;
  await expect
    .poll(async () => parseFloat(await rootVar(page, "--tabbar-h")))
    .toBeCloseTo(row.height, 0);
});

// With scroll="main" the bar is a grid row: hidden for the keyboard it
// leaves the row instead of sliding away and leaving an empty strip.
test("scroll=main: the bar hidden for the keyboard leaves its row, main reaches the screen's end", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl(SCROLL_MAIN), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const bar = page.locator('[data-slot="app-shell-bottom-bar"]');
  await bar.evaluate((el) => el.setAttribute("data-hidden", ""));
  await expect(bar).toBeHidden();
  const main = (await page
    .locator('[data-slot="app-shell-main"]')
    .boundingBox())!;
  expect(main.y + main.height).toBeCloseTo(844, 0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollHeight === window.innerHeight,
    ),
  ).toBe(true);
});

// dir="rtl" on the shell element itself: the drawer still enters from the
// inline start (the right).
test("with dir=rtl on the shell itself the drawer slides in from the right at 390 px", async ({
  page,
}) => {
  // The kit runs with reduced motion; the slide is what this proves.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, OVERVIEW, 390);
  await shell(page).evaluate((el) => el.setAttribute("dir", "rtl"));
  await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
  const start = await page
    .locator('[data-slot="app-shell-nav-panel"]')
    .evaluate((el) => {
      const slide = el
        .getAnimations()
        .find((a) => (a as CSSTransition).transitionProperty === "translate");
      if (!slide) return null;
      slide.pause();
      slide.currentTime = 0;
      return el.getBoundingClientRect().x;
    });
  expect(start).not.toBeNull();
  // At t=0 the panel starts beyond the right edge of the box fixed elements
  // are laid out in.
  const { right } = await fixedBox(page);
  expect(start!).toBeGreaterThanOrEqual(right - 1);
});
