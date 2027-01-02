/**
 * AppShell frame: the mode per width, the drawer behind More (focus moves in,
 * Tab stays inside, Escape closes and returns focus), the skip link, scroll
 * padding under the sticky top bar, the sticky form footer resting on the
 * bottom bar with scroll="main", the shell tokens it publishes on html
 * (--tabbar-h, --fab-overhang), scroll="main" holding positioned content
 * inside main, and the navigation pinned to the inline
 * start on an ultrawide screen with the page column centred beside it. Then
 * the frame's structure: head and foot that stand still around the scrolling
 * list, the bars' fades, the drawer's exit, safe areas, low windows, print,
 * the top links and where the sidebar starts. And the page as a sheet: its
 * ground, its corners and its soft lower edge with either scroller.
 */
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { apart, beneath, column, type Rgb } from "./_helpers/pixels";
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

/**
 * Makes the shell itself this wide. Its steps go by its own width, which a
 * classic scrollbar or a reserved gutter keeps under the window's.
 */
async function shellWide(page: Page, width: number, height = 700) {
  const missing = async () =>
    width -
    (await page
      .locator('[data-slot="app-shell"]')
      .evaluate((el) => Math.round(el.getBoundingClientRect().width)));
  await page.setViewportSize({ width, height });
  const gutter = await missing();
  if (gutter) await page.setViewportSize({ width: width + gutter, height });
  await expect.poll(missing, `the shell at ${width} px`).toBe(0);
}

const OVERVIEW = "components-page-frames-appshell--overview";
const RTL = "components-page-frames-appshell--rtl";
const SCROLL_MAIN = "components-page-frames-appshell--scroll-main";
const SAME_PAGE = "components-page-frames-appshell--same-page";
const AS_IT_COMES = "components-page-frames-appshell--as-it-comes";
const FORMER_LOOK = "components-page-frames-appshell--former-look";
const PLAYGROUND = "components-page-frames-appshell--playground";
const BANNER = "components-page-frames-appshell--banner-notice";
const PENDING = "components-page-frames-appshell--pending";
const SIDEBAR_FROM = "components-page-frames-appshell--sidebar-from";
const RAIL_FROM = "components-page-frames-appshell--rail-from";
const SELECTION_DOCK = "components-page-frames-appshell--selection-dock";
const TOP = "components-page-frames-appshell--top-navigation";
const BAR_LINE = "components-page-frames-appshell--bar-line";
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
  // Focus starts at the place the person is at.
  await expect(
    panel.locator('[data-slot="side-nav-link"][aria-current="page"]'),
  ).toBeFocused();
  // More stands at the inline end: the drawer comes from there.
  const { right, width: vw } = await fixedBox(page);
  await expect
    .poll(async () => {
      const box = (await panel.boundingBox())!;
      return Math.round(box.x + box.width - right);
    })
    .toBe(0);
  const box = await panel.boundingBox();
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

test("under dir=rtl on a phone More's drawer stands at the left, its side", async ({
  page,
}) => {
  await open(page, RTL, 390);
  await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
  const panel = page.locator('[data-slot="app-shell-nav-panel"]');
  await expect(panel).toBeVisible();
  const { left } = await fixedBox(page);
  await expect.poll(async () => (await panel.boundingBox())!.x).toBe(left);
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
  // Over a sheet the bar has more room; a phone has no sheet.
  expect((await size("app-shell-topbar")).height).toBeCloseTo(68, 0);
  expect((await size("app-shell-nav-panel")).width).toBeCloseTo(240, 0);
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(shell(page)).toHaveAttribute("data-navigation", "rail");
  expect((await size("app-shell-nav-panel")).width).toBeCloseTo(96, 0);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect
    .poll(async () => (await size("app-shell-topbar")).height)
    .toBeCloseTo(56, 0);
});

// The story's page is an app's own frame: it carries data-page-shell and reads
// the names the root lifts for it, stepped by the window. The widths are where
// the window and the main area beside a rail or a sidebar take different steps.
// Such a frame centres itself: the bar's start is over it in the widest window
// too. The bar's end is in the frame's corner unless topbarAlign is "column".
for (const width of [390, 700, 1100, 1240, 1920, 3440]) {
  test(`the top bar stands on the edges of an app's own page frame at ${width} px`, async ({
    page,
  }) => {
    await open(page, OVERVIEW, width);
    const off = (edges: number) =>
      page.evaluate((count) => {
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
        return Math.max(
          ...bar.slice(0, count).map((edge, i) => Math.abs(edge - frame[i]!)),
        );
      }, edges);
    await expect.poll(() => off(1)).toBeLessThanOrEqual(0.5);
    await shell(page).evaluate((el) =>
      el.setAttribute("data-topbar-align", "column"),
    );
    await expect.poll(() => off(2)).toBeLessThanOrEqual(0.5);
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

test("a page without a PageShell that names only --page-max keeps the bar over its middle at 3440 px", async ({
  page,
}) => {
  await open(page, OVERVIEW, 3440);
  const row = page.locator('[data-slot="app-shell-topbar-row"]');
  const start = await row.evaluate((el) => {
    document
      .querySelector("[data-page-shell]")!
      .removeAttribute("data-page-shell");
    const root = document.documentElement.style;
    root.setProperty("--page-max", "1300px");
    root.setProperty("--page-pad", "20px");
    return (el.getBoundingClientRect().width - 1300) / 2 + 20;
  });
  const off = async () =>
    parseFloat(
      await row.evaluate((el) => getComputedStyle(el).paddingInlineStart),
    );
  await expect
    .poll(async () => Math.abs((await off()) - start))
    .toBeLessThanOrEqual(0.5);
  // A frame of its own that stands near the navigation says how near.
  await page.evaluate(() =>
    document.documentElement.style.setProperty("--au-page-gutter-max", "8rem"),
  );
  await expect.poll(off).toBeCloseTo(148, 0);
});

test("scroll=main: the top inset is 0 inside main and stays on html", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 1280);
  expect(parseFloat(await rootVar(page, "--au-app-shell-inset-top"))).toBe(68);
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

// A field held the bar away. The press that leaves the field must not bring it
// back at once: the footer above it would move off under the pointer.
test.describe("under a coarse pointer", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("scroll=main: the first press after typing reaches the footer's button", async ({
    page,
  }) => {
    await open(page, SCROLL_MAIN, 390);
    const bar = page.locator('[data-slot="app-shell-bottom-bar"]');
    await page.locator("[data-stand-in]").evaluate((el) => {
      const field = document.createElement("input");
      field.setAttribute("aria-label", "Note");
      el.prepend(field);
    });
    await page.getByRole("textbox", { name: "Note" }).fill("Bring a ladder");
    await expect(bar).toHaveAttribute("data-hidden", "");
    const save = page.getByRole("button", { name: "Save job" });
    const at = (await save.boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    // Held longer than the bar waits after a field loses its focus.
    await page.waitForTimeout(400);
    expect((await save.boundingBox())!.y).toBe(at.y);
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
    await expect(bar).not.toHaveAttribute("data-hidden", "");
  });
});

// dir="rtl" on the shell element itself: More's drawer enters from the inline
// end (the left).
test("with dir=rtl on the shell itself the drawer slides in from the left at 390 px", async ({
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
      return el.getBoundingClientRect().right;
    });
  expect(start).not.toBeNull();
  // At t=0 the panel ends before the left edge of the box fixed elements are
  // laid out in.
  const { left } = await fixedBox(page);
  expect(start!).toBeLessThanOrEqual(left + 1);
});

// ── The panel: head and foot stand still, the list between them scrolls ──

const slot = (page: Page, name: string) =>
  page.locator(`[data-slot="${name}"]`);
/** The opacity of a bar's fade, a pseudo element. */
const fade = (page: Page, name: string, side: "::before" | "::after") =>
  slot(page, name).evaluate(
    (el, pseudo) => getComputedStyle(el, pseudo).opacity,
    side,
  );

test("rail: the foot is on screen, items stand on the panel's centre, nothing scrolls sideways", async ({
  page,
}) => {
  await open(page, OVERVIEW, 900);
  await page.setViewportSize({ width: 900, height: 600 });
  await expect(shell(page)).toHaveAttribute("data-navigation", "rail");
  const foot = (await slot(page, "app-shell-nav-foot").boundingBox())!;
  expect(foot.y + foot.height).toBeLessThanOrEqual(600);
  const m = await slot(page, "app-shell-nav-panel").evaluate((panel) => {
    const nav = panel.querySelector<HTMLElement>('[data-slot="side-nav"]')!;
    const box = panel.getBoundingClientRect();
    const centre = (el: Element) => {
      const b = el.getBoundingClientRect();
      return b.x + b.width / 2 - box.x;
    };
    const icons = nav.querySelectorAll(
      '[data-slot="side-nav-list"] > li > * > [data-slot="side-nav-icon"]',
    );
    return {
      // The panel's content, without its 1 px edge and the list's scrollbar.
      panel: nav.clientWidth / 2,
      items: Array.from(icons, centre),
      brand: centre(panel.querySelector('[data-slot="brand-mark"]')!),
      sideways: [panel, nav].map((el) => el.scrollWidth - el.clientWidth),
    };
  });
  expect(m.items.length).toBeGreaterThan(2);
  for (const x of m.items)
    expect(Math.abs(x - m.panel)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(m.brand - m.panel)).toBeLessThanOrEqual(8);
  expect(m.sideways).toEqual([0, 0]);
});

test("rail: a label stands nearer to its own icon than to the next one", async ({
  page,
}) => {
  await open(page, OVERVIEW, 900);
  const { inside, between } = await page
    .locator('[data-layout="rail"] [data-slot="side-nav-list"]')
    .evaluate((list) => {
      const rect = (li: Element, sel: string) =>
        li.querySelector(sel)!.getBoundingClientRect();
      const [a, b] = Array.from(list.children);
      const label = rect(a!, ':scope > * > [data-slot="side-nav-label"]');
      return {
        inside: label.top - rect(a!, '[data-slot="side-nav-icon"] svg').bottom,
        between: rect(b!, '[data-slot="side-nav-icon"] svg').top - label.bottom,
      };
    });
  expect(between).toBeGreaterThan(inside + 4);
});

test("sidebar: only the list scrolls, and head and foot fade while rows run beneath", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  await page.setViewportSize({ width: 1280, height: 360 });
  const head = slot(page, "app-shell-nav-head");
  const foot = slot(page, "app-shell-nav-foot");
  const nav = page.locator(
    '[data-slot="app-shell-nav-panel"] > [data-slot="side-nav"]',
  );
  await expect(foot).toHaveAttribute("data-scrolled", "");
  await nav.evaluate((el) => (el.scrollTop = 0));
  await expect(head).not.toHaveAttribute("data-scrolled");
  const before = [await head.boundingBox(), await foot.boundingBox()];
  expect(before[1]!.y + before[1]!.height).toBeLessThanOrEqual(360);
  await nav.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(head).toHaveAttribute("data-scrolled", "");
  await expect(foot).not.toHaveAttribute("data-scrolled");
  await expect
    .poll(() => fade(page, "app-shell-workspace", "::after"))
    .toBe("1");
  expect([await head.boundingBox(), await foot.boundingBox()]).toEqual(before);
});

test("sidebar: brand and icons share the start edge, and every pill is one width", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  const x = async (sel: string) =>
    (await page
      .locator(`[data-slot="app-shell-nav-panel"] ${sel}`)
      .first()
      .boundingBox())!;
  const brand = await x('[data-slot="brand-mark"]');
  const icon = await x('[data-slot="side-nav-icon"]');
  expect(Math.abs(brand.x - icon.x)).toBeLessThanOrEqual(1);
  const parent = await x('[data-slot="side-nav-link"][data-has-toggle]');
  const child = await x(
    '[data-slot="side-nav-children"] [data-slot="side-nav-link"]',
  );
  expect(child.x).toBeCloseTo(parent.x, 0);
  expect(child.width).toBeCloseTo(parent.width, 0);
});

// ── The bars ──

test("the bars fade only while content runs beneath them, and scroll padding clears the fade", async ({
  page,
}) => {
  await open(page, OVERVIEW, 390);
  const top = slot(page, "app-shell-topbar");
  const bar = slot(page, "app-shell-bottom-bar");
  await expect(top).not.toHaveAttribute("data-scrolled");
  await expect(bar).toHaveAttribute("data-scrolled", "");
  expect(await fade(page, "app-shell-topbar", "::after")).toBe("0");
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect(top).toHaveAttribute("data-scrolled", "");
  await expect(bar).not.toHaveAttribute("data-scrolled");
  await expect.poll(() => fade(page, "app-shell-topbar", "::after")).toBe("1");
  await expect
    .poll(() => fade(page, "app-shell-bottom-bar", "::before"))
    .toBe("0");
  const inset = parseFloat(await rootVar(page, "--au-app-shell-inset-top"));
  await expect(page.locator("html")).toHaveCSS(
    "scroll-padding-top",
    `${inset + 24}px`,
  );
});

test("scroll=main: an action bar resting on the bottom bar is not washed over by its fade", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 390);
  await expect(slot(page, "app-shell-bottom-bar")).toHaveAttribute(
    "data-scrolled",
    "",
  );
  expect(await fade(page, "app-shell-bottom-bar", "::before")).toBe("0");
});

test("the home link is as wide as the brand, not as the free room beside it", async ({
  page,
}) => {
  await open(page, OVERVIEW, 390);
  const home = page.locator(
    '[data-slot="app-shell-topbar"] [data-slot="app-shell-home"]',
  );
  expect((await home.boundingBox())!.width).toBeLessThanOrEqual(133);
  await shell(page).evaluate((el) =>
    el.style.setProperty("--au-app-shell-brand-width", "10rem"),
  );
  await expect
    .poll(async () => (await home.boundingBox())!.width)
    .toBeCloseTo(160, 0);
});

test("a written name never costs the phone's bar a second row, and has more room where the row has it", async ({
  page,
}) => {
  // No title in the bar: the home link stands in the row itself.
  await openLook(page, BAR_TITLE, "titleInBar:never");
  const home = page.locator(
    '[data-slot="app-shell-topbar"] [data-slot="app-shell-home"]',
  );
  await home.evaluate((el) => {
    const name = document.createElement("span");
    name.dataset["slot"] = "brand-mark-name";
    name.textContent = "Kundendienstplattform";
    el.append(name);
  });
  expect(
    (await slot(page, "app-shell-topbar").boundingBox())!.height,
  ).toBeCloseTo(56, 0);
  await page.setViewportSize({ width: 620, height: 800 });
  await expect
    .poll(async () => (await home.boundingBox())!.width)
    .toBeCloseTo(224, 0);
});

for (const look of ["tint", "raised"])
  test(`at 320 px bottomCells="fit" shows every word of the bottom bar whole and off the edge: ${look}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(
      `${storyUrl(PLAYGROUND)}&args=actionLook:${look};bottomCells:fit`,
      {
        waitUntil: "load",
      },
    );
    await expect(shell(page)).toHaveAttribute("data-navigation", "bottom");
    await page.evaluate(() => document.fonts.ready);
    const words = () =>
      page.locator('[data-slot="bottom-nav-label"]').evaluateAll((labels) =>
        labels.map((label) => {
          // The word's own width: the same label once more, with nothing that cuts it.
          const probe = label.cloneNode(true) as HTMLElement;
          probe.style.cssText =
            "position:absolute;inline-size:max-content;max-inline-size:none";
          label.parentElement!.append(probe);
          const need = probe.getBoundingClientRect().width;
          probe.remove();
          const box = label.getBoundingClientRect();
          return {
            word: label.textContent,
            spare: box.width - need,
            left: box.left,
            right: innerWidth - box.right,
          };
        }),
      );
    const check = async () => {
      for (const { word, spare, left, right } of await words()) {
        expect(spare, word ?? "").toBeGreaterThan(-0.05);
        expect(Math.min(left, right), word ?? "").toBeGreaterThanOrEqual(4);
      }
    };
    await check();
    // The current page's word is heavier, and the longest of them here.
    const dashboard = page.locator('[data-slot="bottom-nav-cell"]').first();
    await dashboard.click();
    await expect(dashboard).toHaveAttribute("data-current", /.*/);
    await check();
  });

test("at 320 px the bar with a menu button, a search, an action and the account is one row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${storyUrl(PLAYGROUND)}&args=bottomBar:!false`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-navigation", "drawer");
  const row = slot(page, "app-shell-topbar-row");
  expect((await row.boundingBox())!.height).toBeCloseTo(56, 0);
  const tops = await row.evaluate((el) =>
    [...el.children]
      .map((c) => c.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => Math.round(r.top + r.height / 2)),
  );
  expect(new Set(tops).size).toBe(1);
  // The wordmark has no room there: the square mark stands in, whole.
  const home = row.locator('[data-slot="app-shell-home"]');
  await expect(home.locator('[data-form="mark"]')).toBeVisible();
  for (const full of await home.locator('[data-form="full"]').all())
    await expect(full).toBeHidden();
  const mark = (await home.locator('[data-form="mark"]').boundingBox())!;
  const room = (await home.boundingBox())!;
  expect(mark.width).toBeCloseTo(28, 0);
  expect(mark.x).toBeGreaterThanOrEqual(room.x);
  expect(mark.x + mark.width).toBeLessThanOrEqual(room.x + room.width);
});

/** A brand of the app's own in the bar: a mark and a name that can be cut. */
const ownBrand = (page: Page, name: string, size = 36) =>
  slot(page, "app-shell-topbar-row")
    .locator('[data-slot="app-shell-home"]')
    .evaluate(
      (home, [words, px]) => {
        home.innerHTML = `<span class="app-shell-brand" data-slot="app-shell-brand"><span class="app-shell-brand-parts"><span style="display:flex;align-items:center;gap:${words ? 12 : 0}px"><svg width="${px}" height="${px}" style="flex:none"></svg><span data-name class="truncate" style="min-width:0"></span></span></span></span>`;
        home.querySelector("[data-name]")!.textContent = words;
      },
      [name, size] as const,
    );

for (const width of [320, 390])
  test(`at ${width} px a brand of the app's own gives way before the bar breaks: beside a title and alone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${storyUrl(PLAYGROUND)}&args=bottomBar:!false`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-navigation", "drawer");
    await shell(page).evaluate((el) =>
      el.style.setProperty("--au-app-shell-brand-width", "14rem"),
    );
    await ownBrand(page, "Fieldwork of the northern district");
    const seen = await slot(page, "app-shell-topbar-row").evaluate((row) => {
      const home = row.querySelector<HTMLElement>(
        '[data-slot="app-shell-home"]',
      )!;
      const read = () => {
        const end = home.getBoundingClientRect().right;
        const next = [...row.children]
          .filter((el) => !el.contains(home))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.left > 60);
        return {
          row: Math.round(row.getBoundingClientRect().height),
          room: Math.round(Math.min(...next.map((r) => r.left)) - end) >= 0,
          mark: home.querySelector("svg")!.getBoundingClientRect().right <= end,
          name:
            home.querySelector("[data-name]")!.getBoundingClientRect().right <=
            end + 0.5,
        };
      };
      const besideTitle = read();
      // A logo that cannot shrink ends with the snippet's box.
      const clips = getComputedStyle(
        home.querySelector('[data-slot="app-shell-brand"]')!,
      ).overflowX;
      // The markup of a bar without a title: the home link stands in the row itself.
      home.closest('[data-slot="app-shell-lead"]')!.replaceWith(home);
      return { besideTitle, alone: read(), clips };
    });
    const whole = { row: 56, room: true, mark: true, name: true };
    expect(seen).toEqual({ besideTitle: whole, alone: whole, clips: "clip" });
  });

