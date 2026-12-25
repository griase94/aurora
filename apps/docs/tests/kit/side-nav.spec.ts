/**
 * SideNav keyboard and structure: disclosure navigation (Tab through links
 * and toggles, Enter and Space flip a group), the rail's non-portalled
 * flyout (focus in, Tab from the trigger, Escape back, the opposite arrow
 * under dir=rtl), one `aria-current`, and a SideNav without `layout` that
 * stays expanded beside a rail.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const RAIL_STORY = "components-page-frames-sidenav--rail";
const PLAYGROUND = "components-page-frames-sidenav--playground";
const RAIL_NESTED = "components-page-frames-sidenav--rail-nested";
const RTL = "components-page-frames-sidenav--rtl";
const LOCAL_NAV = "components-page-frames-sidenav--local-nav";
const MARKS = "components-page-frames-sidenav--nav-marks";

const EXPANDED = '[data-slot="side-nav"][data-layout="expanded"]';
const RAIL = '[data-slot="side-nav"][data-layout="rail"]';
const TOGGLE = '[data-slot="side-nav-toggle"]';
const CHILD = '[data-slot="side-nav-children"] [data-slot="side-nav-link"]';

/** The first rail trigger and the flyout it controls. */
async function railTrigger(page: Page, scope = RAIL) {
  const trigger = page.locator(`${scope} ${TOGGLE}`).first();
  await expect(trigger).toBeVisible();
  const flyout = page.locator(
    `[id="${await trigger.getAttribute("aria-controls")}"]`,
  );
  return { trigger, flyout };
}

test("the count on the current row stands off the row's fill", async ({
  page,
}) => {
  await page.goto(storyUrl(MARKS), { waitUntil: "load" });
  const fills = (mark: string) =>
    page
      .locator(
        `[data-nav-mark="${mark}"][data-layout="expanded"] [data-current]:has(> [data-variant="count"])`,
      )
      .first()
      .evaluate((row) => {
        const count = row.querySelector('[data-variant="count"]')!;
        const raised = document.createElement("i");
        raised.style.background = "var(--au-surface-raised)";
        row.append(raised);
        const of = (el: Element) => getComputedStyle(el).backgroundColor;
        const seen = { count: of(count), row: of(row), raised: of(raised) };
        raised.remove();
        return seen;
      });
  for (const mark of ["tint", "ink"]) {
    const { count, row, raised } = await fills(mark);
    expect(count, mark).toBe(raised);
    expect(count, mark).not.toBe(row);
  }
  // `bar` has no fill to melt into: the count keeps its tint.
  const { count, raised } = await fills("bar");
  expect(count).not.toBe(raised);
});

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

