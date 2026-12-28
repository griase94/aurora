/**
 * A scrolled list and what is pinned over it. Nothing readable stands behind
 * pinned chrome: on a phone the list's head rests right under the shell's bar
 * with its title in sight, and no text of the list is painted in either. In a
 * box that scrolls by itself, and without a shell, the head rests at the top.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const IN_SHELL = "components-data-display-listhead--in-shell";
const IN_BOX = "components-data-display-listhead--in-scrolling-box";
const NO_SHELL = "patterns-list-page--compose";

async function open(page: Page, id: string, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 844 });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  await page.locator('[data-slot="list-head-bar"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Lines of the list's rows that show through in a strip of the window. */
function rowTextIn(page: Page, top: number, bottom: number) {
  return page.evaluate(
    ([from, to]) => {
      const seen: string[] = [];
      for (const row of document.querySelectorAll(
        '[data-slot="entity-list"] [data-slot="entity-row"]',
      )) {
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent!.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of range.getClientRects()) {
            const y = r.top + r.height / 2;
            if (y <= from! || y >= to!) continue;
            const hit = document.elementFromPoint(r.left + r.width / 2, y);
            if (hit && row.contains(hit)) seen.push(n.textContent!.trim());
          }
        }
      }
      return seen;
    },
    [top, bottom],
  );
}

const box = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    });

// At 700 the page is a sheet under a higher bar, and the head still pins.
for (const width of [320, 390, 700, 744]) {
  test(`${IN_SHELL}: the head rests under the shell's bar at ${width}`, async ({
    page,
  }) => {
    await open(page, IN_SHELL, width);
    // Several places, so a row's gap is not what makes it pass.
    for (const y of [420, 647, 903]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await expect(
        page.locator('[data-slot="list-head-bar"][data-stuck]'),
      ).toHaveCount(1);
      const shell = await box(page, '[data-slot="app-shell-topbar"]');
      const head = await box(page, '[data-slot="list-head-bar"]');
      const title = await box(page, '[data-slot="list-head-bar"] h1');
      expect(Math.abs(head.top - shell.bottom)).toBeLessThanOrEqual(1);
      expect(title.top).toBeGreaterThanOrEqual(shell.bottom - 0.5);
      expect(await rowTextIn(page, 0, head.bottom)).toEqual([]);
      // Its ground reaches both edges of the page's box, whatever the gutter.
      const column = await page
        .locator('[data-slot="list-head-bar"]')
        .evaluate((el) => {
          const r = el.closest(".px-4")!.getBoundingClientRect();
          return { left: r.left, right: r.right };
        });
      expect(Math.abs(head.left - column.left)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(head.right - column.right)).toBeLessThanOrEqual(0.5);
      const fill = await page
        .locator('[data-slot="list-head-bar"]')
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(fill).not.toMatch(/, 0\)$|\/ 0\)$|^transparent$/);
    }
  });
}

test(`${IN_SHELL}: a row focused backwards is not behind the head at 390`, async ({
  page,
}) => {
  await open(page, IN_SHELL, 390);
  await page.evaluate(() => window.scrollTo(0, 1200));
  const link = page.locator('[data-slot="entity-row-link"]').nth(4);
  await link.focus();
  const head = await box(page, '[data-slot="list-head-bar"]');
  const row = await page
    .locator('[data-slot="entity-row"]')
    .nth(4)
    .evaluate((el) => el.getBoundingClientRect().top);
  expect(row).toBeGreaterThanOrEqual(head.bottom - 1);
  // The page itself keeps the room, for what is no row (a button, a field).
  const kept = await page.evaluate(() =>
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
  );
  expect(kept).toBeGreaterThanOrEqual(head.bottom);
});

for (const width of [768, 1440, 3440]) {
  test(`${IN_SHELL}: the head scrolls away and no row stands behind the bar at ${width}`, async ({
    page,
  }) => {
    await open(page, IN_SHELL, width);
    await page.evaluate(() => window.scrollTo(0, 640));
    const shell = await box(page, '[data-slot="app-shell-topbar"]');
    const head = await box(page, '[data-slot="list-head-bar"]');
    expect(head.bottom).toBeLessThan(shell.bottom);
    expect(await rowTextIn(page, 0, shell.bottom)).toEqual([]);
  });
}