for (const width of [390, 700])
  test(`at ${width} px the scope stands right after a brand of the app's own, however narrow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${storyUrl(SCOPE)}&args=navigation:drawer`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    await ownBrand(page, "");
    const read = () =>
      slot(page, "app-shell-topbar-row").evaluate((row) => ({
        // How many rows the bar's parts stand in.
        rows: new Set(
          [...row.children]
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 0)
            .map((r) => Math.round(r.top + r.height / 2)),
        ).size,
        gap:
          row
            .querySelector('[data-slot="app-shell-scope"] button')!
            .getBoundingClientRect().left -
          row
            .querySelector('[data-slot="app-shell-home"]')!
            .getBoundingClientRect().right,
      }));
    const mark = await read();
    expect(mark.gap).toBeCloseTo(8, 0);
    expect(mark.rows).toBe(1);
    await ownBrand(page, "Fieldwork of the northern district");
    const named = await read();
    expect(named.gap).toBeCloseTo(8, 0);
    expect(named.rows).toBe(1);
  });

test("the search stands at the end beside the actions, and its width is a hook", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1440);
  const command = slot(page, "app-shell-command");
  const box = (await command.boundingBox())!;
  const next = (await slot(page, "app-shell-actions").boundingBox())!;
  expect(box.width).toBeCloseTo(384, 0);
  expect(next.x - (box.x + box.width)).toBeLessThanOrEqual(9);
  await shell(page).evaluate((el) =>
    el.style.setProperty("--au-app-shell-command-width", "20rem"),
  );
  await expect
    .poll(async () => (await command.boundingBox())!.width)
    .toBeCloseTo(320, 0);
});

for (const args of [
  "",
  "about:client",
  "about:client;titleInBar:always;page:long",
  "page:settings;titleInBar:always",
  "navigation:drawer;about:client",
  "navigation:top;about:client",
  "navigation:sidebar;about:client;titleInBar:always;page:long",
])
  test(`from 40rem the search is a field and the bar one line: ${args || "a year"}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.goto(`${storyUrl(SCOPE)}&args=${args}`, { waitUntil: "load" });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    const docked = args.includes("sidebar");
    for (const width of [639, 640, 700, 744, 800, 831, 832, 896, 960, 1008]) {
      await shellWide(page, width);
      const field = width >= (docked ? 832 : 640);
      const read = () =>
        slot(page, "app-shell-topbar-row").evaluate((row) => {
          const parts = [...row.children]
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 0);
          const command = row.querySelector('[data-slot="app-shell-command"]')!;
          return {
            field: !command.hasAttribute("data-icon-only"),
            lines: new Set(parts.map((r) => Math.round(r.top + r.height / 2)))
              .size,
            // Nothing lies on its neighbour or stands out of the bar.
            clash: parts.some(
              (r, at) =>
                r.right >
                (parts[at + 1]?.left ?? row.getBoundingClientRect().right) + 1,
            ),
          };
        });
      await expect
        .poll(read, `${width} px`)
        .toEqual(
          width < 640
            ? expect.objectContaining({ field })
            : { field, lines: 1, clash: false },
        );
      // The links in a `top` bar keep their room before the search does.
      const least =
        args.includes("top") && width >= 896
          ? 160
          : args.includes("settings")
            ? 256
            : 224;
      const { width: wide } = (await slot(
        page,
        "app-shell-command",
      ).boundingBox())!;
      if (field) expect(wide, `${width} px`).toBeGreaterThanOrEqual(least - 1);
    }
  });

for (const navigation of ["drawer", "top"])
  test(`on a tablet a brand of the app's own is whole where the row has the room: ${navigation}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 700 });
    await page.goto(`${storyUrl(SCOPE)}&args=navigation:${navigation}`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    const read = () =>
      slot(page, "app-shell-topbar-row").evaluate((row) => {
        const home = row
          .querySelector('[data-slot="app-shell-home"]')!
          .getBoundingClientRect();
        const next = row
          .querySelector('[data-slot="app-shell-scope"] button')!
          .getBoundingClientRect();
        return { wide: home.width, gap: next.left - home.right };
      });
    await ownBrand(page, "Fieldwork north");
    const short = (await read()).wide;
    expect(short).toBeGreaterThan(132);
    for (const width of [832, 960, 1023, 1024]) {
      await shellWide(page, width);
      await expect
        .poll(async () => {
          const { wide, gap } = await read();
          return [Math.round(wide - short), Math.round(gap)];
        }, `${width} px`)
        .toEqual([0, 8]);
    }
    // Where the room ends the menu button's bar cuts it, beside links the scope is cut. Neither lies on the other.
    await page.setViewportSize({ width: 1200, height: 700 });
    await ownBrand(page, "Fieldwork of the northern district");
    const whole = (await read()).wide;
    for (const width of [900, 744, 640]) {
      await shellWide(page, width);
      await expect
        .poll(async () => Math.round((await read()).gap), `${width} px`)
        .toBe(8);
      const { wide } = await read();
      if (navigation === "top") expect(wide).toBeCloseTo(whole, 0);
      else expect(wide, `${width} px`).toBeLessThan(whole - 8);
    }
  });

test("on a desktop a long brand of the app's own ends before a long scope", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.goto(`${storyUrl(SCOPE)}&args=navigation:drawer;about:client`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await shellWide(page, 1024);
  await ownBrand(page, "Fieldwork of the northern district");
  const gap = () =>
    slot(page, "app-shell-topbar-row").evaluate((row) =>
      Math.round(
        row
          .querySelector('[data-slot="app-shell-scope"] button')!
          .getBoundingClientRect().left -
          row
            .querySelector('[data-slot="app-shell-home"]')!
            .getBoundingClientRect().right,
      ),
    );
  await expect.poll(gap).toBe(8);
  // A scope that takes the whole bar leaves the focused link a mark's width.
  await slot(page, "app-shell-scope")
    .locator("button")
    .evaluate((el) => (el.style.minInlineSize = "40rem"));
  await page.keyboard.press("Tab");
  const home = slot(page, "app-shell-topbar-row").locator(
    '[data-slot="app-shell-home"]',
  );
  await home.focus();
  await expect
    .poll(async () => (await home.boundingBox())!.width)
    .toBeGreaterThanOrEqual(28);
});

test("from a tablet on a logo and a brand that wraps are as wide as the brand's width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto(`${storyUrl(SCOPE)}&args=navigation:drawer`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await ownBrand(page, "");
  await slot(page, "app-shell-topbar-row")
    .locator(".app-shell-brand-parts")
    .evaluate((brand) => {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="120"/>';
      brand.innerHTML = `<img alt="" style="max-width:100%;height:auto" src="data:image/svg+xml,${encodeURIComponent(svg)}">`;
    });
  const wide = async () =>
    Math.round(
      (await slot(page, "app-shell-topbar-row")
        .locator('[data-slot="app-shell-home"]')
        .boundingBox())!.width,
    );
  const widths = async (px: number) => {
    for (const width of [1440, 1024, 900, 744]) {
      await shellWide(page, width);
      await expect.poll(wide, `${width} px`).toBe(px);
    }
  };
  await widths(132);
  // An icon and a name without a box around them stay side by side.
  const beside = await slot(page, "app-shell-topbar-row")
    .locator(".app-shell-brand-parts")
    .evaluate((brand) => {
      const img = brand.querySelector("img")!;
      img.style.width = img.style.height = "28px";
      const name = brand.appendChild(document.createElement("b"));
      name.textContent = "Fieldwork";
      return (
        name.getBoundingClientRect().left - img.getBoundingClientRect().right
      );
    });
  expect(beside).toBeGreaterThanOrEqual(-1);
  // Words that can wrap do, and the width is the app's to set.
  await slot(page, "app-shell-topbar-row")
    .locator(".app-shell-brand-parts")
    .evaluate((brand) => {
      brand.textContent = "Fieldwork of the northern district";
    });
  await widths(132);
  // Also over a last line that ends in dots.
  await slot(page, "app-shell-topbar-row")
    .locator(".app-shell-brand-parts")
    .evaluate((brand) => {
      brand.innerHTML =
        '<span><b style="display:block">Fieldwork of the northern district</b><small class="truncate" style="display:block">North depot</small></span>';
    });
  await widths(132);
  await shell(page).evaluate((el) =>
    el.style.setProperty("--au-app-shell-brand-width", "10rem"),
  );
  await widths(160);
});

test("on a tablet a name over a second line is whole where there is room, and takes no height once it has left", async ({
  page,
}) => {
  const open = async (args: string) => {
    await page.setViewportSize({ width: 960, height: 700 });
    await page.goto(`${storyUrl(SCOPE)}&args=navigation:drawer${args}`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    const row = slot(page, "app-shell-topbar-row");
    const without = (await row.boundingBox())!.height;
    await row.locator(".app-shell-brand-parts").evaluate((parts) => {
      parts.innerHTML =
        '<span><b style="display:block">Fieldwork north</b><small style="display:block">North depot, since 1998</small></span>';
    });
    return { row, without };
  };
  const { row } = await open("");
  await shellWide(page, 960);
  // Nothing of the second line lies outside the box that would cut it.
  expect(
    await row.locator(".app-shell-brand").evaluate((brand) => {
      const small = brand.querySelector("small")!.getBoundingClientRect();
      const box = brand.getBoundingClientRect();
      return Math.max(small.bottom - box.bottom, small.right - box.right);
    }),
  ).toBeLessThanOrEqual(0.5);
  const gone = await open(";about:client");
  await shellWide(page, 744);
  await expect
    .poll(
      async () =>
        (await gone.row.locator('[data-slot="app-shell-home"]').boundingBox())!
          .width,
    )
    .toBe(0);
  expect((await gone.row.boundingBox())!.height).toBeCloseTo(gone.without, 0);
});

test("on a tablet a title takes the room of a brand of the app's own, not more", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await page.goto(
    `${storyUrl(SCOPE)}&args=navigation:drawer;titleInBar:always;page:jobs`,
    { waitUntil: "load" },
  );
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await ownBrand(page, "Fieldwork of the northern district");
  await expect(slot(page, "app-shell-title")).toHaveAttribute("data-shown", "");
  const lead = async () =>
    Math.round(
      (await slot(page, "app-shell-topbar-row")
        .locator('[data-slot="app-shell-lead"]')
        .boundingBox())!.width,
    );
  const desktop = await lead();
  for (const width of [1023, 832, 744]) {
    await shellWide(page, width);
    await expect.poll(lead, `${width} px`).toBe(desktop);
  }
});

test("on a tablet the search grows with the bar", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await page.goto(`${storyUrl(SCOPE)}&args=navigation:drawer`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  for (const [width, wide] of [
    [744, 224],
    [832, 276],
    [960, 384],
    [1023, 384],
  ] as const) {
    await shellWide(page, width);
    await expect
      .poll(
        async () =>
          Math.round(
            (await slot(page, "app-shell-command").boundingBox())!.width,
          ),
        `${width} px`,
      )
      .toBe(wide);
  }
});

test("beside links the scope keeps its width, because the links scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto(`${storyUrl(SCOPE)}&args=navigation:top;about:client`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const wide = async () =>
    Math.round((await slot(page, "app-shell-scope").boundingBox())!.width);
  const whole = await wide();
  expect(whole).toBeGreaterThan(200);
  for (const width of [1023, 960, 896]) {
    await shellWide(page, width);
    await expect.poll(wide, `${width} px`).toBe(whole);
  }
});

test("a title left out beside a scope comes back when the scope has gone", async ({
  page,
}) => {
  await openRecord(
    page,
    650,
    "titleInBar:always;backInBar:never;longTitle:!true;scoped:!true",
    false,
  );
  await shellWide(page, 650, 800);
  const title = slot(page, "app-shell-title");
  await expect(title).not.toHaveAttribute("data-shown");
  await page.evaluate(
    ([storyId]) =>
      (
        window as unknown as {
          __STORYBOOK_ADDONS_CHANNEL__: {
            emit: (name: string, data: unknown) => void;
          };
        }
      ).__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
        storyId,
        updatedArgs: { scoped: false },
      }),
    [BACK_IN_BAR],
  );
  await expect(slot(page, "app-shell-scope")).toHaveCount(0);
  await expect(title).toHaveAttribute("data-shown", "");
});

test("on a tablet a title leaves whole before it cuts the scope to a stump", async ({
  page,
}) => {
  const open = async (width: number, args: string) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(
      `${storyUrl(SCOPE)}&args=about:client;titleInBar:always;${args}`,
      { waitUntil: "load" },
    );
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    await shellWide(page, width);
    await page.waitForTimeout(300);
    return {
      title: await slot(page, "app-shell-title").evaluate((el) =>
        el.hasAttribute("data-shown"),
      ),
      cut: await slot(page, "app-shell-scope")
        .locator(".truncate")
        .evaluate((el) => el.scrollWidth > el.clientWidth),
      scope: (await slot(page, "app-shell-scope").boundingBox())!.width,
    };
  };
  expect(await open(744, "page:long")).toMatchObject({
    title: false,
    cut: false,
  });
  expect(await open(744, "page:jobs")).toMatchObject({ title: true });
  const both = await open(832, "page:long");
  expect(both.title).toBe(true);
  expect(both.scope).toBeGreaterThanOrEqual(143);
});

for (const navigation of ["auto", "drawer"])
  test(`in a full bar the arrow and the title come to rest, the same from either side: ${navigation}`, async ({
    page,
  }) => {
    await openRecord(
      page,
      1000,
      `navigation:${navigation};scoped:!true;longTitle:!true`,
    );
    await scrollRecord(page, 300);
    const seen = await page.evaluate(async () => {
      const shell = document.querySelector<HTMLElement>(
        '[data-slot="app-shell"]',
      )!;
      const actions = shell.querySelector<HTMLElement>(
        '[data-slot="app-shell-actions"]',
      )!;
      const frames = async (count: number) => {
        for (let i = 0; i < count; i++)
          await new Promise((done) => requestAnimationFrame(done));
      };
      const lead = shell.querySelector<HTMLElement>(
        '[data-slot="app-shell-topbar"] [data-slot="app-shell-lead"]',
      )!;
      const state = () =>
        [
          lead.hasAttribute("data-back"),
          lead.hasAttribute("data-alone"),
          lead.querySelector("[data-shown]") !== null,
        ].join();
      let changes = 0;
      new MutationObserver((all) => (changes += all.length)).observe(shell, {
        subtree: true,
        attributes: true,
        attributeFilter: [
          "data-back",
          "data-alone",
          "data-tight",
          "data-shown",
        ],
      });
      const restless: string[] = [];
      const differ: string[] = [];
      for (const room of [0, 270, 290, 320]) {
        actions.style.minInlineSize = `${room}px`;
        const down = new Map<number, string>();
        const widths = [980, 920, 860, 800, 760, 720, 680, 660, 640];
        for (const width of [...widths, ...[...widths].reverse()]) {
          shell.style.inlineSize = `${width}px`;
          await frames(8);
          changes = 0;
          await frames(10);
          if (changes) restless.push(`${room} at ${width}: ${changes}`);
          const before = down.get(width);
          if (before === undefined) down.set(width, state());
          else if (before !== state())
            differ.push(`${room} at ${width}: ${before} or ${state()}`);
        }
      }
      return { restless, differ };
    });
    expect(seen).toEqual({ restless: [], differ: [] });
  });

test("on a desktop the arrow alone keeps its own column beside a scope", async ({
  page,
}) => {
  await openRecord(page, 1200, "scoped:!true;titleInBar:never");
  await scrollRecord(page, 300);
  await expect(arrow(page)).toBeVisible();
  await expect
    .poll(
      async () =>
        (await slot(page, "app-shell-lead").first().boundingBox())!.width,
    )
    .toBeLessThan(40);
});

test("an app can keep the search an icon on a small tablet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 744, height: 700 });
  await page.goto(`${storyUrl(SCOPE)}&args=commandFieldFrom:wide`, {
    waitUntil: "load",
  });
  const command = slot(page, "app-shell-command");
  await expect(command).toHaveAttribute("data-icon-only", "");
  await shellWide(page, 832);
  await expect(command).not.toHaveAttribute("data-icon-only");
});

test("the glyphs, not their boxes, stand on the bar's text edges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${storyUrl(PLAYGROUND)}&args=navigation:drawer`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-navigation", "drawer");
  const m = await slot(page, "app-shell-topbar-row").evaluate((row) => {
    const cs = getComputedStyle(row);
    const box = row.getBoundingClientRect();
    const at = (sel: string) => row.querySelector(sel)!.getBoundingClientRect();
    return {
      start:
        at('[data-slot="app-shell-menu-button"] svg').left -
        (box.left + parseFloat(cs.paddingLeft)),
      end:
        at('[data-slot="app-shell-account"] button > span').right -
        (box.right - parseFloat(cs.paddingRight)),
    };
  });
  expect(Math.abs(m.start)).toBeLessThanOrEqual(1);
  expect(Math.abs(m.end)).toBeLessThanOrEqual(1);
});

test("the shell's own buttons are 44 px and show the shell's focus ring", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  const toggle = slot(page, "app-shell-collapse-toggle");
  await shell(page).evaluate((el) =>
    el.style.setProperty("--au-app-shell-nav-focus-ring", "rgb(1, 2, 3)"),
  );
  await page.keyboard.press("Tab");
  await toggle.focus();
  await expect(toggle).toHaveCSS("outline-color", "rgb(1, 2, 3)");
  await expect(toggle).toHaveCSS("outline-width", "2px");
  const box = (await toggle.boundingBox())!;
  expect([box.width, box.height]).toEqual([44, 44]);
});

// ── Access ──

test("scroll=main: main shows a focus ring when the keyboard reaches it", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 1280);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const main = slot(page, "app-shell-main");
  await expect(main).toBeFocused();
  await expect(main).toHaveCSS("outline-style", "solid");
  await expect(main).toHaveCSS("outline-width", "2px");
});

test("Skip to navigation lands on the current link", async ({ page }) => {
  await open(page, OVERVIEW, 1280);
  await page
    .locator('[data-slot="app-shell-skip-link"][data-target="nav"]')
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.locator('[data-slot="side-nav-link"][aria-current="page"]'),
  ).toBeFocused();
});

test("in the rail the button of the group that holds the page says so", async ({
  page,
}) => {
  await open(page, OVERVIEW, 900);
  await expect(
    page.locator(
      '[data-layout="rail"] [data-slot="side-nav-toggle"][data-in-trail]',
    ),
  ).toHaveAttribute("aria-current", "true");
});

for (const density of ["comfortable", "kiosk"])
  test(`the page behind the drawer is dimmed as behind a dialog (${density})`, async ({
    page,
  }) => {
    await open(page, OVERVIEW, 390);
    await page.evaluate(
      (d) => document.documentElement.setAttribute("data-aurora-density", d),
      density,
    );
    await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
    const scrim = slot(page, "app-shell-scrim");
    await expect(scrim).toBeVisible();
    const m = await scrim.evaluate((el) => {
      const modal = document.createElement("div");
      modal.setAttribute("data-overlay-scrim", "");
      document.body.append(modal);
      const read = (e: Element) => {
        const { backgroundColor, backdropFilter } = getComputedStyle(e);
        return { backgroundColor, backdropFilter };
      };
      const both = { drawer: read(el), modal: read(modal) };
      modal.remove();
      return both;
    });
    expect(m.drawer.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(m.drawer).toEqual(m.modal);
    if (density === "kiosk") expect(m.drawer.backdropFilter).toBe("none");
    else expect(m.drawer.backdropFilter).toContain("blur(");
  });

// ── Exits ──

test("the drawer leaves before it is gone, inert while it does", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, OVERVIEW, 390);
  await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
  const panel = slot(page, "app-shell-nav-panel");
  await expect(panel).toHaveAttribute("data-state", "open");
  const leaving = await panel.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished));
    el.querySelector<HTMLElement>(
      '[data-slot="app-shell-close-button"]',
    )!.click();
    await new Promise((done) => requestAnimationFrame(done));
    return {
      display: getComputedStyle(el).display,
      inert: (el as HTMLElement).inert,
      moves: el
        .getAnimations()
        .map((a) => (a as CSSTransition).transitionProperty),
    };
  });
  expect(leaving.display).toBe("flex");
  expect(leaving.inert).toBe(true);
  expect(leaving.moves).toContain("translate");
  await expect(panel).toBeHidden();
  await expect(slot(page, "app-shell-scrim")).toBeHidden();
});