test("under dir=rtl the open flyout's chevron is mirrored", async ({
  page,
}) => {
  await page.goto(storyUrl(RTL), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(flyout).toBeVisible();
  const chevron = flyout.locator('[data-slot="side-nav-flyout-chevron"]');
  const transform = await chevron.evaluate(
    (el) => getComputedStyle(el).transform,
  );
  // matrix(a, ...) with a negative x scale.
  expect(Number(transform.match(/matrix\(([-\d.]+)/)?.[1])).toBeLessThan(0);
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

const focusedText = (page: Page) =>
  page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");

test("Up, Down, Home and End move between the links of an open flyout", async ({
  page,
}) => {
  await page.goto(storyUrl(RAIL_STORY), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.focus();
  await page.keyboard.press("ArrowRight");
  await expect(flyout).toBeVisible();
  // The title link is first, then the children.
  const links = flyout.locator("a[href]");
  const count = await links.count();
  expect(count).toBeGreaterThan(2);
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press("End");
  await expect(links.nth(count - 1)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(links.nth(count - 1)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(links.first()).toBeFocused();
});

test("arrow keys in a flyout skip the links of a closed nested group", async ({
  page,
}) => {
  await page.goto(storyUrl(RAIL_NESTED), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.focus();
  await page.keyboard.press("ArrowRight");
  await expect(flyout).toBeVisible();
  expect(await focusedText(page)).toBe("Open");
  await page.keyboard.press("ArrowDown");
  expect(await focusedText(page)).toBe("Archive");
  // The group is closed: its links are inert, so the next stop is the link after it.
  await page.keyboard.press("ArrowDown");
  expect(await focusedText(page)).toBe("Done");
  await page.keyboard.press("Home");
  await page.keyboard.press("End");
  expect(await focusedText(page)).toBe("Done");
  await page.keyboard.press("ArrowUp");
  expect(await focusedText(page)).toBe("Archive");
});

test("a pointer click opens the flyout and leaves focus on the trigger", async ({
  page,
}) => {
  await page.goto(storyUrl(RAIL_STORY), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.click();
  await expect(flyout).toBeVisible();
  await expect(trigger).toBeFocused();
});

test("opening a second flyout closes the first", async ({ page }) => {
  await page.goto(storyUrl(RAIL_NESTED), { waitUntil: "load" });
  const triggers = page.locator(`${RAIL} ${TOGGLE}[id*="-trigger-"]`);
  await expect(triggers).toHaveCount(2);
  const flyoutOf = async (i: number) =>
    page.locator(
      `[id="${await triggers.nth(i).getAttribute("aria-controls")}"]`,
    );
  const first = await flyoutOf(0);
  const second = await flyoutOf(1);
  await triggers.nth(0).click();
  await expect(first).toBeVisible();
  await triggers.nth(1).click();
  await expect(second).toBeVisible();
  await expect(first).toBeHidden();
  await expect(triggers.nth(0)).toHaveAttribute("aria-expanded", "false");
});

test("a rail without labels names a link in a tooltip on hover, an item with a flyout does not", async ({
  page,
}) => {
  await page.goto(storyUrl(RAIL_STORY), { waitUntil: "load" });
  const rail = page.locator(`${RAIL}[data-rail-labels="never"]`);
  const link = rail.locator('a[href="/invoices"]');
  await link.hover();
  const bubble = page.locator('[data-slot="tooltip-content"]');
  await expect(bubble).toHaveText("Invoices");
  // The link keeps its own name: label, badge and all.
  await expect(link).not.toHaveAttribute("aria-labelledby");
  await rail.locator(TOGGLE).first().hover();
  await expect(
    rail.locator('[data-slot="side-nav-flyout"]').first(),
  ).toBeVisible();
  await expect(bubble).toHaveCount(0);
});

test("pressing the current row draws the press over its fill", async ({
  page,
}) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const current = page.locator(`${EXPANDED} [data-current]`).first();
  await expect(current).toHaveCSS("background-image", "none");
  await current.hover();
  await page.mouse.down();
  await expect(current).toHaveCSS("background-image", /linear-gradient/);
  await page.mouse.up();
});

for (const [value, px] of [
  ["compact", 32],
  ["regular", 36],
  ["row", 40],
  ["28px", 28],
] as const)
  test(`subitemHeight=${value}: ${px} px with a mouse, 44 under a finger`, async ({
    page,
    browser,
  }) => {
    const url = `${storyUrl(PLAYGROUND)}&args=subitemHeight:${value}`;
    const child = `${EXPANDED} ${CHILD}`;
    await page.goto(url, { waitUntil: "load" });
    await expect
      .poll(
        async () => (await page.locator(child).first().boundingBox())?.height,
      )
      .toBe(px);
    const phone = await browser.newContext({ hasTouch: true, isMobile: true });
    const touch = await phone.newPage();
    await touch.goto(url, { waitUntil: "load" });
    await expect
      .poll(
        async () => (await touch.locator(child).first().boundingBox())?.height,
      )
      .toBe(44);
    await phone.close();
  });

test("the stylesheet's height of a sub-item wins over the prop", async ({
  page,
}) => {
  await page.goto(storyUrl(PLAYGROUND), { waitUntil: "load" });
  const nav = page.locator(EXPANDED).first();
  const child = nav.locator(CHILD).first();
  await expect(child).toHaveCSS("min-height", "32px");
  await expect(child).toHaveCSS("padding-top", "6px");
  await nav.evaluate((el) =>
    el.style.setProperty("--au-app-shell-nav-subitem-height", "1.75rem"),
  );
  await expect.poll(async () => (await child.boundingBox())!.height).toBe(28);
});

test("a rail's flyout draws its rows as the full list does", async ({
  page,
}) => {
  await page.goto(storyUrl(RAIL_STORY), { waitUntil: "load" });
  const { trigger, flyout } = await railTrigger(page);
  await trigger.click();
  const row = flyout
    .locator('[data-slot="side-nav-children"] [data-slot="side-nav-link"]')
    .first();
  const label = row.locator('[data-slot="side-nav-label"]');
  await expect(label).toHaveCSS("font-size", "14px");
  await expect(label).toHaveCSS("text-align", "start");
  await row.evaluate((el) => el.setAttribute("data-current", ""));
  await expect(row).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

// The app frame's story keeps its own page: a link moves the current item in place.
for (const mark of ["tint", "ink", "bar"]) {
  test(`navMark=${mark}: a new current item moves no row`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(
      `${storyUrl("components-page-frames-appshell--nav-mark")}&args=navMark:${mark}`,
      { waitUntil: "load" },
    );
    const nav = page.locator(EXPANDED);
    const link = (href: string) => nav.locator(`a[href="${href}"]`);
    await expect(link("/jobs/open")).toHaveAttribute("aria-current", "page");
    const boxes = () =>
      nav
        .locator('[data-slot="side-nav-link"], [data-slot="side-nav-toggle"]')
        .evaluateAll((rows) =>
          rows.map((row) => {
            const r = row.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height];
          }),
        );
    const before = await boxes();
    await link("/jobs/scheduled").click();
    await expect(link("/jobs/scheduled")).toHaveAttribute(
      "aria-current",
      "page",
    );
    // A pressed row sinks by a pixel and comes back.
    await expect.poll(boxes).toEqual(before);
  });
}

const LONG = "components-page-frames-sidenav--long-labels";

test("a label that fits its row stands on one line, current or not", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(storyUrl(LONG), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  for (const start of ["/subscriptions/rates", "/subscriptions/contracts"]) {
    const row = page
      .locator(`[data-panel="${start}"]`)
      .locator('[href="/subscriptions/contracts"]');
    const lines = await row
      .locator('[data-slot="side-nav-label"]')
      .evaluate(
        (el) =>
          el.getBoundingClientRect().height /
          parseFloat(getComputedStyle(el).lineHeight),
      );
    expect(lines, start).toBeCloseTo(1, 1);
    // The word does not run out of its row either.
    const inside = await row.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(
        el.querySelector('[data-slot="side-nav-label"] > span')!,
      );
      return (
        el.getBoundingClientRect().right - range.getBoundingClientRect().right
      );
    });
    expect(inside, start).toBeGreaterThanOrEqual(7);
  }
});

/** Makes a panel so narrow that its long row has room between the two widths of its word, medium and bold. */
const narrowBetween = (panel: Locator) =>
  panel.evaluate((el) => {
    const label = el.querySelector<HTMLElement>(
      '[href="/subscriptions/contracts"] [data-slot="side-nav-label"]',
    )!;
    const need = (weight: number) => {
      const probe = document.createElement("span");
      probe.textContent = label.textContent;
      probe.style.cssText = `position:absolute;white-space:nowrap;font-weight:${weight}`;
      label.append(probe);
      const width = probe.getBoundingClientRect().width;
      probe.remove();
      return width;
    };
    const room = (need(500) + need(600)) / 2;
    const now = label.getBoundingClientRect().width;
    (el as HTMLElement).style.inlineSize =
      `${el.getBoundingClientRect().width + room - now}px`;
  });

test("a word that fits at rest and not in its bolder form is one line tall, and whole as the current page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(storyUrl(LONG), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const panel = page.locator('[data-panel="/subscriptions/rates"]');
  const row = panel.locator('[href="/subscriptions/contracts"]');
  const label = row.locator('[data-slot="side-nav-label"]');
  await narrowBetween(panel);
  const lines = () =>
    label.evaluate(
      (el) =>
        el.getBoundingClientRect().height /
        parseFloat(getComputedStyle(el).lineHeight),
    );
  expect(await lines()).toBeCloseTo(1, 1);
  const neighbour = panel.locator('[href="/subscriptions/rates"]');
  expect((await row.boundingBox())!.height).toBeCloseTo(
    (await neighbour.boundingBox())!.height,
    0,
  );
  await row.click();
  await expect(row).toHaveAttribute("aria-current", "page");
  // Bolder now, it may take its second line; no letter is cut.
  const over = await label.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector("span")!);
    const words = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return Math.max(words.right - box.right, words.bottom - box.bottom);
  });
  expect(over).toBeLessThanOrEqual(1);
});

test("labelRoom steady, the default: no row moves as a long label becomes the current page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(storyUrl(LONG), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const panel = page.locator('[data-panel="steady"]');
  await narrowBetween(panel);
  const tops = () =>
    panel
      .locator('[data-slot="side-nav-link"]')
      .evaluateAll((rows) =>
        rows.map((el) => Math.round(el.getBoundingClientRect().top)),
      );
  const before = await tops();
  const long = panel.locator('[href="/subscriptions/contracts"]');
  await long.click();
  await expect(long).toHaveAttribute("aria-current", "page");
  await expect.poll(tops).toEqual(before);
});

test("the rail writes the count on the icon's corner, whole and inside the rail, or a dot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(storyUrl(LONG), { waitUntil: "load" });
  const rail = page.locator('[data-rail-badge="count"]');
  const count = rail.locator(
    '[href="/checks"] [data-slot="side-nav-badge"][data-variant="count"]',
  );
  await expect(count).toHaveText("3");
  const at = await count.evaluate((el) => {
    const icon = el
      .closest('[data-slot="side-nav-icon"]')!
      .querySelector("svg")!
      .getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const panel = el.closest("nav")!.getBoundingClientRect();
    return {
      over: icon.right - box.left,
      above: box.top - icon.top,
      height: box.height,
      room: panel.right - box.right,
    };
  });
  expect(at.height).toBeCloseTo(16, 0);
  expect(at.over).toBeGreaterThan(1);
  expect(at.over).toBeLessThan(10);
  expect(at.above).toBeLessThan(0);
  expect(at.room).toBeGreaterThan(0);
  await expect(
    page.locator(
      '[data-rail-badge="dot"] [href="/checks"] [data-variant="dot"]',
    ),
  ).toBeVisible();
});