test(`${IN_BOX}: the head rests at the top of its own box at 390`, async ({
  page,
}) => {
  await open(page, IN_BOX, 390);
  await page.getByTestId("scrolling-box").evaluate((el) => el.scrollTo(0, 500));
  await expect(
    page.locator('[data-slot="list-head-bar"][data-stuck]'),
  ).toHaveCount(1);
  const frame = await box(page, '[data-testid="scrolling-box"]');
  const head = await box(page, '[data-slot="list-head-bar"]');
  expect(Math.abs(head.top - frame.top)).toBeLessThanOrEqual(1);
  expect(await rowTextIn(page, frame.top, head.bottom)).toEqual([]);
});

test(`${NO_SHELL}: without a shell the head rests at the window's top at 390`, async ({
  page,
}) => {
  await open(page, NO_SHELL, 390);
  await page
    .locator('[data-slot="list-body"]')
    .first()
    .evaluate((el) => (el.style.minHeight = "2000px"));
  await page.evaluate(() => window.scrollTo(0, 400));
  expect(await page.evaluate(() => window.scrollY)).toBe(400);
  const head = await box(page, '[data-slot="list-head-bar"]');
  expect(Math.abs(head.top)).toBeLessThanOrEqual(1);
});

test(`${IN_SHELL}: the head pins only while it takes at most 40 % of the room under the shell's bar`, async ({
  page,
}) => {
  await open(page, IN_SHELL, 390);
  const bar = page.locator('[data-slot="list-head-bar"]');
  const position = () => bar.evaluate((el) => getComputedStyle(el).position);
  const grow = (px: number) =>
    bar.evaluate((el, h) => (el.style.minHeight = `${h}px`), px);
  const shell = await box(page, '[data-slot="app-shell-topbar"]');
  const over = shell.bottom - shell.top;
  expect(over).toBeGreaterThan(0);
  await expect.poll(position).toBe("sticky");
  // Fits 40 % of the window, not 40 % of what the shell's bar leaves of it.
  await grow((844 - over / 2) * 0.4);
  await expect.poll(position).not.toBe("sticky");
  await grow((844 - over) * 0.4 - 10);
  await expect.poll(position).toBe("sticky");
});

test(`${IN_BOX}: a box that stops scrolling hands the room for focus to the page`, async ({
  page,
}) => {
  await open(page, IN_BOX, 390);
  const frame = page.getByTestId("scrolling-box");
  const kept = () =>
    page.evaluate(() => [
      document.documentElement.style.scrollPaddingTop !== "",
      document.querySelector<HTMLElement>('[data-testid="scrolling-box"]')!
        .style.scrollPaddingTop !== "",
    ]);
  await expect.poll(kept).toEqual([false, true]);
  await frame.evaluate((el) => (el.style.overflowY = "visible"));
  await page.setViewportSize({ width: 390, height: 860 });
  await expect.poll(kept).toEqual([true, false]);
});

test("a scrolling box that resets --list-head-h keeps a row's focus room at 390", async ({
  page,
}) => {
  await open(page, IN_SHELL, 390);
  const list = page.locator('[data-slot="entity-list"]').first();
  await list.evaluate((el) => el.style.setProperty("--list-head-h", "0px"));
  const margin = await list
    .locator('[data-slot="entity-row-link"]')
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).scrollMarginTop));
  expect(margin).toBeGreaterThanOrEqual(8);
});

// Only one of the two lines names a scrolled list: the head's own while it is
// pinned, else the shell's bar.
const barTitle = (page: Page) => page.locator('[data-slot="app-shell-title"]');