test("under reduced motion the hidden bottom bar fades and does not slide", async ({
  page,
}) => {
  await open(page, OVERVIEW, 390);
  const bar = slot(page, "app-shell-bottom-bar");
  await bar.evaluate((el) => el.setAttribute("data-hidden", ""));
  await expect(bar).toHaveCSS("opacity", "0");
  await expect(bar).toHaveCSS("translate", "none");
});

// ── Edges ──

test("safe areas: the panel's head and the top bar clear the notch, a shown banner takes it over", async ({
  page,
}) => {
  const notch = (el: HTMLElement) => {
    el.style.setProperty("--au-app-shell-safe-top", "59px");
    el.style.setProperty("--au-app-shell-safe-start", "40px");
  };
  await open(page, OVERVIEW, 900);
  await shell(page).evaluate(notch);
  const head = slot(page, "app-shell-nav-head");
  const top = slot(page, "app-shell-topbar");
  await expect(head).toHaveCSS("padding-top", "59px");
  await expect(top).toHaveCSS("padding-top", "59px");
  // The docked panel covers the start inset; the page does not pad for it again.
  await expect
    .poll(
      async () =>
        (await slot(page, "app-shell-nav-panel").boundingBox())!.width,
    )
    .toBeCloseTo(136, 0);
  expect(
    await slot(page, "app-shell-column").evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--au-app-shell-safe-start").trim(),
    ),
  ).toBe("0px");
  await open(page, BANNER, 900);
  await shell(page).evaluate(notch);
  await expect(shell(page)).toHaveAttribute("data-banner", "");
  await expect(head).toHaveCSS("padding-top", "0px");
  await expect(top).toHaveCSS("padding-top", "0px");
});

test("a window too low for its bars: the top bar scrolls away, the bottom bar is a 44 px row", async ({
  page,
}) => {
  await open(page, OVERVIEW, 320);
  await expect(shell(page)).not.toHaveAttribute("data-short");
  await page.setViewportSize({ width: 320, height: 180 });
  await expect(shell(page)).toHaveAttribute("data-short", "");
  const bar = slot(page, "app-shell-bottom-bar");
  await expect
    .poll(async () => (await bar.boundingBox())!.height)
    .toBeCloseTo(44, 0);
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect
    .poll(async () => (await slot(page, "app-shell-topbar").boundingBox())!.y)
    .toBeLessThan(-56);
  await page.setViewportSize({ width: 320, height: 800 });
  await expect(shell(page)).not.toHaveAttribute("data-short");
});

test("print: only the page is left, with scroll=main at its full length", async ({
  page,
}) => {
  await open(page, SCROLL_MAIN, 1280);
  await page.emulateMedia({ media: "print" });
  for (const name of ["app-shell-topbar", "app-shell-nav-panel"])
    await expect(slot(page, name)).toBeHidden();
  const main = await slot(page, "app-shell-main").evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    content: el.scrollHeight,
    x: el.getBoundingClientRect().x,
  }));
  expect(main.height).toBeGreaterThan(800);
  expect(main.content).toBeLessThanOrEqual(Math.ceil(main.height));
  expect(main.x).toBe(0);
});

for (const frame of ["sheet", "tone"]) {
  test(`print: nothing of frame="${frame}" stays on the paper`, async ({
    page,
  }) => {
    await open(page, OVERVIEW, 1280);
    await shell(page).evaluate(
      (el, name) => el.setAttribute("data-frame", name),
      frame,
    );
    const drawn = () =>
      slot(page, "app-shell-main").evaluate((el) =>
        ["::before", "::after"].map(
          (part) => getComputedStyle(el, part).content,
        ),
      );
    expect(await drawn()).toContain('""');
    await page.emulateMedia({ media: "print" });
    expect(await drawn()).toEqual(["none", "none"]);
  });
}

test("scroll=main: a new page starts at its top", async ({ page }) => {
  await open(page, SCROLL_MAIN, 1280);
  const main = slot(page, "app-shell-main");
  await main.evaluate((el) => (el.scrollTop = 600));
  await shell(page)
    .getByRole("link", { name: "Schedule", exact: true })
    .click();
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBe(0);
});

test("a rail flyout in a low window stays inside it", async ({ page }) => {
  await open(page, OVERVIEW, 900);
  await page.setViewportSize({ width: 900, height: 170 });
  const trigger = page
    .locator('[data-layout="rail"] [data-slot="side-nav-toggle"]')
    .first();
  // A scrolling rail closes its flyout: let the scroll to the trigger end before the click.
  await trigger.scrollIntoViewIfNeeded();
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
  await trigger.click();
  const flyout = page.locator('[data-slot="side-nav-flyout"]:not([hidden])');
  await expect(flyout).toBeVisible();
  const box = (await flyout.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(170);
});

test("navigation=sidebar on a phone keeps a 64 px rail without labels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${storyUrl(PLAYGROUND)}&args=navigation:sidebar`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-rail-labels", "never");
  await expect
    .poll(
      async () =>
        (await slot(page, "app-shell-nav-panel").boundingBox())!.width,
    )
    .toBeCloseTo(64, 0);
});

test("the pending line lies on the straight part of the sheet's upper edge", async ({
  page,
}) => {
  await open(page, PENDING, 1440);
  const main = (await slot(page, "app-shell-main").boundingBox())!;
  const line = (await slot(page, "app-shell-progress").boundingBox())!;
  const corner = await slot(page, "app-shell-main").evaluate((el) => {
    const probe = document.createElement("i");
    probe.style.cssText =
      "position: absolute; inline-size: var(--au-radius-stage)";
    el.append(probe);
    const { width } = probe.getBoundingClientRect();
    probe.remove();
    return width;
  });
  expect(corner).toBeGreaterThan(8);
  expect(line.x).toBeCloseTo(main.x + corner, 0);
  expect(line.x + line.width).toBeCloseTo(main.x + main.width - corner, 0);
});

test("beside a list without a gutter the selection card keeps 24 px to the page's edges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await page.goto(storyUrl("components-page-frames-appshell--selection-dock"), {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const gaps = () =>
    page.locator('[data-slot="selection-dock"]').evaluate((dock) => {
      // Inside the pane's own border.
      const at = dock.getBoundingClientRect();
      const start = at.left + dock.clientLeft;
      const card = dock
        .querySelector('[data-slot="selection-bar"]')!
        .getBoundingClientRect();
      return [card.left - start, start + dock.clientWidth - card.right].map(
        Math.round,
      );
    });
  await expect.poll(gaps).toEqual([24, 24]);
});

test("forced colours: the pending line and the open drawer's edge are drawn", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, PENDING, 390);
  const line = page.getByRole("progressbar");
  await expect(line).toBeAttached();
  expect(
    await line.evaluate((el) => {
      const probe = document.createElement("i");
      probe.style.cssText = "forced-color-adjust: none; background: Highlight";
      document.body.append(probe);
      const same =
        getComputedStyle(probe).backgroundColor ===
        getComputedStyle(el).backgroundColor;
      probe.remove();
      return same;
    }),
  ).toBe(true);
  await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
  await expect(slot(page, "app-shell-nav-panel")).toHaveCSS(
    "border-left-width",
    "1px",
  );
});

// ── navigation="top" ──

test("top: the links are a strip under the row below 56rem and stand in it from there", async ({
  page,
}) => {
  await open(page, TOP, 800);
  const links = slot(page, "app-shell-top-nav");
  const row = slot(page, "app-shell-topbar-row");
  await expect(links).toHaveAttribute("data-form", "strip");
  // Drawn after the row and after it in the document: focus follows the eye.
  const under = (await links.boundingBox())!;
  const bar = (await row.boundingBox())!;
  expect(under.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  expect(
    await links.evaluate((el) =>
      el.previousElementSibling?.getAttribute("data-slot"),
    ),
  ).toBe("app-shell-topbar-row");
  expect(
    await links.evaluate((el) => getComputedStyle(el).borderTopWidth),
  ).toBe("0px");
  // The current link's mark does not touch the sheet.
  const mark = (await links.locator("[aria-current]").boundingBox())!;
  const sheet = (await slot(page, "app-shell-main").boundingBox())!;
  expect(sheet.y - (mark.y + mark.height)).toBeGreaterThanOrEqual(8);
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(links).toHaveAttribute("data-form", "inline");
  await expect(row.locator('[data-slot="app-shell-top-nav"]')).toHaveCount(1);
  const home = (await slot(page, "app-shell-home").boundingBox())!;
  expect(home.width).toBeGreaterThan(24);
});

test("top: under a finger the current link's mark keeps its distance from the sheet too", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 744, height: 1133 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await open(page, TOP, 744);
  const link = slot(page, "app-shell-top-nav").locator("[aria-current]");
  const mark = (await link.boundingBox())!;
  expect(mark.height, "the taller link of a touch screen").toBe(44);
  const sheet = (await slot(page, "app-shell-main").boundingBox())!;
  const gap = sheet.y - (mark.y + mark.height);
  expect(gap).toBeGreaterThanOrEqual(8);
  expect(gap).toBeLessThanOrEqual(9.5);
  await context.close();
});

test("top: a strip that scrolls fades where links wait and shows the current one", async ({
  page,
}) => {
  await open(page, TOP, 320);
  const links = slot(page, "app-shell-top-nav");
  await expect(links).toHaveAttribute("data-overflow", /left|right|both/);
  const nav = (await links.boundingBox())!;
  const current = (await links.locator("[aria-current]").boundingBox())!;
  expect(current.x).toBeGreaterThanOrEqual(nav.x);
  expect(current.x + current.width).toBeLessThanOrEqual(nav.x + nav.width);
});

// ── Where the sidebar starts, and the first paint ──

test("sidebarFrom=lg starts the sidebar at 64rem, with its toggle", async ({
  page,
}) => {
  await open(page, SIDEBAR_FROM, 1100);
  await expect(shell(page)).toHaveAttribute("data-navigation", "sidebar");
  const panel = slot(page, "app-shell-nav-panel");
  expect((await panel.boundingBox())!.width).toBeCloseTo(240, 0);
  await expect(slot(page, "app-shell-collapse-toggle")).toBeVisible();
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(shell(page)).toHaveAttribute("data-navigation", "rail");
  await expect
    .poll(async () => (await panel.boundingBox())!.width)
    .toBeCloseTo(96, 0);
  await expect(slot(page, "app-shell-collapse-toggle")).toBeHidden();
});

test("a custom sidebarFrom moves the sidebar once the shell has measured itself", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(`${storyUrl(PLAYGROUND)}&args=sidebarFrom:1050px`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-navigation", "sidebar");
  expect(
    (await slot(page, "app-shell-nav-panel").boundingBox())!.width,
  ).toBeCloseTo(240, 0);
  await expect(slot(page, "app-shell-collapse-toggle")).toBeVisible();
});

test("railFrom=md keeps the whole phone form to 48rem", async ({ page }) => {
  await page.goto(storyUrl(RAIL_FROM), { waitUntil: "load" });
  const bar = slot(page, "app-shell-bottom-bar");
  const pad = () =>
    slot(page, "page-shell-column").evaluate(
      (el) => getComputedStyle(el).paddingInlineStart,
    );
  for (const width of [700, 767]) {
    await shellWide(page, width, 800);
    await expect(shell(page)).toHaveAttribute("data-navigation", "bottom");
    await expect(bar).toBeVisible();
    await expect(bar.getByRole("button", { name: "New job" })).toBeVisible();
    await expect(slot(page, "app-shell-nav-panel")).toBeHidden();
    await expect(slot(page, "app-shell-command")).toHaveAttribute(
      "data-icon-only",
      "",
    );
    expect(
      (await slot(page, "app-shell-main").boundingBox())!.width,
    ).toBeCloseTo(width, 0);
    // The centre action may stand above the bar: the inset clears it too.
    const height =
      (await bar.boundingBox())!.height +
      parseFloat(await rootVar(page, "--fab-overhang"));
    expect(
      Math.abs(
        parseFloat(await rootVar(page, "--au-app-shell-inset-bottom")) - height,
      ),
    ).toBeLessThanOrEqual(1);
    // The page's gutter goes by its own width, and the bar's with it.
    expect(await pad()).toBe("24px");
    expect(
      (await slot(page, "app-shell-topbar")
        .locator('[data-slot="brand-mark"]')
        .boundingBox())!.x,
    ).toBeCloseTo(24, 0);
    // `sheet` is `blend` here: no ground beside the page.
    await expect(slot(page, "app-shell-column")).toHaveCSS(
      "padding-inline-end",
      "0px",
    );
  }
  for (const width of [768, 800]) {
    await shellWide(page, width, 800);
    await expect(shell(page)).toHaveAttribute("data-navigation", "rail");
    await expect(bar).toBeHidden();
    await expect(slot(page, "app-shell-nav-panel")).toBeVisible();
    await expect(slot(page, "app-shell-column")).toHaveCSS(
      "padding-inline-end",
      "12px",
    );
  }
});

test("railFrom=md is right before the shell has measured itself", async ({
  page,
}) => {
  await page.goto(storyUrl(RAIL_FROM), { waitUntil: "load" });
  await shellWide(page, 1000);
  const shown = await shell(page).evaluate((live) => {
    const copy = live.cloneNode(true) as HTMLElement;
    copy.removeAttribute("data-measured");
    live.replaceWith(copy);
    const drawn = (name: string) =>
      copy.querySelector(`[data-slot="${name}"]`)!.getClientRects().length > 0;
    return [700, 800].map((width) => {
      copy.style.inlineSize = `${width}px`;
      return [drawn("app-shell-bottom-bar"), drawn("app-shell-nav-panel")];
    });
  });
  expect(shown).toEqual([
    [true, false],
    [false, true],
  ]);
});

test("a length for railFrom ends the phone form between the presets, in both directions", async ({
  page,
}) => {
  await page.goto(`${storyUrl(RAIL_FROM)}&args=railFrom:44rem`, {
    waitUntil: "load",
  });
  const bar = slot(page, "app-shell-bottom-bar");
  for (const width of [680, 720, 680, 720]) {
    await shellWide(page, width);
    const phone = width < 704;
    await expect(shell(page)).toHaveAttribute(
      "data-navigation",
      phone ? "bottom" : "rail",
    );
    await expect(bar).toBeVisible({ visible: phone });
    await expect(slot(page, "app-shell-nav-panel")).toBeVisible({
      visible: !phone,
    });
    // The sheet's gap at the end is what the stylesheet gives from there on.
    await expect(slot(page, "app-shell-column")).toHaveCSS(
      "padding-inline-end",
      phone ? "0px" : "12px",
    );
  }
});

test("railFrom above a custom sidebarFrom: the bar, then the sidebar, no rail", async ({
  page,
}) => {
  await page.goto(`${storyUrl(RAIL_FROM)}&args=sidebarFrom:44rem`, {
    waitUntil: "load",
  });
  await shellWide(page, 740);
  await expect(shell(page)).toHaveAttribute("data-navigation", "bottom");
  expect((await slot(page, "app-shell-main").boundingBox())!.width).toBeCloseTo(
    740,
    0,
  );
  await shellWide(page, 768);
  await expect(shell(page)).toHaveAttribute("data-navigation", "sidebar");
  await expect(slot(page, "app-shell-bottom-bar")).toBeHidden();
  expect(
    (await slot(page, "app-shell-nav-panel").boundingBox())!.width,
  ).toBeCloseTo(240, 0);
});

for (const [pinned, args, width] of [
  ["selection", "pinned:selection", 700],
  ["actions", "pinned:actions", 700],
  ["actions", "pinned:actions;railFrom:44rem", 680],
] as const) {
  test(`past 40rem what the page pins stands on the bottom bar: ${pinned} at ${width} px`, async ({
    page,
  }) => {
    await page.goto(`${storyUrl(RAIL_FROM)}&args=${args}`, {
      waitUntil: "load",
    });
    await shellWide(page, width);
    await expect(shell(page)).toHaveAttribute("data-navigation", "bottom");
    const buttons = slot(
      page,
      pinned === "selection" ? "selection-dock" : "sticky-action-bar",
    ).locator("button");
    await expect(buttons.first()).toBeVisible();
    const bar = (await slot(page, "app-shell-bottom-bar").boundingBox())!;
    await expect
      .poll(async () => {
        const boxes = await Promise.all(
          (await buttons.all()).map((b) => b.boundingBox()),
        );
        return Math.max(...boxes.map((b) => b!.y + b!.height));
      })
      .toBeLessThanOrEqual(bar.y);
  });
}

test("beside a scrollbar in a window of 48rem the action bar stays on the bottom bar", async ({
  page,
}) => {
  await page.goto(`${storyUrl(RAIL_FROM)}&args=pinned:actions`, {
    waitUntil: "load",
  });
  await page.setViewportSize({ width: 775, height: 800 });
  // As wide a gap as a classic scrollbar takes, on any system.
  await shell(page).evaluate((el) => (el.style.inlineSize = "760px"));
  await expect(shell(page)).toHaveAttribute("data-navigation", "bottom");
  const bar = (await slot(page, "app-shell-bottom-bar").boundingBox())!;
  const actions = slot(page, "sticky-action-bar");
  await expect
    .poll(async () => {
      const box = (await actions.boundingBox())!;
      return Math.abs(box.y + box.height - bar.y);
    })
    .toBeLessThanOrEqual(1);
  const overhang = parseFloat(await rootVar(page, "--fab-overhang"));
  await expect(actions).toHaveCSS("padding-block-end", `${12 + overhang}px`);
});

test("first paint: the server's desktop markup fits a tablet's rail column", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  const wide = await page.evaluate(() => {
    // What the server sends: the desktop form, not measured yet.
    const copy = document
      .querySelector('[data-slot="app-shell"]')!
      .cloneNode(true) as HTMLElement;
    copy.removeAttribute("data-measured");
    copy.style.inlineSize = "700px";
    document.querySelector('[data-slot="app-shell"]')!.replaceWith(copy);
    const panel = copy.querySelector('[data-slot="app-shell-nav-panel"]')!;
    const nav = panel.querySelector('[data-slot="side-nav"]')!;
    const edge = panel.getBoundingClientRect().right;
    return {
      panel: panel.getBoundingClientRect().width,
      over: Array.from(
        nav.querySelectorAll('[data-slot="side-nav-label"]'),
        (el) => el.getBoundingClientRect().right - edge,
      ).filter((x) => x > 0).length,
      sideways: nav.scrollWidth - nav.clientWidth,
      search: copy
        .querySelector('[data-slot="app-shell-command"]')!
        .getBoundingClientRect().width,
    };
  });
  expect(wide.panel).toBeCloseTo(96, 0);
  expect(wide.over).toBe(0);
  expect(wide.sideways).toBe(0);
  expect(wide.search).toBeCloseTo(44, 0);
});

test("before measuring, navigation=sidebar on a phone keeps its list inside the slim rail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${storyUrl(PLAYGROUND)}&args=navigation:sidebar`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const m = await shell(page).evaluate((live) => {
    const copy = live.cloneNode(true) as HTMLElement;
    copy.removeAttribute("data-measured");
    copy.style.inlineSize = "390px";
    live.replaceWith(copy);
    const panel = copy.querySelector('[data-slot="app-shell-nav-panel"]')!;
    const nav = panel.querySelector('[data-slot="side-nav"]')!;
    const box = panel.getBoundingClientRect();
    return {
      panel: box.width,
      over: Array.from(
        nav.querySelectorAll('[data-slot="side-nav-icon"]'),
        (el) => el.getBoundingClientRect().right - box.right,
      ).filter((x) => x > 0).length,
      label: nav
        .querySelector('[data-slot="side-nav-label"]')!
        .getBoundingClientRect().width,
      sideways: nav.scrollWidth - nav.clientWidth,
    };
  });
  expect(m.panel).toBeCloseTo(64, 0);
  expect(m.over).toBe(0);
  expect(m.label).toBeLessThanOrEqual(1);
  expect(m.sideways).toBe(0);
});