test("a rail label shows every line it needs, and the next item starts below it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(storyUrl(LONG), { waitUntil: "load" });
  const rail = page.locator('[data-rail-badge="count"]');
  const label = rail.locator('[href="/checks"] [data-slot="side-nav-label"]');
  const at = await label.evaluate((el) => ({
    lines:
      el.getBoundingClientRect().height /
      parseFloat(getComputedStyle(el).lineHeight),
    hidden: el.scrollHeight - el.clientHeight,
    bottom: el.getBoundingClientRect().bottom,
  }));
  expect(at.lines).toBeGreaterThan(2.5);
  expect(at.hidden).toBeLessThanOrEqual(1);
  const next = await rail.locator('[href="/communications"]').boundingBox();
  expect(next!.y).toBeGreaterThanOrEqual(at.bottom);
  // The taller item keeps the list's gap on both sides.
  const gaps = await rail
    .locator('[data-rail]:has(> [href="/checks"])')
    .evaluate((el) => {
      const own = el.getBoundingClientRect();
      return {
        above:
          own.top - el.previousElementSibling!.getBoundingClientRect().bottom,
        below: el.nextElementSibling!.getBoundingClientRect().top - own.bottom,
      };
    });
  expect(gaps.below).toBeCloseTo(gaps.above, 0);
});

test("a soft hyphen is where a rail label breaks, and the link is named without it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(storyUrl(LONG), { waitUntil: "load" });
  const link = page.locator(
    '[data-rail-badge="count"] [href="/communications"]',
  );
  await expect(link).toHaveAccessibleName("Communications");
  expect(
    await link
      .locator('[data-slot="side-nav-label"]')
      .evaluate((el) => getComputedStyle(el).hyphens),
  ).toBe("manual");
});