async function openArgs(page: Page, args: string, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${storyUrl(IN_SHELL)}&args=${args}`, { waitUntil: "load" });
  await page.locator('[data-slot="list-head-bar"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

const scrollPage = (page: Page, top: number) =>
  page.evaluate((y) => {
    const main = document.querySelector<HTMLElement>("main");
    if (main && main.scrollHeight > main.clientHeight + 1) main.scrollTop = y;
    window.scrollTo(0, y);
  }, top);

for (const scroll of ["document", "main"])
  test(`${IN_SHELL}: at 1440 the bar names a scrolled list, scroll=${scroll}`, async ({
    page,
  }) => {
    await openArgs(page, `scroll:${scroll}`, 1440);
    await expect(barTitle(page)).not.toHaveAttribute("data-shown");
    await scrollPage(page, 700);
    await expect(barTitle(page)).toHaveAttribute("data-shown", "");
    await expect(barTitle(page)).toHaveAttribute("data-title", "Mitglieder");
    // The page keeps one heading, and it is the list's.
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await scrollPage(page, 0);
    await expect(barTitle(page)).not.toHaveAttribute("data-shown");
  });

for (const titleInBar of ["scrolled", "always"])
  test(`${IN_SHELL}: at 390 the bar has no title beside the head's own line, titleInBar=${titleInBar}`, async ({
    page,
  }) => {
    await openArgs(page, `titleInBar:${titleInBar}`, 390);
    if (titleInBar === "always") {
      await expect(barTitle(page)).toHaveAttribute("data-shown", "");
      // At rest, nothing pinned: the search mode alone sends it away.
      await page.getByTestId("list-head-search").click();
      await expect(barTitle(page)).not.toHaveAttribute("data-shown");
      await page.keyboard.press("Escape");
      await expect(barTitle(page)).toHaveAttribute("data-shown", "");
    }
    await scrollPage(page, 700);
    await expect(
      page.locator('[data-slot="list-head-bar"][data-stuck]'),
    ).toHaveCount(1);
    await expect(barTitle(page)).not.toHaveAttribute("data-shown");
    // Search mode: the line holds the field, and the bar still says nothing.
    await page.getByTestId("list-head-search").click();
    await expect(barTitle(page)).not.toHaveAttribute("data-shown");
    await openArgs(page, `titleInBar:${titleInBar};selecting:!true`, 390);
    // The line is the selection's from the first moment.
    await expect(page.getByTestId("selection-exit")).toBeVisible();
    await expect(barTitle(page)).not.toHaveAttribute("data-shown");
    await scrollPage(page, 700);
    await expect(barTitle(page)).not.toHaveAttribute("data-shown");
  });

test(`${IN_SHELL}: at 390 a head that does not pin hands its title to the bar`, async ({
  page,
}) => {
  await openArgs(page, "sticky:!false", 390);
  await expect(barTitle(page)).not.toHaveAttribute("data-shown");
  await scrollPage(page, 700);
  await expect(barTitle(page)).toHaveAttribute("data-shown", "");
});

// A header with nothing but a way back above the list: the bar's arrow is the
// header's, its title the list's, and the pinned line that holds the title out
// of the bar leaves the arrow there.
for (const [width, titled] of [
  [390, false],
  [1440, true],
] as const)
  test(`${IN_SHELL}: at ${width} the way back above the list comes to the bar`, async ({
    page,
  }) => {
    const arrow = page.locator('[data-slot="app-shell-back"]');
    await openArgs(page, "way:!true", width);
    await expect(arrow).toHaveCount(0);
    await scrollPage(page, 700);
    await expect(arrow).toBeVisible();
    await expect(arrow).toHaveAttribute("href", "/");
    if (titled) await expect(barTitle(page)).toHaveAttribute("data-shown", "");
    else await expect(barTitle(page)).not.toHaveAttribute("data-shown");
    await scrollPage(page, 0);
    await expect(arrow).toHaveCount(0);
  });

// The pinned head reaches out by the page's own gutter. By more than that it
// made the page wider than a small tablet's window.
for (const story of ["playground", "compose", "states", "all-variants"]) {
  for (const width of [390, 744]) {
    test(`ListHead ${story}: the page is no wider than a window of ${width}`, async ({
      page,
    }) => {
      await open(page, `components-data-display-listhead--${story}`, width);
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(wide).toBeLessThanOrEqual(width);
    });
  }
}