test("a selection dock keeps its buttons above the bottom bar and its ground beside the sidebar", async ({
  page,
}) => {
  await open(page, SELECTION_DOCK, 390);
  const dock = slot(page, "selection-dock");
  const buttons = dock.locator("button");
  await expect(buttons.first()).toBeVisible();
  // The raised action's top edge is the highest chrome under the dock.
  const chrome = (await page
    .locator('[data-slot="bottom-nav-action"] > *')
    .boundingBox())!;
  await expect
    .poll(async () => {
      const boxes = await Promise.all(
        (await buttons.all()).map((b) => b.boundingBox()),
      );
      return Math.max(...boxes.map((b) => b!.y + b!.height));
    })
    .toBeLessThanOrEqual(chrome.y);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(shell(page)).toHaveAttribute("data-navigation", "sidebar");
  const panel = (await slot(page, "app-shell-nav-panel").boundingBox())!;
  await expect
    .poll(async () => (await dock.boundingBox())!.x)
    .toBeCloseTo(panel.x + panel.width, 0);
});

test("the top bar's fade stands down while an app's own head is stuck under it, not for a table in its own box", async ({
  page,
}) => {
  await open(page, OVERVIEW, 390);
  await page.evaluate(() => window.scrollTo(0, 400));
  const shown = () => fade(page, "app-shell-topbar", "::after");
  await expect.poll(shown).toBe("1");
  await slot(page, "app-shell-main").evaluate((main) => {
    const head = document.createElement("div");
    head.id = "own-head";
    head.setAttribute("data-pinned-under", "");
    head.setAttribute("data-stuck", "");
    main.prepend(head);
  });
  await expect.poll(shown).toBe("0");
  await page.locator("#own-head").evaluate((el) => {
    el.removeAttribute("data-stuck");
    // A Table that scrolls in its own box says its head is stuck there.
    el.setAttribute("data-scroll", "own");
    el.setAttribute("data-head-stuck", "");
  });
  await expect.poll(shown).toBe("1");
  // ListHead's line says "stuck" only while it is pinned (list-head-pinned.spec.ts), at any window.
  await page.locator("#own-head").evaluate((el) => {
    el.removeAttribute("data-head-stuck");
    el.removeAttribute("data-pinned-under");
    el.setAttribute("data-slot", "list-head-bar");
    el.setAttribute("data-stuck", "true");
  });
  await expect.poll(shown).toBe("0");
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(shown).toBe("0");
  await page.locator("#own-head").evaluate((el) => {
    el.removeAttribute("data-stuck");
  });
  await expect.poll(shown).toBe("1");
});

test("the drawer model with a bottom bar has one way into the drawer at every width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`${storyUrl(PLAYGROUND)}&args=navigation:drawer`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-navigation", "bottom");
  await expect(slot(page, "app-shell-menu-button")).toBeHidden();
  await page.locator('[data-slot="bottom-nav"] [data-cell="more"]').click();
  await expect(shell(page)).toHaveAttribute("data-drawer", "open");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(slot(page, "app-shell-bottom-bar")).toBeHidden();
  await expect(slot(page, "app-shell-menu-button")).toBeVisible();
});

for (const [width, mode] of [
  [390, "drawer"],
  [768, "rail"],
  [1199, "rail"],
  [1440, "sidebar"],
  [3440, "sidebar"],
] as const)
  test(`without a bottom bar the menu button stands only where it opens the drawer: ${mode} at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${storyUrl(PLAYGROUND)}&args=bottomBar:!false`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-navigation", mode);
    await expect(shell(page)).not.toHaveAttribute("data-bottom");
    const menu = slot(page, "app-shell-menu-button");
    if (mode !== "drawer") {
      await expect(slot(page, "app-shell-nav-panel")).toBeVisible();
      await expect(menu).toBeHidden();
      return;
    }
    await menu.click();
    await expect(shell(page)).toHaveAttribute("data-drawer", "open");
  });

test("the drawer model without a bottom bar opens its drawer from the menu button on a phone and on a desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(
    `${storyUrl(PLAYGROUND)}&args=navigation:drawer;bottomBar:!false`,
    { waitUntil: "load" },
  );
  const menu = slot(page, "app-shell-menu-button");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(shell(page)).toHaveAttribute("data-navigation", "drawer");
    await menu.click();
    await expect(shell(page)).toHaveAttribute("data-drawer", "open");
    await page.keyboard.press("Escape");
    await expect(shell(page)).not.toHaveAttribute("data-drawer", "open");
  }
});

test("with top links the home link has room for the wordmark", async ({
  page,
}) => {
  await open(page, TOP, 800);
  const mark = page.locator(
    '[data-slot="app-shell-topbar"] [data-slot="brand-mark"]',
  );
  // BrandMark falls back to the square mark below 8rem.
  expect((await mark.boundingBox())!.width).toBeGreaterThanOrEqual(128);
});

// ── How the frame looks (navMark, frame, actionLook, titleInBar) ──

const FRAME = "components-page-frames-appshell--frame";
const CENTRE_ACTION = "components-page-frames-appshell--centre-action";
const BAR_TITLE = "components-page-frames-appshell--bar-title";

async function openLook(
  page: Page,
  id: string,
  args: string,
  theme?: "Light" | "Dark",
) {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`${storyUrl(id, theme)}&args=${args}`, { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
}

/** The lit fill is a gradient, the tint a flat colour. */
const LIT = /gradient/;
const centreAction = (page: Page) =>
  page.locator('[data-slot="bottom-nav-action"] > button');

test("the centre action gives way to an open selection dock and is lit again when it closes", async ({
  page,
}) => {
  await open(page, SELECTION_DOCK, 390);
  // Only the primary fill has something to give away.
  await slot(page, "bottom-nav").evaluate((el) =>
    el.setAttribute("data-action-look", "raised"),
  );
  await expect(centreAction(page)).toHaveCSS("background-image", "none");
  await slot(page, "selection-exit").click();
  // The closed dock stays in the page, waiting for the next selection.
  await expect(slot(page, "selection-dock")).toBeAttached();
  await expect(centreAction(page)).toHaveCSS("background-image", LIT);
});

test("the centre action gives way to a sticky action bar in main", async ({
  page,
}) => {
  await openLook(
    page,
    CENTRE_ACTION,
    "page:record;pinned:!false;actionLook:raised",
  );
  await expect(centreAction(page)).toHaveCSS("background-image", LIT);
  await openLook(
    page,
    CENTRE_ACTION,
    "page:record;pinned:!true;actionLook:raised",
  );
  await expect(slot(page, "sticky-action-bar")).toBeVisible();
  await expect(centreAction(page)).toHaveCSS("background-image", "none");
});

test("the centre action gives way to a primary button in main, not to the one in a closed dock", async ({
  page,
}) => {
  await openLook(page, CENTRE_ACTION, "page:list;actionLook:raised");
  await expect(centreAction(page)).toHaveCSS("background-image", LIT);
  /** Adds a primary button to main, in a closed selection dock or on the page itself. */
  const add = (inDock: boolean) =>
    slot(page, "app-shell-main").evaluate((main, dock) => {
      const button = document.createElement("button");
      button.dataset["slot"] = "button";
      button.dataset["variant"] = "primary";
      const around = document.createElement("div");
      if (dock) around.dataset["slot"] = "selection-dock";
      around.append(button);
      main.append(around);
    }, inDock);
  await add(true);
  await expect(centreAction(page)).toHaveCSS("background-image", LIT);
  await add(false);
  await expect(centreAction(page)).toHaveCSS("background-image", "none");
});

test("no line stays under what rests on the bottom bar, not an app's own either", async ({
  page,
}) => {
  await open(page, SELECTION_DOCK, 390);
  await page.addStyleTag({
    content: ":root { --au-bottom-nav-edge: rgb(255, 0, 0); }",
  });
  const line = () =>
    slot(page, "bottom-nav-row").evaluate(
      (el) => getComputedStyle(el).backgroundImage,
    );
  expect(await line()).not.toContain("rgb(255, 0, 0)");
  await slot(page, "selection-exit").click();
  await expect.poll(line).toContain("rgb(255, 0, 0)");
});

const painted = (page: Page, name: string) =>
  slot(page, name).evaluate((el) => getComputedStyle(el).backgroundColor);

test("frame=blend in Dark: a stuck list head and the phone's dock continue the bars", async ({
  page,
}) => {
  await openLook(page, FRAME, "frame:blend", "Dark");
  await expect(page.locator("html")).toHaveClass(/dark/);
  // A list head as ListHead paints it while it is stuck.
  await slot(page, "app-shell-main").evaluate((main) => {
    const head = document.createElement("div");
    head.className = "chrome-pinned";
    head.setAttribute("data-slot", "list-head-bar");
    head.setAttribute("data-stuck", "true");
    main.prepend(head);
  });
  expect(await painted(page, "list-head-bar")).toBe(
    await painted(page, "app-shell-topbar"),
  );

  await page.goto(storyUrl(SELECTION_DOCK, "Dark"), { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(slot(page, "selection-dock")).toBeVisible();
  expect(await painted(page, "selection-dock")).toBe(
    await painted(page, "bottom-nav"),
  );
});

/** The contrast of an element's text on its own flat fill, both as painted. */
const textContrast = (el: Element) => {
  const context = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!;
  const luminance = (colour: string) => {
    context.fillStyle = colour;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((c) =>
      c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const style = getComputedStyle(el);
  const [low, high] = [
    luminance(style.color),
    luminance(style.backgroundColor),
  ].sort((a, b) => a - b);
  return (high! + 0.05) / (low! + 0.05);
};

test("a colour named for the navigation stays out of what the page pins", async ({
  page,
}) => {
  const name = (hook: string, value: string) =>
    slot(page, "app-shell").evaluate(
      (el, [k, v]) => el.style.setProperty(k!, v!),
      [hook, value],
    );
  const fills = () =>
    page
      .locator("[data-probe]")
      .evaluateAll((els) =>
        els.map(
          (el) =>
            `${el.getAttribute("data-probe")} ${getComputedStyle(el).backgroundColor}`,
        ),
      );
  for (const frame of ["blend", "tone", "sheet"])
    for (const width of [390, 1440]) {
      const at = `${frame} at ${width}`;
      await openLook(page, FRAME, `frame:${frame}`);
      await page.setViewportSize({ width, height: 800 });
      // The bars a page can pin, by the names the shell knows them by.
      await slot(page, "app-shell-main").evaluate((main) => {
        for (const bar of [
          "list-head-bar",
          "sticky-action-bar",
          "selection-dock",
          "form-footer",
        ]) {
          const el = document.createElement("div");
          el.className = "chrome-pinned";
          if (bar === "form-footer") el.setAttribute("data-sticky-footer", "");
          else el.setAttribute("data-slot", bar);
          el.setAttribute("data-probe", bar);
          main.append(el);
        }
      });
      const before = await fills();
      expect(before, at).toHaveLength(4);
      await name("--au-app-shell-nav-surface", "rgb(0 0 90)");
      // The shell's own bar takes it, and has the navigation's ink to go with it.
      await expect(slot(page, "app-shell-topbar"), at).toHaveCSS(
        "background-color",
        "rgb(0, 0, 90)",
      );
      expect(await fills(), at).toEqual(before);
      for (const bar of await page.locator("[data-probe]").all())
        expect(await bar.evaluate(textContrast), at).toBeGreaterThan(4.5);
      if (width > 390) continue;
      // A fill named for the bars reaches what rests on them.
      await name("--au-app-shell-bar-surface", "rgb(250 240 230)");
      for (const fill of await fills())
        expect(fill, at).toContain("rgb(250, 240, 230)");
    }
  // The two bars of the kit that rest on the phone's bottom bar.
  const DARK_NAV = () =>
    document
      .querySelector<HTMLElement>('[data-slot="app-shell"]')!
      .style.setProperty("--au-app-shell-nav-surface", "rgb(0 0 90)");
  await openLook(page, CENTRE_ACTION, "page:record;pinned:!true");
  await page.evaluate(DARK_NAV);
  expect(
    await slot(page, "sticky-action-bar").evaluate(textContrast),
  ).toBeGreaterThan(4.5);
  await open(page, SELECTION_DOCK, 390);
  await page.evaluate(DARK_NAV);
  expect(
    await slot(page, "selection-dock").evaluate(textContrast),
  ).toBeGreaterThan(4.5);
});

test("frame=tone sets the bars off from the page in Light and in Dark", async ({
  page,
}) => {
  for (const theme of ["Light", "Dark"] as const) {
    await openLook(page, FRAME, "frame:tone", theme);
    if (theme === "Dark")
      await expect(page.locator("html")).toHaveClass(/dark/);
    expect(await painted(page, "app-shell-topbar"), theme).not.toBe(
      await painted(page, "app-shell"),
    );
  }
});

for (const [scroll, id, args] of [
  ["document", BAR_TITLE, "titleInBar:scrolled;scrolled:!false"],
  ["main", FRAME, "page:record;scrolled:!false"],
] as const) {
  test(`scroll=${scroll}: the title stands in the bar once the heading is under it, and nothing beside it moves`, async ({
    page,
  }) => {
    await openLook(page, id, args);
    await expect(shell(page)).toHaveAttribute("data-scroll", scroll);
    const title = slot(page, "app-shell-title");
    const beside = async () => [
      await slot(page, "app-shell-command").boundingBox(),
      await slot(page, "app-shell-actions").boundingBox(),
    ];
    await expect(slot(page, "page-header-title")).toBeInViewport();
    await expect(title).toHaveCSS("opacity", "0");
    const atRest = await beside();
    const scrollTo = (top: number) =>
      page.evaluate(
        ([where, to]) =>
          (where === "main"
            ? document.querySelector("main")!
            : document.scrollingElement!
          ).scrollTo({ top: to as number }),
        [scroll, top] as const,
      );
    await scrollTo(400);
    await expect(title).toHaveCSS("opacity", "1");
    expect(await beside()).toEqual(atRest);
    await scrollTo(0);
    await expect(title).toHaveCSS("opacity", "0");
  });
}

test("from seated to raised the page's end stays clear of the centre action", async ({
  page,
}) => {
  await openLook(page, CENTRE_ACTION, "actionLook:seated");
  const bar = slot(page, "bottom-nav");
  await expect(bar).toHaveAttribute("data-action-look", "seated");
  await page.evaluate((storyId) => {
    const channel = (
      globalThis as unknown as {
        __STORYBOOK_ADDONS_CHANNEL__: {
          emit: (event: string, payload: unknown) => void;
        };
      }
    ).__STORYBOOK_ADDONS_CHANNEL__;
    channel.emit("updateStoryArgs", {
      storyId,
      updatedArgs: { actionLook: "raised" },
    });
  }, CENTRE_ACTION);
  await expect(bar).toHaveAttribute("data-action-look", "raised");
  await expect
    .poll(async () => {
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      const end = (await slot(page, "page-shell").boundingBox())!;
      const button = (await centreAction(page).boundingBox())!;
      return end.y + end.height - button.y;
    })
    .toBeLessThanOrEqual(0.5);
});

// ── Where the page stands in a very wide window (pageAnchor) ──

const PAGE_ANCHOR = "components-page-frames-appshell--page-anchor";

/** The page column in the free room beside the navigation, and the list's key figures. */
async function openAnchor(page: Page, pageAnchor: string, width: number) {
  await page.setViewportSize({ width, height: 1440 });
  await page.goto(`${storyUrl(PAGE_ANCHOR)}&args=pageAnchor:${pageAnchor}`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-page-anchor", pageAnchor);
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const room = (await slot(page, "app-shell-main").boundingBox())!;
  const lane = (await slot(page, "page-shell-column").boundingBox())!;
  const rows = (await slot(page, "entity-list").boundingBox())!;
  const figures = (await slot(page, "stat-card-strip").boundingBox())!;
  return {
    before: lane.x - room.x,
    after: room.x + room.width - (lane.x + lane.width),
    width: lane.width,
    docked: figures.x >= rows.x + rows.width,
  };
}

test("at 3440px the page is centred, near the navigation, or near it with its key figures docked", async ({
  page,
}) => {
  const centred = await openAnchor(page, "centred", 3440);
  expect(Math.abs(centred.before - centred.after)).toBeLessThanOrEqual(1);
  expect(centred.before).toBeGreaterThan(128);
  expect(centred.docked).toBe(false);

  const anchored = await openAnchor(page, "anchored", 3440);
  expect(anchored.before).toBeCloseTo(128, 0);
  expect(anchored.width).toBeCloseTo(centred.width, 0);
  expect(anchored.docked).toBe(false);

  const rail = await openAnchor(page, "rail", 3440);
  expect(rail.before).toBeCloseTo(128, 0);
  expect(rail.width).toBeGreaterThan(centred.width);
  expect(rail.docked).toBe(true);
});

test("in a window the page fills, the three anchors are one", async ({
  page,
}) => {
  const centred = await openAnchor(page, "centred", 1440);
  expect(await openAnchor(page, "anchored", 1440)).toEqual(centred);
  expect(await openAnchor(page, "rail", 1440)).toEqual(centred);
});

test("at 3440px the search and the account stand still between a list with key figures and a record", async ({
  page,
}) => {
  const corner = async () => ({
    search: (await slot(page, "app-shell-command").boundingBox())!.x,
    account: (await page
      .locator('[data-slot="app-shell-account"][data-layout="topbar"]')
      .boundingBox())!.x,
  });
  await openAnchor(page, "rail", 3440);
  const list = await corner();
  await page.goto(`${storyUrl(AS_IT_COMES)}&args=page:record`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  expect(await corner()).toEqual(list);
  // The former look, for the difference: there both follow the column's end.
  await page.goto(`${storyUrl(FORMER_LOOK)}&args=page:record`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  expect((await corner()).account).toBeLessThan(list.account - 400);
});

// ── The page as a sheet on the app's ground (frame="sheet") ──

/** The painted colour of one pixel. */
const pixel = async (page: Page, x: number, y: number) =>
  (await column(page, x, y, 1))[0]!;

for (const [name, id, theme, scroll] of [
  ["Light", AS_IT_COMES, "Light", "document"],
  ["Dark", AS_IT_COMES, "Dark", "document"],
  ["right to left", RTL, "Light", "document"],
  ["scroll=main", FRAME, "Light", "main"],
] as const) {
  test(`${name}: the ground shows all round the sheet and outside its corners while the page runs under them`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 640 });
    await page.goto(storyUrl(id, theme), { waitUntil: "load" });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    await page.evaluate((inMain) => {
      const main = document.querySelector('[data-slot="app-shell-main"]')!;
      (inMain ? main : document.scrollingElement!).scrollTop = 120;
    }, scroll === "main");
    const main = slot(page, "app-shell-main");
    await expect(main).toHaveAttribute("data-continues", "");
    const box = (await main.boundingBox())!;
    const bar = (await slot(page, "app-shell-topbar").boundingBox())!;
    const [left, right] = [box.x, box.x + box.width];
    const [top, bottom] = [bar.y + bar.height, 640 - 12];
    // The gap is beside the sheet's end and under it.
    const end = left < 12 + 1 ? left / 2 : right + 6;
    const ground = await pixel(page, end, 320);
    const sheet = await pixel(page, left + 6, 320);
    // The step alone draws the sheet, in Dark as well.
    expect(apart([ground], [sheet])).toBeGreaterThan(8);
    for (const [x, y] of [
      // The middle of the gap below, and its two outer corners.
      [(left + right) / 2, bottom + 6],
      [left + 1, 638],
      [right - 2, 638],
      [end, 638],
      // Outside the sheet's four round corners.
      [left + 1, bottom - 2],
      [right - 2, bottom - 2],
      [left + 1, top + 1],
      [right - 2, top + 1],
      // Just outside the upper arcs: the fade over them has the same round.
      [left + 5, top + 5],
      [right - 6, top + 5],
    ] as const)
      expect(
        apart([await pixel(page, x, y)], [ground]),
        `the ground at ${x}, ${y}`,
      ).toBeLessThanOrEqual(4);
  });
}

test("Dark: a scrolled sheet keeps its line under the bar, over what runs past it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 640 });
  await page.goto(storyUrl(AS_IT_COMES, "Dark"), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect(slot(page, "app-shell-topbar")).toHaveAttribute(
    "data-scrolled",
    "",
  );
  const main = (await slot(page, "app-shell-main").boundingBox())!;
  const bar = (await slot(page, "app-shell-topbar").boundingBox())!;
  const top = bar.y + bar.height;
  const side = await pixel(page, main.x, 320);
  const sheet = await pixel(page, main.x + 6, 320);
  expect(apart([side], [sheet])).toBeGreaterThan(8);
  for (const part of [0.1, 0.4, 0.6, 0.9])
    expect(
      apart([await pixel(page, main.x + main.width * part, top)], [side]),
      `the line at ${part} of the width`,
    ).toBeLessThanOrEqual(2);
  // Short here; a phone has no edge under its bar and keeps the kit's length.
  const length = () =>
    slot(page, "app-shell-topbar").evaluate((el) =>
      parseFloat(getComputedStyle(el, "::after").maskSize.split(" ")[1]!),
    );
  expect(await length()).toBeLessThanOrEqual(12);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(length).toBeGreaterThanOrEqual(24);
});

// What a browser zoom of 90 and 110 % gives: the bar's upper edge falls between two pixels.
for (const [scale, scroll] of [
  [0.9, 155],
  [1.1, 151],
] as const) {
  test.describe(`at a scale of ${scale}`, () => {
    test.use({ deviceScaleFactor: scale });
    for (const theme of ["Light", "Dark"] as const) {
      test(`${theme}: no row of the page shows above the top bar`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(storyUrl(AS_IT_COMES, theme), { waitUntil: "load" });
        await expect(shell(page)).toHaveAttribute("data-measured", "");
        await page.evaluate((y) => window.scrollTo(0, y), scroll);
        await expect(slot(page, "app-shell-topbar")).toHaveAttribute(
          "data-scrolled",
          "",
        );
        const main = (await slot(page, "app-shell-main").boundingBox())!;
        // Nothing of the bar's own stands this high: every row is its ground.
        const seen: Rgb[][] = [];
        for (let at = 0.05; at < 0.95; at += 0.05)
          seen.push(await column(page, main.x + main.width * at, 0, 4));
        const top = seen.map((rgb) => rgb[0]!);
        const below = seen.map((rgb) => rgb.at(-1)!);
        expect(apart(top, below)).toBeLessThanOrEqual(1);
      });
    }

    for (const frame of ["sheet", "tone", "blend"] as const) {
      test(`${frame}: nothing shows between the top bar and its fade`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(storyUrl(AS_IT_COMES, "Light"), { waitUntil: "load" });
        await expect(shell(page)).toHaveAttribute("data-measured", "");
        await shell(page).evaluate((el, name) => {
          el.setAttribute("data-frame", name);
          // Black all the way under the bar.
          const block = document.createElement("div");
          block.style.cssText =
            "position: absolute; inset: 0 auto auto 40%; width: 200px; height: 900px; background: #000";
          const main = el.querySelector<HTMLElement>(
            '[data-slot="app-shell-main"]',
          )!;
          main.style.position = "relative";
          main.append(block);
        }, frame);
        await page.evaluate((y) => window.scrollTo(0, y), scroll);
        const bar = slot(page, "app-shell-topbar");
        await expect(bar).toHaveAttribute("data-scrolled", "");
        const main = (await slot(page, "app-shell-main").boundingBox())!;
        const { y, height } = (await bar.boundingBox())!;
        // From the bar's last pixels to the fade's first: light, whatever runs beneath.
        const seam = await column(
          page,
          main.x + main.width * 0.4 + 100,
          y + height - 3,
          4,
        );
        expect(Math.min(...seam.flat())).toBeGreaterThan(200);
      });
    }
  });
}

test("tone: the page's round corner under the bar stays while the page runs past it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 640 });
  await page.goto(`${storyUrl(FRAME, "Light")}&args=frame:tone`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const main = slot(page, "app-shell-main");
  const box = (await main.boundingBox())!;
  const outside = () => pixel(page, box.x + 5, box.y + 5);
  const inside = () => pixel(page, box.x + 14, box.y + 14);
  const rest = [await outside(), await inside()];
  expect(apart([rest[0]!], [rest[1]!])).toBeGreaterThanOrEqual(3);
  await main.evaluate((el) => (el.scrollTop = 120));
  await expect(slot(page, "app-shell-topbar")).toHaveAttribute(
    "data-scrolled",
    "",
  );
  await expect
    .poll(async () => apart([await outside(), await inside()], rest))
    .toBeLessThanOrEqual(1);
});

test("forced colours: the sheet has a line all round and nothing shows in the gap under it", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.setViewportSize({ width: 1440, height: 640 });
  await page.goto(storyUrl(AS_IT_COMES), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await page.evaluate(() => window.scrollTo(0, 120));
  const box = (await slot(page, "app-shell-main").boundingBox())!;
  const gap = await page.screenshot({
    clip: { x: box.x + 20, y: 629, width: box.width - 40, height: 10 },
  });
  const { channels } = await sharp(gap).removeAlpha().stats();
  expect(channels.map(({ min, max }) => max - min)).toEqual([0, 0, 0]);
  const line = await column(page, box.x + box.width / 2, 624, 6);
  expect(apart([line[3]!], [line[5]!])).toBeGreaterThan(100);
});

test("scroll=main: a form footer pinned on the sheet leaves its edge whole", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 640 });
  await page.goto(storyUrl(FRAME, "Dark"), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await slot(page, "page-shell").evaluate((el) => {
    const footer = document.createElement("div");
    footer.className = "chrome-pinned";
    footer.dataset["stickyFooter"] = "";
    footer.dataset["onMain"] = "";
    footer.dataset["scrolled"] = "";
    footer.style.cssText =
      "position: sticky; bottom: 0; z-index: 10; height: 64px; margin-inline: 200px";
    el.append(footer);
  });
  const footer = (await page.locator("[data-sticky-footer]").boundingBox())!;
  expect(footer.y + footer.height).toBeCloseTo(628, 0);
  const edge = async (x: number) => (await column(page, x, 627, 1))[0]!;
  // In the page's gutter, where no card runs over the edge.
  const main = (await slot(page, "app-shell-main").boundingBox())!;
  const beside = await edge(main.x + 28);
  expect(
    apart([await edge(footer.x + footer.width / 2)], [beside]),
  ).toBeLessThanOrEqual(6);
  // An edge, not the sheet's own fill.
  expect(
    apart(await column(page, footer.x + 40, 620, 1), [beside]),
  ).toBeGreaterThan(10);
  // The same footer in a pane that scrolls by itself stands on no edge of the sheet.
  await page
    .locator("[data-sticky-footer]")
    .evaluate((el) => el.removeAttribute("data-on-main"));
  expect(
    apart([await edge(footer.x + footer.width / 2)], [beside]),
  ).toBeGreaterThan(10);
});

test("the window around the frame is its ground, and a shell in a box leaves the page's own", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  const canvas = () =>
    page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    );
  const ground = () =>
    slot(page, "app-shell-frame").evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
  await expect(shell(page)).toHaveAttribute("data-canvas", /phone|wide/);
  expect(await canvas()).toBe(await ground());
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(shell(page)).toHaveAttribute("data-canvas", /phone|wide/);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(shell(page)).toHaveAttribute("data-canvas", /phone|wide/);
  await shell(page).evaluate((el) => (el.style.width = "900px"));
  await expect(shell(page)).not.toHaveAttribute("data-canvas");
});

test("the page dissolves before the sheet's lower edge, and not where it ends", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 640 });
  await page.goto(storyUrl(AS_IT_COMES), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const main = slot(page, "app-shell-main");
  const edge = () =>
    main.evaluate((el) => getComputedStyle(el, "::after").content);
  await expect(main).toHaveAttribute("data-continues", "");
  expect(await edge()).toBe('""');
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect(main).not.toHaveAttribute("data-continues", "");
  expect(await edge()).toBe("none");
  // The last of the page stands on the sheet, not under the gap.
  const last = (await slot(page, "page-shell").boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(628.5);
});

test("what the page pins at the lower edge stands on the sheet, not on the ground", async ({
  page,
}) => {
  await open(page, SELECTION_DOCK, 1440);
  const main = (await slot(page, "app-shell-main").boundingBox())!;
  const dock = (await slot(page, "selection-dock").boundingBox())!;
  expect(dock.x).toBeCloseTo(main.x, 0);
  expect(dock.x + dock.width).toBeCloseTo(main.x + main.width, 0);
  expect(dock.y + dock.height).toBeCloseTo(788, 0);
  // It draws the piece of the sheet's line it covers.
  const line = () =>
    slot(page, "selection-dock").evaluate(
      (el) => getComputedStyle(el).borderBottomWidth,
    );
  expect(await line()).toBe("1px");
  await page.emulateMedia({ media: "print" });
  expect(await line()).toBe("0px");
  await page.emulateMedia({ media: "screen" });
  // Nothing docked at the start: there the sheet has its gap too.
  await shell(page).evaluate((el) => {
    el.setAttribute("data-model", "top");
    el.style.setProperty("--au-selection-bar-dock-inset-start", "0px");
  });
  await expect
    .poll(async () => (await slot(page, "selection-dock").boundingBox())!.x)
    .toBeCloseTo(12, 0);
  // A form footer reads this name for its own distance.
  const distance = await slot(page, "app-shell-main").evaluate((el) => {
    const footer = document.createElement("div");
    footer.setAttribute("data-sticky-footer", "");
    footer.style.cssText = "position: sticky; bottom: var(--sticky-bottom)";
    el.append(footer);
    return getComputedStyle(footer).bottom;
  });
  expect(distance).toBe("12px");
});

test("the selection card keeps the page's gutter, wherever the list stands", async ({
  page,
}) => {
  await open(page, SELECTION_DOCK, 768);
  const dock = slot(page, "selection-dock");
  // Before the list is measured the card keeps the gutter by itself.
  await expect
    .poll(() =>
      dock.evaluate((el) =>
        el.style.getPropertyValue("--_selection-dock-size"),
      ),
    )
    .toMatch(/px$/);
  const gutters = () =>
    dock.evaluate((el) => {
      const outer = el.getBoundingClientRect();
      const card = el
        .querySelector('[data-slot="selection-bar"]')!
        .getBoundingClientRect();
      return [card.left - outer.left, outer.right - card.right];
    });
  for (const gutter of await gutters())
    expect(gutter).toBeGreaterThanOrEqual(23.5);
  // A list pane at either edge of the page.
  for (const start of ["0px", "calc(100% - 320px)"]) {
    const [before, after] = await dock.evaluate((el, at) => {
      el.style.setProperty("--_selection-dock-start", at);
      el.style.setProperty("--_selection-dock-size", "320px");
      const outer = el.getBoundingClientRect();
      const card = el
        .querySelector('[data-slot="selection-bar"]')!
        .getBoundingClientRect();
      return [card.left - outer.left, outer.right - card.right];
    }, start);
    expect(before, start).toBeGreaterThanOrEqual(23.5);
    expect(after, start).toBeGreaterThanOrEqual(23.5);
  }
});

for (const [name, args, link, count] of [
  [
    "panel",
    "navMark:ink",
    '[data-slot="app-shell-nav-panel"] [data-slot="side-nav-link"][href$="/invoices"]',
    "side-nav-badge",
  ],
  [
    "top links",
    "navMark:ink;navigation:top",
    '[data-slot="app-shell-top-list"] a[href$="/invoices"]',
    "app-shell-top-badge",
  ],
] as const)
  for (const theme of ["Light", "Dark"] as const)
    test(`the count on the current item of the ${name} stands off an ink mark on the sheet's ground, ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`${storyUrl(PLAYGROUND, theme)}&args=${args}`, {
        waitUntil: "load",
      });
      await expect(shell(page)).toHaveAttribute("data-measured", "");
      const row = page.locator(link);
      await row.click();
      await expect(row).toHaveAttribute("data-current", /.*/);
      await page.mouse.move(640, 600);
      await expect
        .poll(() =>
          row.evaluate((el, badge) => {
            const fill = (part: Element) =>
              getComputedStyle(part).backgroundColor;
            return (
              fill(el.querySelector(`[data-slot="${badge}"]`)!) !== fill(el)
            );
          }, count),
        )
        .toBe(true);
    });

test("a quiet button in the panel's foot stands on the lines of the rows above it", async ({
  page,
}) => {
  await open(page, OVERVIEW, 1280);
  const lines = await slot(page, "app-shell-nav-panel").evaluate((panel) => {
    const word = (el: Element) => {
      const range = document.createRange();
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      // A Button keeps an empty text node before its word.
      while (walker.nextNode() && !walker.currentNode.textContent!.trim());
      range.selectNodeContents(walker.currentNode);
      return range.getBoundingClientRect().left;
    };
    const row = panel.querySelector(
      '[data-slot="side-nav-link"][href$="/settings"]',
    )!;
    const button = panel.querySelector(
      '[data-slot="app-shell-nav-foot"] > [data-slot="button"]',
    )!;
    const of = (el: Element, label: Element) => {
      const icon = el.querySelector("svg")!.getBoundingClientRect();
      return [icon.left, icon.width, word(label)];
    };
    return {
      row: of(row, row.querySelector('[data-slot="side-nav-label"]')!),
      button: of(button, button),
    };
  });
  for (const [i, at] of lines.row.entries())
    expect(lines.button[i]!).toBeCloseTo(at, 0);
});

test("a raised button lifts the fade over the bottom bar by its own overhang", async ({
  page,
}) => {
  await page.goto(`${storyUrl(PLAYGROUND)}&args=actionLook:raised`, {
    waitUntil: "load",
  });
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await expect
    .poll(() =>
      slot(page, "app-shell-bottom-bar").evaluate((el) => {
        const lead = parseFloat(getComputedStyle(el, "::before").top);
        return Math.round(-lead);
      }),
    )
    .toBe(44);
});

for (const width of [390, 1440])
  test(`${width}: nothing of the page shows round an open selection dock or under it`, async ({
    page,
  }) => {
    await open(page, SELECTION_DOCK, width);
    const dock = slot(page, "selection-dock");
    await expect(dock).toHaveAttribute("data-open", "");
    const shows = await beneath(page);
    const top = Math.ceil((await dock.boundingBox())!.y);
    expect((await shows(top - 80, top - 40)).flat).toBeGreaterThan(200);
    const { flat, arcs } = await shows(top);
    expect(flat).toBeLessThanOrEqual(1);
    expect(arcs).toBeLessThanOrEqual(64);
  });

// ── A line of the page in the bar's place (data-takes-bar) ──

for (const scroll of ["document", "main"] as const) {
  const scrollTo = (page: Page, top: number) =>
    page.evaluate(
      ([to, inMain]) => {
        const el = inMain
          ? document.querySelector('[data-slot="app-shell-main"]')!
          : document.scrollingElement!;
        el.scrollTop = to as number;
      },
      [top, scroll === "main"] as const,
    );
  /** What a tap in the middle of the bar's row would hit. */
  const hitsBar = (page: Page) =>
    page.evaluate(() =>
      Boolean(
        document
          .elementFromPoint(innerWidth - 30, 28)
          ?.closest('[data-slot="app-shell-topbar"]'),
      ),
    );
  const openLine = async (page: Page, width: number) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${storyUrl(BAR_LINE)}&args=scroll:${scroll}`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
  };

  test(`scroll=${scroll}: on a phone the page's line pins in the bar's place`, async ({
    page,
  }) => {
    await openLine(page, 390);
    const line = page.locator("[data-takes-bar]");
    // As in a PageShell: a size container must not hold the line's layer back.
    await line.evaluate(
      (el) => (el.parentElement!.style.containerType = "inline-size"),
    );
    const bar = slot(page, "app-shell-topbar");
    const top = async () => (await line.boundingBox())!.y;
    const barBox = (await bar.boundingBox())!;
    // At rest the page starts under the bar, as every page does.
    expect(await top()).toBeGreaterThanOrEqual(barBox.y + barBox.height);
    expect(await hitsBar(page)).toBe(true);
    // Halfway it moves with the scroll: no jump, and nothing shows through it.
    const rest = await top();
    // Its upper edge is soft on the way, and covers nothing of the bar at rest.
    const edge = () =>
      line.evaluate((el) => {
        const { content, height } = getComputedStyle(el, "::before");
        return content === "none" ? 0 : parseFloat(height);
      });
    expect(await edge()).toBe(0);
    await scrollTo(page, 30);
    await expect.poll(top).toBeCloseTo(rest - 30, 0);
    await expect.poll(edge).toBe(12);
    await expect(line).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await scrollTo(page, 600);
    await expect.poll(top).toBe(0);
    await expect(line).toHaveAttribute("data-stuck", "");
    expect((await line.boundingBox())!.height).toBe(barBox.height);
    expect(await hitsBar(page)).toBe(false);
  });

  test(`scroll=${scroll}: keyboard focus in the covered bar brings it back`, async ({
    page,
  }) => {
    await openLine(page, 390);
    await scrollTo(page, 600);
    await expect.poll(() => hitsBar(page)).toBe(false);
    await page.keyboard.press("Tab");
    for (let i = 0; i < 12; i++) {
      const inBar = await page.evaluate(() =>
        Boolean(
          document.activeElement?.closest('[data-slot="app-shell-topbar"]'),
        ),
      );
      if (inBar) break;
      await page.keyboard.press("Tab");
    }
    await expect.poll(() => hitsBar(page)).toBe(true);
    // A browser may scroll the page to the bar's own place as it takes focus:
    // back down, the bar still lies over the line, because focus is in it.
    await scrollTo(page, 600);
    await expect.poll(() => hitsBar(page)).toBe(true);
    await page
      .locator("[data-takes-bar] button")
      .first()
      .evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    await expect.poll(() => hitsBar(page)).toBe(false);
  });

  test(`scroll=${scroll}: a bar grown by large text is still covered whole`, async ({
    page,
  }) => {
    await openLine(page, 390);
    await shell(page).evaluate((el) =>
      el.style.setProperty("--au-app-shell-topbar-height", "92px"),
    );
    const bar = slot(page, "app-shell-topbar");
    const line = page.locator("[data-takes-bar]");
    await expect
      .poll(async () => (await bar.boundingBox())!.height)
      .toBeGreaterThanOrEqual(92);
    await scrollTo(page, 600);
    await expect.poll(async () => (await line.boundingBox())!.y).toBe(0);
    const { height } = (await bar.boundingBox())!;
    await expect
      .poll(async () => (await line.boundingBox())!.height)
      .toBeGreaterThanOrEqual(height);
  });

  test(`scroll=${scroll}: from a 40rem shell the line pins under the bar`, async ({
    page,
  }) => {
    await openLine(page, 768);
    await scrollTo(page, 600);
    const bar = (await slot(page, "app-shell-topbar").boundingBox())!;
    await expect
      .poll(
        async () => (await page.locator("[data-takes-bar]").boundingBox())!.y,
      )
      .toBeCloseTo(bar.y + bar.height, 0);
    expect(await hitsBar(page)).toBe(true);
    const colour = (name: string) =>
      page.locator(name).evaluate((el) => getComputedStyle(el).backgroundColor);
    // On a sheet the line is the sheet's own top.
    expect(await colour("[data-takes-bar]")).toBe(
      await colour('[data-slot="app-shell-main"]'),
    );
    // Without one, two bars that touch have one colour.
    await shell(page).evaluate((el) => el.setAttribute("data-frame", "blend"));
    await expect
      .poll(() => colour("[data-takes-bar]"))
      .toBe(await colour('[data-slot="app-shell-topbar"]'));
  });
}

// ── The way back in the bar (backInBar) ──
const BACK_IN_BAR = "components-page-frames-appshell--back-in-bar";

/** Opens the record page and scrolls its heading under the bar, or leaves it at rest. */
async function openRecord(
  page: Page,
  width: number,
  args = "",
  scrolled = true,
) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(
    `${storyUrl(BACK_IN_BAR)}&args=scrolled:!false${args ? `;${args}` : ""}`,
    { waitUntil: "load" },
  );
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  if (scrolled) await scrollRecord(page, 260);
}

/** Main or the document, whichever scrolls. */
const scrollRecord = (page: Page, top: number) =>
  page.evaluate((y) => {
    const main = document.querySelector("main")!;
    const own =
      document
        .querySelector('[data-slot="app-shell"]')!
        .getAttribute("data-scroll") === "main";
    (own ? main : document.scrollingElement!).scrollTo({ top: y });
  }, top);

const arrow = (page: Page) => slot(page, "app-shell-back");

/**
 * Presses the arrow where it stands, as a finger does. `click()` first brings its target into view, and while the
 * arrow is still coming in that scrolls the page back to its start, which takes the arrow away again.
 */
async function pressArrow(page: Page) {
  await expect(arrow(page)).toBeVisible();
  const box = (await arrow(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

for (const scroll of ["document", "main"])
  for (const width of [390, 1440])
    test(`scroll="${scroll}", ${width} px: the arrow comes with the title, leads back and leaves with it`, async ({
      page,
    }) => {
      await openRecord(page, width, `scroll:${scroll}`, false);
      await expect(arrow(page)).toHaveCount(0);
      await scrollRecord(page, 260);
      await expect(arrow(page)).toBeVisible();
      await expect(slot(page, "app-shell-title")).toHaveAttribute(
        "data-shown",
        "",
      );
      await expect(arrow(page)).toHaveAttribute("href", "/jobs/open");
      const [box, title] = [
        (await arrow(page).boundingBox())!,
        (await slot(page, "app-shell-title").boundingBox())!,
      ];
      expect(box.width).toBeCloseTo(44, 0);
      expect(box.height).toBeCloseTo(44, 0);
      expect(title.x).toBeCloseTo(box.x + box.width + 4, 0);
      await scrollRecord(page, 0);
      await expect(arrow(page)).toHaveCount(0);
      await scrollRecord(page, 260);
      await pressArrow(page);
      await expect(page.locator("main h1")).toHaveText("Open jobs");
      await expect(arrow(page)).toHaveCount(0);
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(
        "BODY",
      );
    });

for (const width of [390, 1440])
  test(`at ${width} px the arrow's line stands on the title's edge`, async ({
    page,
  }) => {
    await openRecord(page, width);
    await expect(arrow(page)).toBeVisible();
    const off = await page.evaluate(() => {
      const line = document
        .querySelector('[data-slot="app-shell-back"] path')!
        .getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("main h1")!);
      return line.left - range.getBoundingClientRect().left;
    });
    expect(Math.abs(off)).toBeLessThanOrEqual(1.5);
  });

test("a trail has an arrow only where it is one link", async ({ page }) => {
  await openRecord(page, 390, "way:trail");
  await expect(arrow(page)).toHaveAttribute("href", "/jobs/open");
  await openRecord(page, 1440, "way:trail");
  await expect(slot(page, "app-shell-title")).toHaveAttribute("data-shown", "");
  await expect(arrow(page)).toHaveCount(0);
});

test("without a title in the bar the arrow stands before the brand", async ({
  page,
}) => {
  for (const args of ["titleInBar:never", "way:untitled"]) {
    await openRecord(page, 390, args);
    await expect(arrow(page)).toBeVisible();
    const box = (await arrow(page).boundingBox())!;
    const mark = (await page
      .locator('[data-slot="app-shell-topbar"] [data-slot="brand-mark"]')
      .boundingBox())!;
    expect(mark.x).toBeGreaterThanOrEqual(box.x + box.width);
    expect(mark.width).toBeGreaterThan(20);
  }
});

test("the keyboard does not reach the arrow, and the page has one back link", async ({
  page,
}) => {
  await openRecord(page, 390);
  await expect(arrow(page)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Back to/ })).toHaveCount(1);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-slot"),
      ),
    ).not.toBe("app-shell-back");
  }
});

test('with titleInBar="never" the arrow waits for the heading, not for the back link', async ({
  page,
}) => {
  await openRecord(page, 390, "titleInBar:never", false);
  // As far as the back link's lower edge under the bar, with the heading still below it.
  const top = await page.evaluate(() => {
    const bar = document
      .querySelector('[data-slot="app-shell-topbar"]')!
      .getBoundingClientRect();
    const link = document
      .querySelector('[data-slot="page-header-back"]')!
      .getBoundingClientRect();
    return Math.ceil(link.bottom - bar.bottom) + 2;
  });
  await scrollRecord(page, top);
  await page.waitForTimeout(200);
  await expect(arrow(page)).toHaveCount(0);
  await scrollRecord(page, 260);
  await expect(arrow(page)).toBeVisible();
});

test("a handler around the header that keeps the back link from leaving keeps the arrow too", async ({
  page,
}) => {
  await openRecord(page, 390);
  await page.evaluate(() => {
    const said = window as unknown as { presses: number };
    said.presses = 0;
    document
      .querySelector('[data-slot="page-header"]')!
      .addEventListener("click", (e) => {
        said.presses += 1;
        e.preventDefault();
      });
  });
  await pressArrow(page);
  expect(
    await page.evaluate(
      () => (window as unknown as { presses: number }).presses,
    ),
  ).toBe(1);
  await expect(page.locator("main h1")).not.toHaveText("Open jobs");
});

test.describe("with motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });
  for (const [width, args] of [
    [1440, "scoped:!true"],
    [832, "scoped:!true"],
    [390, ""],
  ] as const)
    test(`the arrow comes beside the title at ${width} px, ${args ? "with" : "without"} a scope`, async ({
      page,
    }) => {
      await openRecord(page, width, args);
      await expect(slot(page, "app-shell-title")).toHaveAttribute(
        "data-shown",
        "",
      );
      await page.waitForTimeout(500);
      await expect(arrow(page)).toBeVisible();
    });
});

/**
 * The widths from `from` down to `to`, in parts of at most 27 new ones: a width takes a third of a second in CI.
 * A part begins with the last width of the one before, so every step from one width to the next is made.
 */
function widthParts(from: number, to: number): number[][] {
  const step = from > 640 ? 6 : 3;
  const all: number[] = [];
  for (let width = from; width >= to; width -= step) all.push(width);
  const size = Math.ceil(all.length / Math.ceil(all.length / 27));
  const parts: number[][] = [];
  for (let at = 0; at < all.length; at += size)
    parts.push(all.slice(Math.max(0, at - 1), at + size));
  return parts;
}

/** Each with the parts taken out of the row, so that the widths where an arrow just fits lie in the sweep. */
for (const { args, widths, out, name } of [
  {
    args: "navigation:sidebar;scoped:!true",
    from: 479,
    to: 320,
    out: ["command", "actions"],
    name: "North",
  },
  // From 40rem the row wraps, and the search keeps its width.
  ...["auto", "drawer", "sidebar"].map((navigation) => ({
    args: `navigation:${navigation};scoped:!true;longTitle:!true`,
    from: 1100,
    to: 640,
    out: ["account"],
    name: "Northern Harbour Holdings",
  })),
  // With the account in the row: its margins count too.
  {
    args: "navigation:drawer;scoped:!true;longTitle:!true;titleInBar:never",
    from: 1000,
    to: 640,
    out: [],
    name: "Northern Harbour Holdings",
  },
].flatMap(({ from, to, ...sweep }) =>
  widthParts(from, to).map((widths) => ({ ...sweep, widths })),
))
  test(`the arrow comes to rest at every width beside a scope, ${widths[0]} to ${widths.at(-1)} px: ${args}`, async ({
    page,
  }) => {
    await openRecord(page, widths[0]!, args);
    await page.evaluate(
      ([parts, words]) => {
        for (const part of parts)
          document.querySelector(`[data-slot="app-shell-${part}"]`)?.remove();
        document.querySelector(
          '[data-slot="app-shell-scope"] .truncate',
        )!.textContent = words;
      },
      [out, name] as const,
    );
    const bad: string[] = [];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 640 });
      await scrollRecord(page, 0);
      await expect(arrow(page)).toHaveCount(0);
      const plain = (await slot(page, "app-shell-topbar-row").boundingBox())!;
      await scrollRecord(page, 260);
      // Five frames to settle, then six in which nothing may change any more.
      const seen = await page.evaluate(async () => {
        const frame = () => new Promise((done) => requestAnimationFrame(done));
        const at = (part: string) =>
          document.querySelector(
            `[data-slot="app-shell-topbar"] [data-slot="app-shell-${part}"]`,
          );
        for (let i = 0; i < 5; i++) await frame();
        // Every change counts: an arrow that comes and goes within one frame looks at rest from frame to frame.
        let changes = 0;
        const watch = new MutationObserver((all) => (changes += all.length));
        watch.observe(at("lead")!, {
          attributes: true,
          attributeFilter: ["data-back"],
        });
        for (let i = 0; i < 6; i++) await frame();
        watch.disconnect();
        const last = at("back") !== null;
        // The brand's mark, where it is drawn beside the arrow, ends before the scope.
        const mark = at("home")?.querySelector('[data-form="mark"]');
        const cut = at("home")!.getBoundingClientRect().width < 1;
        const over =
          last && mark && !cut && !at("title")?.hasAttribute("data-shown")
            ? mark.getBoundingClientRect().right -
              at("scope")!.getBoundingClientRect().left
            : 0;
        return { changes, over: Math.round(over) };
      });
      // And the arrow never costs a second line.
      const row = (await slot(page, "app-shell-topbar-row").boundingBox())!;
      const taller = Math.round(row.height - plain.height);
      if (seen.changes > 0 || seen.over > 1 || taller > 1)
        bad.push(`${width}: ${JSON.stringify({ ...seen, taller })}`);
    }
    expect(bad).toEqual([]);
  });

test("the brand's link under the keyboard stands in the arrow's place, on one line", async ({
  page,
}) => {
  await openRecord(
    page,
    1000,
    "navigation:drawer;scoped:!true;titleInBar:never",
  );
  const lead = page.locator(
    '[data-slot="app-shell-topbar"] [data-slot="app-shell-lead"]',
  );
  // Down to the first width with the arrow alone.
  let width = 1000;
  while (width > 640 && (await lead.getAttribute("data-alone")) === null) {
    width -= 4;
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(50);
  }
  await expect(lead).toHaveAttribute("data-alone", "");
  const row = slot(page, "app-shell-topbar-row");
  const before = (await row.boundingBox())!.height;
  await slot(page, "app-shell-menu-button").focus();
  await page.keyboard.press("Tab");
  const home = lead.locator('[data-slot="app-shell-home"]');
  await expect(home).toBeFocused();
  await expect(arrow(page)).toBeHidden();
  const mark = (await home.locator('[data-form="mark"]').boundingBox())!;
  const scope = (await slot(page, "app-shell-scope").boundingBox())!;
  expect(mark.width).toBeGreaterThan(20);
  expect(mark.x + mark.width).toBeLessThanOrEqual(scope.x + 1);
  expect((await row.boundingBox())!.height).toBeCloseTo(before, 0);
});

test("beside a long scope the bar stays on one line, and the arrow does not flicker", async ({
  page,
}) => {
  await openRecord(
    page,
    1000,
    "navigation:drawer;scoped:!true;titleInBar:never",
  );
  const seen = await page.evaluate(async () => {
    const shell = document.querySelector<HTMLElement>(
      '[data-slot="app-shell"]',
    )!;
    const at = (part: string) =>
      shell.querySelector<HTMLElement>(
        `[data-slot="app-shell-topbar"] [data-slot="app-shell-${part}"]`,
      );
    const row = at("topbar-row")!;
    const lead = at("lead")!;
    at("scope")!.querySelector(".truncate")!.textContent =
      "Northern Harbour Holdings and Partners";
    const frames = async (count: number) => {
      for (let i = 0; i < count; i++)
        await new Promise((done) => requestAnimationFrame(done));
    };
    const root = document.scrollingElement!;
    const lines = () => Math.round(row.getBoundingClientRect().height);
    const least = Math.round(parseFloat(getComputedStyle(row).minBlockSize));
    // The row is one line at every width of a tablet, and at one of them the arrow stands alone.
    const wrapped: number[] = [];
    let width = 1000;
    for (; width > 640; width -= 8) {
      shell.style.inlineSize = `${width}px`;
      root.scrollTop = 0;
      await frames(6);
      if (lines() > least + 1) wrapped.push(width);
      root.scrollTop = 400;
      await frames(6);
      if (lines() > least + 1) wrapped.push(width);
      if (lead.hasAttribute("data-alone")) break;
    }
    let toggles = 0;
    new MutationObserver((all) => (toggles += all.length)).observe(lead, {
      attributes: true,
      attributeFilter: ["data-back"],
    });
    const restless: string[] = [];
    let shown = 0;
    let steps = 0;
    for (let top = 0; top <= 240; top += 6) {
      root.scrollTop = top;
      await frames(6);
      toggles = 0;
      await frames(10);
      if (toggles > 0) restless.push(`${top}: ${toggles}`);
      if (lead.hasAttribute("data-back")) shown++;
      steps++;
    }
    return { width, wrapped, restless, shown, steps };
  });
  expect(seen.wrapped).toEqual([]);
  expect(seen.width).toBeGreaterThan(640);
  expect(seen.shown).toBeGreaterThan(0);
  expect(seen.shown).toBeLessThan(seen.steps);
  expect(seen.restless).toEqual([]);
});

test("the arrow alone pushes nothing out of a bar without a scope", async ({
  page,
}) => {
  await openRecord(page, 760, "navigation:drawer;longTitle:!true");
  await slot(page, "app-shell-actions").evaluate(
    (el) => (el.style.minInlineSize = "24rem"),
  );
  let alone = 0;
  for (let width = 760; width >= 640; width -= 8) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(80);
    const seen = await page.evaluate(() => {
      const row = document.querySelector('[data-slot="app-shell-topbar-row"]')!;
      const box = row.getBoundingClientRect();
      const ends = [...row.children].map(
        (el) => el.getBoundingClientRect().right,
      );
      return {
        out: Math.round(Math.max(...ends) - box.right),
        alone: row.querySelector("[data-alone]") !== null,
      };
    });
    if (seen.alone) alone++;
    expect(seen.out, `at ${width}`).toBeLessThanOrEqual(0);
  }
  expect(alone).toBeGreaterThan(0);
});

test("a logo of the app's own beside the arrow ends before the scope", async ({
  page,
}) => {
  await openRecord(
    page,
    1000,
    "navigation:drawer;scoped:!true;titleInBar:never",
  );
  await page.evaluate(() => {
    const logo = document.createElement("span");
    logo.dataset.testid = "own-logo";
    logo.style.cssText = "flex:none;inline-size:120px;block-size:24px";
    document
      .querySelector('[data-slot="app-shell-topbar"] [data-slot="brand-mark"]')!
      .replaceWith(logo);
  });
  let both = 0;
  for (let width = 1000; width >= 640; width -= 12) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(80);
    const seen = await page.evaluate(() => {
      const at = (part: string) =>
        document.querySelector(
          `[data-slot="app-shell-topbar"] [data-slot="app-shell-${part}"]`,
        );
      const lead = at("lead")!;
      return {
        both:
          lead.hasAttribute("data-back") && !lead.hasAttribute("data-alone"),
        // What is drawn of it: the logo, or less where the box around it cuts it.
        over:
          Math.min(
            document
              .querySelector('[data-testid="own-logo"]')!
              .getBoundingClientRect().right,
            at("brand")!.getClientRects()[0]?.right ?? Infinity,
          ) - at("scope")!.getBoundingClientRect().left,
      };
    });
    if (!seen.both) continue;
    both++;
    expect(seen.over, `at ${width}`).toBeLessThanOrEqual(1);
  }
  expect(both).toBeGreaterThan(0);
});

test("beside a slim rail the scope follows the arrow without a hole", async ({
  page,
}) => {
  for (const width of [500, 620]) {
    await openRecord(
      page,
      width,
      "navigation:sidebar;scoped:!true;titleInBar:never",
    );
    await expect(arrow(page)).toBeVisible();
    const back = (await arrow(page).boundingBox())!;
    const scope = (await slot(page, "app-shell-scope").boundingBox())!;
    expect(Math.abs(scope.x - back.x - back.width)).toBeLessThanOrEqual(6);
  }
});

for (const more of [
  "",
  "longTitle:!true",
  "titleInBar:always;longTitle:!true",
  "titleInBar:never",
  "way:untitled",
  "scoped:!true",
  "scoped:!true;longTitle:!true",
  "scoped:!true;titleInBar:never",
])
  test(`from 390 down to 320 px the bar with a menu button is one row: ${more || "title"}`, async ({
    page,
  }) => {
    for (const width of [390, 360, 320]) {
      await openRecord(
        page,
        width,
        `bottomBar:!false${more ? `;${more}` : ""}`,
      );
      await expect(slot(page, "app-shell-menu-button")).toBeVisible();
      // Beside a scope the room decides: its own test below.
      if (/scoped/.test(more)) await page.waitForTimeout(300);
      else if (/never|untitled/.test(more))
        await expect(arrow(page)).toBeVisible();
      else
        await expect(slot(page, "app-shell-title")).toHaveAttribute(
          "data-shown",
          "",
        );
      const bar = await page.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const row = document.querySelector(
          '[data-slot="app-shell-topbar-row"]',
        )!;
        const at = (name: string) =>
          document.querySelector(`[data-slot="app-shell-${name}"]`);
        const title = at("title");
        // While the title shows, the brand has faded out behind it.
        const words = title?.hasAttribute("data-shown") ? "title" : "home";
        const parts = [
          "menu-button",
          "back",
          words,
          "scope",
          "command",
          "actions",
          "account",
        ]
          .map((name) =>
            document.querySelector(
              `[data-slot="app-shell-topbar"] [data-slot="app-shell-${name}"]`,
            ),
          )
          .filter((el): el is Element => el !== null)
          .map(box)
          .filter((b) => b.width > 0);
        return {
          height: box(row).height,
          wide: row.scrollWidth - row.clientWidth,
          back: at("back") ? box(at("back")!).width : null,
          overlap: Math.max(
            ...parts.slice(1).map((part, i) => parts[i]!.right - part.left),
          ),
          title: title && {
            shown: title.hasAttribute("data-shown"),
            width: title.clientWidth,
            cut: title.scrollWidth > title.clientWidth + 1,
          },
        };
      });
      expect(bar.height, `${width} px`).toBeLessThanOrEqual(64);
      expect(bar.wide, `${width} px`).toBeLessThanOrEqual(0);
      expect(bar.overlap, `${width} px`).toBeLessThanOrEqual(1);
      if (bar.back !== null) expect(bar.back).toBeCloseTo(44, 0);
      if (bar.back !== null && bar.title?.shown && bar.title.cut)
        expect(bar.title.width, `${width} px`).toBeGreaterThanOrEqual(95);
    }
  });

test("beside a long title at 320 px the title stands alone, and the arrow comes with the room", async ({
  page,
}) => {
  await openRecord(page, 320, "bottomBar:!false;longTitle:!true");
  await expect(slot(page, "app-shell-title")).toHaveAttribute("data-shown", "");
  await expect(arrow(page)).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(arrow(page)).toBeVisible();
  await expect(slot(page, "app-shell-title")).toHaveAttribute("data-shown", "");
});

for (const args of [
  "scoped:!true",
  "scoped:!true;longTitle:!true",
  "navigation:sidebar;scoped:!true",
  "navigation:drawer;scoped:!true",
  "bottomBar:!false;scoped:!true;titleInBar:never",
])
  test(`beside a scope there is a way back or a title one can read, and the scope can be read too: ${args}`, async ({
    page,
  }) => {
    await openRecord(page, 320, args);
    const bad: string[] = [];
    for (const width of [
      320, 360, 390, 412, 430, 460, 480, 560, 600, 640, 744,
    ]) {
      await page.setViewportSize({ width, height: 640 });
      await scrollRecord(page, 260);
      await page.waitForTimeout(350);
      const seen = await page.evaluate(() => {
        const at = (name: string) =>
          document.querySelector<HTMLElement>(
            `[data-slot="app-shell-topbar"] [data-slot="app-shell-${name}"]`,
          );
        const title = at("title");
        const shown = title?.hasAttribute("data-shown") ?? false;
        const name = at("scope")!.querySelector(".truncate")!;
        return {
          arrow: at("back")?.getBoundingClientRect().width ?? 0,
          shown,
          title: Math.round(title?.clientWidth ?? 0),
          cut: title !== null && title.scrollWidth > title.clientWidth + 1,
          scopeCut: name.scrollWidth > name.clientWidth + 1,
          scope: Math.round(
            at("scope")!.firstElementChild!.getBoundingClientRect().width,
          ),
        };
      });
      const reads = seen.shown && (!seen.cut || seen.title >= 95);
      const arrow = seen.arrow > 43;
      const scopeReads = !seen.scopeCut || seen.scope >= 79;
      // No arrow and no title: only where the arrow, 44 px and 4, would have left the scope less than 5rem.
      const tooNarrow = seen.scopeCut && seen.scope < 80 + 48;
      if (arrow ? !scopeReads : !reads && !tooNarrow)
        bad.push(`${width}: ${JSON.stringify(seen)}`);
    }
    expect(bad).toEqual([]);
  });

test("without a title in the bar the arrow stands before the mark, without the brand's name", async ({
  page,
}) => {
  await openRecord(page, 390, "way:untitled");
  await expect(arrow(page)).toBeVisible();
  const topbar = page.locator('[data-slot="app-shell-topbar"]');
  await expect(topbar.locator('[data-form="mark"]').first()).toBeVisible();
  await expect(topbar.locator('[data-form="full"]').first()).toBeHidden();
});

test("beside links in the bar there is no arrow", async ({ page }) => {
  await openRecord(page, 1440, "navigation:top");
  await expect(arrow(page)).toHaveCount(0);
});

// ── A title that stands in the bar only (PageHeader's titlePlacement) ──
const TITLE_IN_BAR = "components-page-frames-appshell--title-in-bar";

async function openOverview(page: Page, width: number, args = "") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`${storyUrl(TITLE_IN_BAR)}&args=${args}`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await shellWide(page, width, 800);
}

/** How far the page's content starts below its column's upper edge, and how large the heading is drawn. */
const pageStart = (page: Page) =>
  page.evaluate(() => {
    const content = document.querySelector('[data-testid="content"]')!;
    const column = content.parentElement!;
    const heading = document.querySelector("main h1")!;
    const hidden = heading.closest(".away");
    return {
      gap:
        content.getBoundingClientRect().top -
        column.getBoundingClientRect().top -
        parseFloat(getComputedStyle(column).paddingTop),
      // Storybook's own page around the story has headings too, out of sight.
      headings: [
        ...document.querySelectorAll('[data-slot="app-shell"] h1'),
      ].map((el) => el.textContent!.trim()),
      line: (hidden ?? heading).getBoundingClientRect().height,
      wide: document.documentElement.scrollWidth - innerWidth,
    };
  });

for (const width of [390, 1440])
  test(`at ${width} px a title placed in the bar shows at rest, and the page starts with its content`, async ({
    page,
  }) => {
    await openOverview(page, width);
    const title = slot(page, "app-shell-title");
    await expect(title).toHaveAttribute("data-shown", "");
    await expect(title).toHaveAttribute("data-title", "Overview");
    const at = await pageStart(page);
    expect(at.headings).toEqual(["Overview"]);
    expect(at.gap).toBeCloseTo(0, 0);
    expect(at.line).toBeLessThanOrEqual(1);
    expect(at.wide).toBeLessThanOrEqual(0);
    await expect(
      page.getByRole("heading", { level: 1, name: "Overview" }),
    ).toHaveCount(1);
    // In a column with a gap the header asks for none.
    await page.locator('[data-testid="content"]').evaluate((el) => {
      el.parentElement!.style.cssText +=
        ";display:flex;flex-direction:column;gap:2rem";
    });
    expect((await pageStart(page)).gap).toBeCloseTo(0, 0);
    // A page beside it draws its title, and the bar has it once it is scrolled.
    const nav = slot(
      page,
      width === 390 ? "bottom-nav" : "app-shell-nav-panel",
    );
    await nav.locator('a[href="/schedule"]').first().click();
    await expect(page.locator("main h1")).toHaveText("Jobs");
    await expect(title).not.toHaveAttribute("data-shown");
    expect(
      (await page.locator("main h1").boundingBox())!.height,
    ).toBeGreaterThan(20);
    await scrollRecord(page, 400);
    await expect(title).toHaveAttribute("data-shown", "");
    await expect(title).toHaveAttribute("data-title", "Jobs");
    await nav.locator('a[href="/"]:visible').last().click();
    await expect(title).toHaveAttribute("data-title", "Overview");
    await expect(title).toHaveAttribute("data-shown", "");
  });

for (const args of ["titleInBar:never", "navigation:top"])
  test(`a title placed in the bar is drawn on the page where the bar takes none: ${args}`, async ({
    page,
  }) => {
    await openOverview(page, 1200, args);
    await expect(slot(page, "app-shell-title")).toHaveCount(0);
    const at = await pageStart(page);
    expect(at.line).toBeGreaterThan(20);
    expect(at.gap).toBeGreaterThan(at.line);
  });

test("a title placed in the bar is drawn without a shell around the page", async ({
  page,
}) => {
  await page.goto(
    `${storyUrl("components-page-frames-pageheader--playground")}&args=titlePlacement:bar;headingLevel:1`,
    { waitUntil: "load" },
  );
  const heading = page.getByRole("heading", { level: 1, name: "Job 1042" });
  expect((await heading.boundingBox())!.height).toBeGreaterThan(20);
});

test("a title placed in the bar moves to the page where a narrow sidebar shell shows the scope alone", async ({
  page,
}) => {
  await openOverview(page, 480, "navigation:sidebar;about:year");
  const title = slot(page, "app-shell-title");
  await expect(title).toHaveAttribute("data-shown", "");
  expect((await title.boundingBox())!.width).toBeGreaterThan(30);
  await shellWide(page, 479, 800);
  await expect
    .poll(async () => (await pageStart(page)).line)
    .toBeGreaterThan(20);
  await shellWide(page, 480, 800);
  await expect
    .poll(async () => (await pageStart(page)).line)
    .toBeLessThanOrEqual(1);
  // A scope that renders nothing leaves the bar to the title.
  await openOverview(page, 390, "navigation:sidebar;about:empty");
  await expect(title).toHaveAttribute("data-shown", "");
  expect((await title.boundingBox())!.width).toBeGreaterThan(30);
  expect((await pageStart(page)).line).toBeLessThanOrEqual(1);
});

// `auto` has its bottom bar on a phone, `drawer` a menu button in the top bar, which leaves the title less.
for (const [navigation, least] of [
  ["auto", 85],
  ["drawer", 38],
  ["sidebar", 90],
] as const)
  test(`a long title placed in the bar stays beside a long scope, on one line and at rest: ${navigation}`, async ({
    page,
  }) => {
    await openOverview(
      page,
      1200,
      `navigation:${navigation};about:client;longTitle:!true;bottomBar:!${navigation === "auto"}`,
    );
    const title = slot(page, "app-shell-title");
    for (const width of [
      1200, 1024, 1023, 960, 832, 744, 700, 640, 639, 560, 480, 390, 320,
    ]) {
      if (navigation === "sidebar" && width < 480) continue;
      await shellWide(page, width, 800);
      await expect(title, `${width} px`).toHaveAttribute("data-shown", "");
      const read = () =>
        slot(page, "app-shell-topbar-row").evaluate((row) => {
          const parts = [...row.children]
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 0);
          return {
            lines: new Set(parts.map((r) => Math.round(r.top + r.height / 2)))
              .size,
            clash: parts.some(
              (r, at) =>
                r.right >
                (parts[at + 1]?.left ?? row.getBoundingClientRect().right) + 1,
            ),
          };
        });
      await expect
        .poll(read, `${width} px`)
        .toEqual({ lines: 1, clash: false });
      const box = (await title.boundingBox())!;
      expect(box.width, `the title at ${width} px`).toBeGreaterThanOrEqual(
        width >= 390 ? 90 : least,
      );
      const scope = (await slot(page, "app-shell-scope").boundingBox())!;
      expect(scope.width, `the scope at ${width} px`).toBeGreaterThanOrEqual(
        43,
      );
      // Nothing goes on moving.
      await page.waitForTimeout(100);
      expect((await title.boundingBox())!, `${width} px`).toEqual(box);
    }
  });

for (const [about, width, both] of [
  ["none", 390, true],
  ["client", 700, false],
  ["client", 1440, true],
] as const)
  test(`under a title placed in the bar the arrow waits for the back link, and the title stays: scope ${about} at ${width} px`, async ({
    page,
  }) => {
    await openOverview(
      page,
      width,
      `way:!true;backInBar:scrolled;about:${about};longTitle:!${about === "client"}`,
    );
    const title = slot(page, "app-shell-title");
    await expect(title).toHaveAttribute("data-shown", "");
    await expect(arrow(page)).toHaveCount(0);
    await scrollRecord(page, 300);
    await page.waitForTimeout(200);
    await expect(arrow(page)).toHaveCount(both ? 1 : 0);
    await expect(title).toHaveAttribute("data-shown", "");
    // Up to 6rem, or whole where it is shorter.
    const { wide, whole } = await title.evaluate((el) => ({
      wide: el.getBoundingClientRect().width,
      whole: el.scrollWidth <= el.clientWidth,
    }));
    if (!whole) expect(wide).toBeGreaterThanOrEqual(90);
    await scrollRecord(page, 0);
    await expect(arrow(page)).toHaveCount(0);
    await expect(title).toHaveAttribute("data-shown", "");
  });

for (const [width, args, line] of [
  [390, "extras:!true;way:!true", "two"],
  [744, "extras:!true;way:!true", "one"],
  [1440, "extras:!true;way:!true", "one"],
  [1200, "extras:!true", "none"],
] as const)
  test(`a header whose title stands in the bar keeps its actions at its end: ${args} at ${width} px`, async ({
    page,
  }) => {
    await openOverview(page, width, args);
    const at = await page.evaluate(() => {
      const header = document.querySelector('[data-slot="page-header"]')!;
      const box = (sel: string) => {
        const r = header.querySelector(sel)?.getBoundingClientRect();
        return (
          r && {
            top: r.top,
            bottom: r.bottom,
            end: r.right,
            middle: r.top + r.height / 2,
          }
        );
      };
      const own = header.getBoundingClientRect();
      return {
        top: own.top,
        end: own.right,
        button: box('[data-slot="page-header-actions"] button')!,
        link: box('[data-slot="page-header-back"]'),
      };
    });
    expect(Math.abs(at.button.end - at.end)).toBeLessThanOrEqual(1);
    if (line === "none") expect(at.button.top).toBeCloseTo(at.top, 0);
    if (line === "one") {
      expect(at.button.top).toBeCloseTo(at.top, 0);
      expect(Math.abs(at.link!.middle - at.button.middle)).toBeLessThanOrEqual(
        1,
      );
    }
    if (line === "two")
      expect(at.button.top).toBeGreaterThanOrEqual(at.link!.bottom);
  });

/** A trail beside the page's actions: which form it has, and where the actions stand. */
const trailLine = (page: Page) =>
  page.evaluate(() => {
    const header = document.querySelector('[data-slot="page-header"]')!;
    const box = (sel: string) =>
      header.querySelector(sel)!.getBoundingClientRect();
    const trail = box('[data-slot="breadcrumbs"]');
    const actions = box('[data-slot="page-header-actions"]');
    const steps = [
      ...header.querySelectorAll('[data-slot="breadcrumbs-item"]'),
    ].map((el) => el.getBoundingClientRect());
    return {
      wide: header.getBoundingClientRect().width,
      room: trail.width,
      end: Math.abs(header.getBoundingClientRect().right - actions.right),
      link: box('[data-slot="breadcrumbs-back"]').width > 0,
      steps: steps.filter((step) => step.width > 0).length,
      // One line, and nothing of it under the actions.
      rows: new Set(steps.map((step) => Math.round(step.top))).size,
      // The first step's name is short: whole, whatever the others are.
      first: (() => {
        const el = header.querySelector(
          '[data-slot="breadcrumbs-item"] .crumb-label',
        )!;
        return el.scrollWidth - el.clientWidth;
      })(),
      over: Math.max(...steps.map((step) => step.right)) - trail.right,
      beside: actions.top < trail.bottom && actions.left >= trail.right,
    };
  });

test("beside a trail the actions keep its line, and from 40rem the trail keeps its steps", async ({
  page,
}) => {
  await openOverview(page, 700, "extras:!true;trail:!true");
  for (const names of ["short", "long"]) {
    if (names === "long")
      await page
        .locator('[data-slot="breadcrumbs-item"] .crumb-label')
        .evaluateAll((els) =>
          els
            .slice(1)
            .forEach(
              (el) => (el.textContent = "A name of many words ".repeat(3)),
            ),
        );
    for (const width of [700, 820, 900, 1024, 1440]) {
      await shellWide(page, width, 800);
      const at = await trailLine(page);
      const where = `${names} names, ${width} px`;
      expect(at.beside, `${where}: one line`).toBe(true);
      expect(at.end, `${where}: at the end`).toBeLessThanOrEqual(1);
      expect(at.link, `${where}: one link back`).toBe(at.wide < 640);
      if (at.link) continue;
      expect(at.steps, `${where}: steps`).toBeGreaterThan(1);
      expect(at.rows, `${where}: rows`).toBe(1);
      expect(at.first, `${where}: a short name whole`).toBeLessThanOrEqual(1);
      expect(at.over, `${where}: cut inside`).toBeLessThanOrEqual(1);
    }
  }
  // More actions leave it less than 24rem: one link back, still on the line.
  await shellWide(page, 1024, 800);
  await slot(page, "page-header-actions").evaluate((el) => {
    const { width } = el.closest("header")!.getBoundingClientRect();
    (el as HTMLElement).style.inlineSize = `${width - 16 - 360}px`;
  });
  const tight = await trailLine(page);
  expect(tight.room).toBeLessThan(384);
  expect(tight.link).toBe(true);
  expect(tight.steps).toBe(0);
  expect(tight.beside).toBe(true);
});

/** The heading as it is drawn: out of sight it is a pixel wide. */
const headingSize = (page: Page) =>
  page.locator('[data-slot="app-shell"] main h1').evaluate((el) => {
    const { width, height } = (
      el.closest(".away") ?? el
    ).getBoundingClientRect();
    return { width, height };
  });

for (const args of ["", "extras:!true;trail:!true"])
  test(`a title placed in the bar is drawn on paper and without script: ${args || "alone"}`, async ({
    page,
    browser,
  }) => {
    await openOverview(page, 1024, args);
    expect((await headingSize(page)).height).toBeLessThanOrEqual(1);
    await page.emulateMedia({ media: "print" });
    const paper = await headingSize(page);
    expect(paper.height).toBeGreaterThan(20);
    expect(paper.width).toBeGreaterThan(60);
    await page.emulateMedia({ media: null });
    // The story needs script to render: take its page along as plain HTML.
    const html = await page.evaluate(() => {
      const css = [...document.styleSheets]
        .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
        .join("\n");
      const copy = document.documentElement.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("script, link, style").forEach((el) => el.remove());
      const style = document.createElement("style");
      style.textContent = css;
      copy.querySelector("head")!.append(style);
      return `<!doctype html>${copy.outerHTML}`;
    });
    // With script the copy hides it: its styles arrived.
    const scripted = await browser.newContext();
    const copy = await scripted.newPage();
    await copy.setContent(html);
    expect((await headingSize(copy)).height).toBeLessThanOrEqual(1);
    await scripted.close();
    const context = await browser.newContext({ javaScriptEnabled: false });
    const plain = await context.newPage();
    await plain.setContent(html);
    const drawn = await headingSize(plain);
    expect(drawn.height).toBeGreaterThan(20);
    expect(drawn.width).toBeGreaterThan(60);
    await context.close();
  });

for (const navigation of ["auto", "drawer"])
  test(`a long title placed in the bar keeps 16 px from the search field: ${navigation}`, async ({
    page,
  }) => {
    await openOverview(page, 744, `navigation:${navigation};longTitle:!true`);
    for (const width of [744, 640]) {
      await shellWide(page, width, 800);
      // Cut, so the room beside it is kept and not only left over.
      await expect
        .poll(() =>
          slot(page, "app-shell-title").evaluate(
            (el) => el.scrollWidth - el.clientWidth,
          ),
        )
        .toBeGreaterThan(0);
      await expect
        .poll(
          async () => {
            const title = (await slot(page, "app-shell-title").boundingBox())!;
            const field = (await slot(
              page,
              "app-shell-command",
            ).boundingBox())!;
            return field.x - title.x - title.width;
          },
          { message: `${width} px` },
        )
        .toBeGreaterThanOrEqual(15.5);
    }
  });

// ── Focus in the frame leaves the page where it is ──
for (const [width, model] of [
  [390, "auto"],
  [744, "auto"],
  [1440, "auto"],
  [1440, "drawer"],
  [1440, "sidebar"],
  [1440, "top"],
  [390, "banner"],
  [1440, "banner"],
] as const)
  test(`a control of the frame that takes focus does not scroll the page: ${model} at ${width} px`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 800 });
    await page.goto(
      model === "banner"
        ? storyUrl("components-page-frames-appshell--banner-notice")
        : `${storyUrl("components-page-frames-appshell--scope")}&args=navigation:${model}`,
      { waitUntil: "load" },
    );
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    // A pinned list head and an action bar write their room inline.
    await page.evaluate(() => {
      const { style } = document.documentElement;
      style.scrollPaddingTop = "136px";
      style.scrollPaddingBottom = "90px";
      // Longer than any window here, so there is somewhere to scroll.
      document.querySelector<HTMLElement>("main")!.style.minHeight = "3000px";
      const button = document.createElement("button");
      button.textContent = "Own";
      document.querySelector('[data-slot="app-shell-banner"]')?.append(button);
    });
    const seen = await page.evaluate(async () => {
      const frames = () =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(ok)),
        );
      const controls = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-slot="app-shell"] :is(a, button, input, [tabindex="0"])',
        ),
      ].filter(
        (el) =>
          !el.closest("main") &&
          // The skip links stand outside the frame's parts and scroll by themselves.
          el.dataset["slot"] !== "app-shell-skip-link" &&
          el.checkVisibility({ visibilityProperty: true }) &&
          el.getClientRects().length > 0,
      );
      const moved: string[] = [];
      let count = 0;
      for (const el of controls) {
        (document.activeElement as HTMLElement | null)?.blur();
        window.scrollTo(0, 300);
        await frames();
        // The brand steps aside where the title takes its place.
        if (el.closest("[inert]")) continue;
        const from = window.scrollY;
        el.focus();
        await frames();
        if (document.activeElement !== el)
          moved.push(`no focus: ${el.outerHTML}`);
        count += 1;
        if (Math.abs(window.scrollY - from) > 0.5)
          moved.push(
            `${el.getAttribute("aria-label") ?? el.textContent!.trim()}: ${window.scrollY - from}`,
          );
      }
      return { count, moved, room: from() };
      function from() {
        return document.documentElement.scrollHeight - window.innerHeight;
      }
    });
    expect(seen.room).toBeGreaterThan(300);
    expect(seen.count).toBeGreaterThan(3);
    expect(seen.moved).toEqual([]);
  });

test("what a link of the frame jumps to is clear of the top bar, and so is the next field of the page", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(storyUrl("components-page-frames-appshell--scope"), {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const at = await page.evaluate(async () => {
    const bar = document.querySelector('[data-slot="app-shell-topbar"]')!;
    const link = document.querySelector<HTMLElement>(
      '[data-slot="app-shell-nav-panel"] nav a[href]',
    )!;
    document.querySelector<HTMLElement>("main")!.style.minHeight = "3000px";
    const target = document.querySelector<HTMLElement>("main h1")!;
    target.tabIndex = -1;
    const below = () =>
      target.getBoundingClientRect().top - bar.getBoundingClientRect().bottom;
    const away = () => window.scrollTo(0, 400);
    const jump = () => target.scrollIntoView();
    link.addEventListener("click", (e) => (e.preventDefault(), jump()));
    away();
    link.focus();
    link.click();
    const atOnce = below();
    away();
    jump();
    const again = below();
    away();
    link.blur();
    link.focus();
    target.focus();
    return { atOnce, again, field: below() };
  });
  expect(at.atOnce).toBeGreaterThanOrEqual(0);
  expect(at.again).toBeGreaterThanOrEqual(0);
  expect(at.field).toBeGreaterThanOrEqual(0);
});

/** A long page with a heading to jump to; the stories' own handlers let links work. */
async function longPage(page: Page, story: string, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await page.evaluate(() => {
    MouseEvent.prototype.preventDefault = () => {};
    const main = document.querySelector<HTMLElement>("main")!;
    main.style.minHeight = "3000px";
    const target = document.createElement("h2");
    target.id = "far-below";
    target.textContent = "Far below";
    target.style.cssText = "position:absolute;top:1500px";
    document.body.append(target);
    window.scrollTo(0, 300);
  });
}
/** How far below the top bar the heading stands, once the page has jumped. */
const belowBar = async (page: Page) => {
  await expect
    .poll(() => page.evaluate(() => location.hash))
    .toBe("#far-below");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  return page.evaluate(
    () =>
      document.getElementById("far-below")!.getBoundingClientRect().top -
      document
        .querySelector('[data-slot="app-shell-topbar"]')!
        .getBoundingClientRect().bottom,
  );
};
const toHash = (el: Element) => el.setAttribute("href", "#far-below");

for (const [width, drawer] of [
  [390, true],
  [1440, false],
] as const)
  test(`a pressed link of the ${drawer ? "drawer" : "sidebar"} that jumps down the page lands clear of the top bar`, async ({
    page,
  }) => {
    await longPage(page, "components-page-frames-appshell--scope", width);
    if (drawer)
      await page
        .locator(
          'button[data-slot="bottom-nav-cell"], [data-slot="app-shell-menu-button"]',
        )
        .filter({ visible: true })
        .first()
        .click();
    const link = slot(page, "app-shell-nav-panel")
      .locator("nav a[href]")
      .first();
    await expect(link).toBeVisible();
    await link.evaluate(toHash);
    await link.click();
    expect(await belowBar(page)).toBeGreaterThanOrEqual(0);
  });

test("Enter on a search hit that jumps down the page lands clear of the top bar", async ({
  page,
}) => {
  await longPage(page, "components-page-frames-globalsearch--hits", 1440);
  await page.locator('[data-slot="global-search-input"]').focus();
  const hits = page.locator('[data-slot="global-search-hit"]');
  await expect(hits.first()).toBeVisible();
  for (const hit of await hits.all()) await hit.evaluate(toHash);
  await page.keyboard.press("Enter");
  expect(await belowBar(page)).toBeGreaterThanOrEqual(0);
});

test("a control of the frame that keeps the focus does not keep the page's room", async ({
  page,
}) => {
  await longPage(page, "components-page-frames-appshell--scope", 1440);
  await slot(page, "app-shell-nav-panel")
    .locator("nav a[href]")
    .first()
    .focus();
  await expect(shell(page)).toHaveAttribute("data-focus-rests", "");
  await page.evaluate(() => (location.hash = "far-below"));
  expect(await belowBar(page)).toBeGreaterThanOrEqual(0);
});

// ── What the pages are about (scope) ──
const SCOPE = "components-page-frames-appshell--scope";

/** Where the words of the bar's start stand, and the bar's other controls. */
const barStart = (page: Page) =>
  page.evaluate(() => {
    const words = (el: Element | null) => {
      if (!el) return null;
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    };
    const at = (name: string) =>
      document.querySelector(`[data-slot="app-shell-${name}"]`);
    const scope = words(at("scope")?.querySelector("button") ?? null);
    const title = at("title")!;
    return {
      heading: words(at("main")!.querySelector("h1"))!.left,
      scope: scope && {
        left: scope.left,
        middle: (scope.top + scope.bottom) / 2,
      },
      title: title.hasAttribute("data-shown")
        ? title.getBoundingClientRect().toJSON()
        : null,
      // The bar's own link: the closed panel holds another one.
      home: at("topbar")!
        .querySelector('[data-slot="app-shell-home"]')!
        .getBoundingClientRect().width,
      command: at("command")!.getBoundingClientRect().left,
      account: at("account")!.getBoundingClientRect().right,
      wide: document.documentElement.scrollWidth - innerWidth,
    };
  });

for (const width of [1440, 3440])
  test(`at ${width} px the scope stands on the page's edge, and right after the title once the bar shows it`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(SCOPE), { waitUntil: "load" });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    const rest = await barStart(page);
    expect(rest.title).toBeNull();
    expect(Math.abs(rest.scope!.left - rest.heading)).toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(slot(page, "app-shell-title")).toHaveAttribute(
      "data-shown",
      "",
    );
    const gone = await barStart(page);
    expect(Math.abs(gone.title!.left - rest.heading)).toBeLessThanOrEqual(1);
    // The word itself has its room, not only its place.
    expect(gone.title!.width).toBeGreaterThan(30);
    // Title and scope read as one phrase: 8 px to the control.
    const control = await slot(page, "app-shell-scope")
      .locator("button")
      .boundingBox();
    expect(Math.abs(control!.x - gone.title!.right - 8)).toBeLessThanOrEqual(1);
    // Nothing at the bar's end moves, here or on a page without a scope.
    expect(gone.command).toBeCloseTo(rest.command, 0);
    await page.goto(`${storyUrl(SCOPE)}&args=page:settings`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    await expect(slot(page, "app-shell-scope")).toBeHidden();
    const without = await barStart(page);
    expect(without.command).toBeCloseTo(rest.command, 0);
    expect(without.account).toBeCloseTo(rest.account, 0);
  });

for (const width of [320, 390])
  test(`at ${width} px titleInBar="phone" shows title and scope at rest, in one row`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${storyUrl(SCOPE)}&args=titleInBar:phone`, {
      waitUntil: "load",
    });
    await expect(slot(page, "app-shell-title")).toHaveAttribute(
      "data-shown",
      "",
    );
    const at = await barStart(page);
    expect(at.wide).toBeLessThanOrEqual(0);
    expect(at.home).toBeLessThanOrEqual(1);
    expect(at.title!.left).toBeCloseTo(16, 0);
    expect(at.title!.width).toBeGreaterThan(30);
    expect(at.scope!.left).toBeGreaterThan(at.title!.right);
    expect(
      Math.abs(at.scope!.middle - (at.title!.top + at.title!.bottom) / 2),
    ).toBeLessThanOrEqual(1);
    expect(
      (await slot(page, "app-shell-topbar-row").boundingBox())!.height,
    ).toBeCloseTo(56, 0);
    // Without the title it stands right after the brand, whose mark is on the page's edge.
    await page.goto(storyUrl(SCOPE), {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    const plain = await barStart(page);
    const brand = (await slot(page, "app-shell-topbar")
      .locator('[data-slot="app-shell-home"]')
      .boundingBox())!;
    const control = (await slot(page, "app-shell-scope")
      .locator("button")
      .boundingBox())!;
    expect(brand.x).toBeCloseTo(16, 0);
    expect(brand.width).toBeGreaterThanOrEqual(20);
    expect(brand.width).toBeLessThanOrEqual(48);
    expect(control.x - brand.x - brand.width).toBeCloseTo(8, 0);
    expect(plain.wide).toBeLessThanOrEqual(0);
  });

for (const width of [320, 390])
  test(`at ${width} px titleInBar="never" keeps the scope right after the mark, in one row, also scrolled`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${storyUrl(SCOPE)}&args=titleInBar:never`, {
      waitUntil: "load",
    });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    const read = () =>
      slot(page, "app-shell-topbar-row").evaluate((row) => {
        const box = (sel: string) =>
          row.querySelector(sel)!.getBoundingClientRect();
        return {
          height: Math.round(row.getBoundingClientRect().height),
          gap:
            box('[data-slot="app-shell-scope"] button').left -
            box('[data-slot="app-shell-home"]').right,
          mark: box('[data-slot="app-shell-home"]').width,
        };
      });
    const rest = await read();
    expect(rest.height).toBe(56);
    expect(rest.gap).toBeCloseTo(8, 0);
    expect(rest.mark).toBeLessThanOrEqual(48);
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(slot(page, "app-shell-topbar")).toHaveAttribute(
      "data-scrolled",
      "",
    );
    expect(await read()).toEqual(rest);
  });

test('at 1440 px titleInBar="never" keeps the scope on the page\'s edge while it scrolls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(`${storyUrl(SCOPE)}&args=titleInBar:never`, {
    waitUntil: "load",
  });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  const off = () =>
    shell(page).evaluate((el) => {
      const words = (node: Element) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect().left;
      };
      return (
        words(el.querySelector('[data-slot="app-shell-scope"] button')!) -
        words(el.querySelector("h1")!)
      );
    });
  expect(Math.abs(await off())).toBeLessThanOrEqual(1);
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(slot(page, "app-shell-topbar")).toHaveAttribute(
    "data-scrolled",
    "",
  );
  expect(Math.abs(await off())).toBeLessThanOrEqual(1);
});

/** The bar's parts: none over another, all inside the window, and the brand whole or not there. */
const barParts = (page: Page) =>
  slot(page, "app-shell-topbar-row").evaluate((row) => {
    const width = (el: Element) => el.getBoundingClientRect().width;
    const parts = [
      '[data-slot="app-shell-menu-button"]',
      '[data-slot="app-shell-home"] svg, [data-slot="app-shell-home"] img',
      '[data-slot="app-shell-title"][data-shown]',
      '[data-slot="app-shell-scope"] button',
      '[data-slot="app-shell-command"]',
      '[data-slot="app-shell-actions"]',
      '[data-slot="app-shell-account"]',
    ].flatMap((sel) => {
      const el = [...row.querySelectorAll(sel)].find(
        (node) =>
          width(node) > 0 &&
          width(node.closest('[data-slot="app-shell-home"]') ?? node) > 0,
      );
      return el ? [el.getBoundingClientRect()] : [];
    });
    let overlap = 0;
    parts.forEach((a, i) => {
      for (const b of parts.slice(i + 1))
        overlap = Math.max(
          overlap,
          Math.min(
            Math.min(a.right, b.right) - Math.max(a.left, b.left),
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
          ),
        );
    });
    const button = row.querySelector('[data-slot="app-shell-scope"] button')!;
    // Its word or the box that cuts it, and its icon.
    const inside = [...button.childNodes].flatMap((node) => {
      if (node instanceof Element) return [node.getBoundingClientRect()];
      if (!node.textContent?.trim()) return [];
      const range = document.createRange();
      range.selectNodeContents(node);
      return [range.getBoundingClientRect()];
    });
    const frame = button.getBoundingClientRect();
    const home = row.querySelector('[data-slot="app-shell-home"]');
    return {
      count: parts.length,
      // How far the lowest part stands under the highest: nothing in one row.
      drop:
        Math.max(...parts.map((r) => r.top + r.bottom)) / 2 -
        Math.min(...parts.map((r) => r.top + r.bottom)) / 2,
      height: Math.round(row.getBoundingClientRect().height),
      overlap,
      outside: Math.max(
        ...parts.flatMap((r) => [
          -r.left,
          r.right - document.documentElement.clientWidth,
        ]),
      ),
      cut: Math.max(
        ...inside.flatMap((r) => [frame.left - r.left, r.right - frame.right]),
      ),
      home: home ? Math.round(width(home)) : 0,
      wide: document.documentElement.scrollWidth - innerWidth,
    };
  });

const openScope = async (page: Page, args: string, width: number) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`${storyUrl(SCOPE)}&args=${args}`, { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
};

const expectBar = async (page: Page, height: number | null = 56) => {
  const at = await barParts(page);
  expect(at.count).toBeGreaterThanOrEqual(3);
  if (height !== null) expect(at.height).toBe(height);
  expect(at.overlap).toBeLessThanOrEqual(0.5);
  expect(at.outside).toBeLessThanOrEqual(0.5);
  expect(at.cut).toBeLessThanOrEqual(0.5);
  expect(at.home === 0 || at.home >= 28).toBe(true);
  expect(at.wide).toBeLessThanOrEqual(0);
};

const scrollBar = async (page: Page) => {
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(slot(page, "app-shell-topbar")).toHaveAttribute(
    "data-scrolled",
    "",
  );
};

for (const [args, dir] of [
  ["navigation:drawer;bottomBar:!false", "ltr"],
  ["navigation:drawer;bottomBar:!false", "rtl"],
  ["navigation:drawer;bottomBar:!false;about:client", "ltr"],
  ["navigation:auto;bottomBar:!false", "ltr"],
  ["navigation:sidebar;bottomBar:!false", "ltr"],
  ["navigation:sidebar;bottomBar:!false;about:client", "ltr"],
  ["navigation:top;bottomBar:!true", "ltr"],
] as const)
  for (const width of [320, 390])
    test(`at ${width} px beside a scope nothing in the bar covers another, at rest and scrolled: ${args}, ${dir}`, async ({
      page,
    }) => {
      await openScope(page, args, width);
      if (dir === "rtl")
        await page.evaluate(() => (document.documentElement.dir = "rtl"));
      await expectBar(page);
      await scrollBar(page);
      await expectBar(page);
    });

for (const navigation of ["drawer", "auto"])
  test(`at 390 px and 200 % text the bar beside a scope takes the rows it needs and stays in the window: ${navigation}`, async ({
    page,
  }) => {
    await openScope(page, `navigation:${navigation};bottomBar:!false`, 390);
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    await expect
      .poll(async () => (await barParts(page)).drop)
      .toBeGreaterThan(44);
    await expectBar(page, null);
  });

for (const size of [24, 36])
  test(`a brand of ${size} px of the app's own stands beside a scope wherever there is room`, async ({
    page,
  }) => {
    for (const width of [390, 600]) {
      await openScope(page, "navigation:drawer;bottomBar:!false", width);
      await ownBrand(page, "", size);
      expect((await barParts(page)).home).toBeGreaterThanOrEqual(size);
      await expectBar(page);
    }
  });

test("the brand that left a narrow bar comes back with its focus and covers nothing", async ({
  page,
}) => {
  await openScope(page, "navigation:drawer;bottomBar:!false;about:client", 320);
  expect((await barParts(page)).home).toBe(0);
  await slot(page, "app-shell-menu-button").focus();
  await page.keyboard.press("Tab");
  const home = slot(page, "app-shell-topbar-row").locator(
    '[data-slot="app-shell-home"]',
  );
  await expect(home).toBeFocused();
  expect((await home.boundingBox())!.width).toBeGreaterThanOrEqual(28);
  await expectBar(page);
});

test("before the shell has measured itself a phone draws the scope beside the brand, not over it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(storyUrl(SCOPE), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  // What the server sends: the desktop's form, not measured yet.
  const gap = await shell(page).evaluate((el) => {
    el.removeAttribute("data-measured");
    el.setAttribute("data-navigation", "sidebar");
    const row = el.querySelector('[data-slot="app-shell-topbar-row"]')!;
    const home = row
      .querySelector('[data-slot="app-shell-home"]')!
      .getBoundingClientRect();
    return {
      mark: home.width,
      gap:
        row
          .querySelector('[data-slot="app-shell-scope"] button')!
          .getBoundingClientRect().left - home.right,
    };
  });
  expect(gap.mark).toBeGreaterThan(20);
  expect(gap.gap).toBeCloseTo(8, 0);
});

test("the scope keeps one edge between a list and a narrow form", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  const left = async (args: string) => {
    await page.goto(`${storyUrl(SCOPE)}${args}`, { waitUntil: "load" });
    await expect(shell(page)).toHaveAttribute("data-measured", "");
    return (await barStart(page)).scope!.left;
  };
  expect(
    Math.abs((await left("")) - (await left("&args=page:form"))),
  ).toBeLessThanOrEqual(1);
});

test("at 320 px a long title is cut, its scope is whole and the bar one row", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${storyUrl(SCOPE)}&args=page:long;titleInBar:phone`, {
    waitUntil: "load",
  });
  await expect(slot(page, "app-shell-title")).toHaveAttribute("data-shown", "");
  const button = slot(page, "app-shell-scope").locator("button");
  expect(
    await button.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
  const at = await barStart(page);
  expect(at.wide).toBeLessThanOrEqual(0);
  expect(at.scope!.left).toBeGreaterThan(at.title!.right);
  const box = (await button.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(at.command + 0.5);
  expect(
    (await slot(page, "app-shell-topbar-row").boundingBox())!.height,
  ).toBeCloseTo(56, 0);
});

test("Tab reaches the scope before the search", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyUrl(SCOPE), { waitUntil: "load" });
  await expect(shell(page)).toHaveAttribute("data-measured", "");
  await slot(page, "app-shell-scope").locator("button").focus();
  await page.keyboard.press("Tab");
  await expect(slot(page, "app-shell-command").locator(":focus")).toHaveCount(
    1,
  );
});

test.describe("samePage: a form with an address of its own over its list", () => {
  /** The first card in view, and where it stands. */
  const first = (page: Page) =>
    page.evaluate(() => {
      const main = document.querySelector<HTMLElement>(
        '[data-slot="app-shell-main"]',
      )!;
      const edge = main.getBoundingClientRect().top;
      const card = [...main.querySelectorAll<HTMLElement>(".grid > *")].find(
        (el) => el.getBoundingClientRect().bottom > edge,
      )!;
      return `${card.querySelector("p")!.textContent} ${Math.round(card.getBoundingClientRect().top - edge)}`;
    });
  const scrolled = (page: Page) =>
    page.locator('[data-slot="app-shell-main"]').evaluate((main) => {
      main.scrollTop = 700;
      return new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    });

  for (const width of [390, 1440])
    test(`the list is drawn anew and stands where it stood, before, during and after (${width})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(storyUrl(SAME_PAGE, "Light"));
      await expect(shell(page)).toBeVisible();
      await scrolled(page);
      const before = await first(page);
      expect(before).not.toMatch(/^Job 1041 /);
      for (const close of ["Cancel", "Save job"]) {
        await page.getByRole("link", { name: "New job" }).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        expect(await first(page)).toBe(before);
        await page.getByRole("button", { name: close }).click();
        await expect(page.getByRole("dialog")).toBeHidden();
        expect(await first(page)).toBe(before);
      }
    });

  test("without it another path starts at its top", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto(`${storyUrl(SAME_PAGE, "Light")}&args=joined:!false`);
    await expect(shell(page)).toBeVisible();
    await scrolled(page);
    await page.getByRole("link", { name: "New job" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await first(page)).toMatch(/^Job 1041 /);
  });
});
