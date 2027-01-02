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

// From 544px of its own the head has its wide form, which does not pin (below).
for (const width of [320, 390, 560]) {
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

for (const width of [700, 744, 768, 1440, 3440]) {
  test(`${IN_SHELL}: the head scrolls away and no row stands behind the bar at ${width}`, async ({
    page,
  }) => {
    await open(page, IN_SHELL, width);
    await page.evaluate(() => window.scrollTo(0, 640));
    const shell = await box(page, '[data-slot="app-shell-topbar"]');
    const head = await box(page, '[data-slot="list-head-bar"]');
    expect(head.bottom).toBeLessThan(shell.bottom);
    // Not pinned, so it does not say "stuck": the bar above keeps its fade.
    await expect(
      page.locator('[data-slot="list-head-bar"][data-stuck]'),
    ).toHaveCount(0);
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

// ── pinAt="bar": on a phone the head's line takes the place of the shell's bar ──
const IN_BAR = "components-data-display-listhead--in-bar-place";
const LINE = '[data-slot="list-head-bar"]';
const BAR = '[data-slot="app-shell-topbar"]';

async function openBar(page: Page, args: string, width: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${storyUrl(IN_BAR)}${args && `&args=${args}`}`, {
    waitUntil: "load",
  });
  await page.locator(LINE).first().waitFor();
  await expect(page.locator('[data-slot="app-shell"]')).toHaveAttribute(
    "data-measured",
    "",
  );
  await page.evaluate(() => document.fonts.ready);
}

const lineTop = async (page: Page) => (await box(page, LINE)).top;

/**
 * How much of the bar's place is the bar's: the share of points across it, at
 * three heights, where a tap would hit the bar. 1 while it lies open, 0 while
 * the line covers it. Counted as far as the page's content reaches: with
 * scroll="main" a scrollbar that takes room (Linux, Windows) stands beside the
 * line, and the bar's empty end shows above it.
 */
const barOpen = (page: Page) =>
  page.evaluate((selector) => {
    const bar = document.querySelector(selector)!;
    const { left, top, width, height } = bar.getBoundingClientRect();
    const end = Math.min(width, document.querySelector("main")!.clientWidth);
    let hits = 0;
    let points = 0;
    for (const y of [4, height / 2, height - 4])
      for (let x = 4; x < end; x += 12) {
        points += 1;
        const hit = document.elementFromPoint(left + x, top + y);
        if (hit && bar.contains(hit)) hits += 1;
      }
    return hits / points;
  }, BAR);

/** Clicks where the bar's home link stands, and says whether the link got it. */
async function clickHome(page: Page) {
  const home = page.locator(`${BAR} [data-slot="app-shell-home"]`);
  await home.evaluate((el) => {
    delete el.dataset["pressed"];
    const press = (event: Event) => {
      event.preventDefault();
      el.dataset["pressed"] = "";
    };
    el.addEventListener("click", press, { once: true });
  });
  const at = (await home.boundingBox())!;
  await page.mouse.click(at.x + 20, at.y + at.height / 2);
  return home.evaluate((el) => el.dataset["pressed"] !== undefined);
}

/** Upper edges of the heads pinned in the list, month rows and column heads. */
const pinnedHeads = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        ':is([data-month-group] > header, [data-slot="entity-list-header"])[data-stuck]',
      ),
    ]
      .filter((el) => el.checkVisibility())
      .map((el) => el.getBoundingClientRect().top)
      .filter((top) => top >= 0),
  );

for (const scroll of ["document", "main"]) {
  for (const width of [320, 390])
    test(`${IN_BAR}: at ${width} the line pins where the bar was, scroll=${scroll}`, async ({
      page,
    }) => {
      await openBar(page, `scroll:${scroll}`, width);
      const bar = await box(page, BAR);
      // At rest the bar is there for a tap too, and the head below it.
      expect(await barOpen(page)).toBe(1);
      expect(await clickHome(page)).toBe(true);
      await expect(page.locator(LINE)).toHaveAttribute("data-takes-bar", "");
      expect((await box(page, `${LINE} h1`)).top).toBeGreaterThanOrEqual(
        bar.bottom,
      );
      await scrollPage(page, 600);
      await expect.poll(() => lineTop(page)).toBeCloseTo(bar.top, 0);
      await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
      const line = await box(page, LINE);
      expect(line.bottom).toBeGreaterThanOrEqual(bar.bottom - 0.5);
      expect(line.bottom).toBeLessThanOrEqual(bar.bottom + 1);
      expect(await barOpen(page)).toBe(0);
      expect(await clickHome(page)).toBe(false);
      await expect(barTitle(page)).not.toHaveAttribute("data-shown");
      // Title and tools on the middle of the line; the meta is not in it.
      const middle = (line.top + line.bottom) / 2;
      for (const part of ["h1", '[data-slot="list-head-tools"]']) {
        const at = await box(page, `${LINE} ${part}`);
        expect(Math.abs((at.top + at.bottom) / 2 - middle)).toBeLessThan(1);
      }
      await expect(
        page.locator(`${LINE} [data-slot="list-head-meta"]`),
      ).toHaveCount(0);
      await expect(page.locator('[data-slot="list-head-meta"]')).toHaveCount(1);
      await expect(
        page
          .locator('[data-slot="app-shell"]')
          .getByRole("heading", { level: 1 }),
      ).toHaveCount(1);
    });

  test(`${IN_BAR}: with railFrom=md the line takes the bar's place at 700 too, scroll=${scroll}`, async ({
    page,
  }) => {
    await openBar(page, `railFrom:md;scroll:${scroll}`, 700);
    const bar = await box(page, BAR);
    await expect(page.locator(LINE)).toHaveAttribute("data-takes-bar", "");
    expect(await barOpen(page)).toBe(1);
    await scrollPage(page, 600);
    await expect.poll(() => lineTop(page)).toBeCloseTo(bar.top, 0);
    await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
    expect(await barOpen(page)).toBe(0);
    // From edge to edge, over a page gutter of 24 px. With scroll="main" a
    // scrollbar that takes room stands beside the line, as above.
    const at = await page.evaluate((sel) => {
      const line = document.querySelector(sel)!.getBoundingClientRect();
      const main = document.querySelector<HTMLElement>(
        '[data-slot="app-shell-main"]',
      )!;
      const start = main.getBoundingClientRect().left + main.clientLeft;
      return {
        start: line.left - start,
        end: start + main.clientWidth - line.right,
      };
    }, LINE);
    expect(at.start).toBeLessThanOrEqual(1);
    expect(at.end).toBeLessThanOrEqual(1);
  });

  for (const heads of ["months", "columns"])
    test(`${IN_BAR}: at 390 the ${heads} pin right under the line, scroll=${scroll}`, async ({
      page,
    }) => {
      await openBar(page, `scroll:${scroll};heads:${heads}`, 390);
      await scrollPage(page, 500);
      await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
      const { bottom } = await box(page, LINE);
      await expect
        .poll(async () => (await pinnedHeads(page)).length)
        .toBeGreaterThan(0);
      for (const top of await pinnedHeads(page))
        expect(Math.abs(top - bottom)).toBeLessThanOrEqual(1);
      // The line's soft edge would lie over the head's words.
      await expect
        .poll(() =>
          page
            .locator(LINE)
            .evaluate((el) => getComputedStyle(el, "::after").opacity),
        )
        .toBe("0");
    });

  test(`${IN_BAR}: at 390 a long title is cut before the tools wrap, and the page does not jump, scroll=${scroll}`, async ({
    page,
  }) => {
    await openBar(
      page,
      `scroll:${scroll};title:Open+invoices+of+the+northern+region`,
      390,
    );
    /** Where a row stands on the page, whatever the scroll. */
    const rowAt = () =>
      page.evaluate(() => {
        const main = document.querySelector("main")!;
        const row = document.querySelectorAll('[data-slot="entity-row"]')[8]!;
        return row.getBoundingClientRect().top + main.scrollTop + scrollY;
      });
    const bar = await box(page, BAR);
    const rest = await box(page, LINE);
    const before = await rowAt();
    expect(rest.bottom - rest.top).toBeGreaterThan(bar.bottom - bar.top + 1);
    await scrollPage(page, 300);
    await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
    await expect
      .poll(async () => {
        const at = await box(page, LINE);
        return at.bottom - at.top;
      })
      .toBeCloseTo(bar.bottom - bar.top, 0);
    expect(Math.abs((await rowAt()) - before)).toBeLessThanOrEqual(1);
    const [cut, sameLine] = await page.locator(LINE).evaluate((el) => {
      const h1 = el.querySelector("h1")!;
      const tools = el.querySelector('[data-slot="list-head-tools"]')!;
      const a = h1.getBoundingClientRect();
      const b = tools.getBoundingClientRect();
      return [h1.scrollWidth > h1.clientWidth, a.right <= b.left + 1];
    });
    expect(cut).toBe(true);
    expect(sameLine).toBe(true);
    await scrollPage(page, 0);
    await expect(page.locator(LINE)).not.toHaveAttribute("data-stuck");
    expect(Math.abs((await rowAt()) - before)).toBeLessThanOrEqual(1);
  });
}

/** Two frames: an observer answers in the first, the page is drawn in the next. */
const settled = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );

const placeOf = (page: Page) =>
  page.evaluate(() => document.querySelector("main")!.scrollTop + scrollY);

/** Where the row `n` stands: in the window, and on the page. */
const rowOf = (page: Page, n = 14) =>
  page.evaluate((i) => {
    const row = document.querySelectorAll('[data-slot="entity-row"]')[i]!;
    const { top } = row.getBoundingClientRect();
    const main = document.querySelector("main")!;
    return { seen: top, onPage: top + main.scrollTop + scrollY };
  }, n);

const LONG = "title:Open+invoices+of+the+northern+region";

for (const scroll of ["document", "main"]) {
  test(`${IN_BAR}: at 390 no row moves around the place where a long title is cut, scroll=${scroll}`, async ({
    page,
  }) => {
    await openBar(page, `scroll:${scroll};${LONG}`, 390);
    const bar = await box(page, BAR);
    const from = Math.floor((await lineTop(page)) - bar.top) - 6;
    const before = (await rowOf(page)).onPage;
    const steps = Array.from({ length: 60 }, (_, i) => from + i);
    let pinned = 0;
    for (const y of [...steps, ...steps.toReversed()]) {
      await scrollPage(page, y);
      await settled(page);
      expect(await placeOf(page), `scrolled to ${y}`).toBeCloseTo(y, 0);
      const moved = Math.abs((await rowOf(page)).onPage - before);
      expect(moved, `scrolled to ${y}`).toBeLessThanOrEqual(1);
      pinned += await page.locator(`${LINE}[data-stuck]`).count();
    }
    // Both sides of the place were seen.
    expect(pinned).toBeGreaterThan(20);
    expect(pinned).toBeLessThan(steps.length * 2 - 4);
  });

  test(`${IN_BAR}: at 390 a list that ends right after the title is cut comes to rest, scroll=${scroll}`, async ({
    page,
  }) => {
    await openBar(page, `scroll:${scroll};${LONG}`, 390);
    const bar = await box(page, BAR);
    const pinsAt = Math.ceil((await lineTop(page)) - bar.top);
    for (const past of [1, 4, 12, 30, 60]) {
      await scrollPage(page, 0);
      await expect(page.locator(LINE)).not.toHaveAttribute("data-stuck");
      // A list as long as it takes for the page to end there.
      const end = await page.evaluate((want) => {
        const main = document.querySelector("main")!;
        const box =
          getComputedStyle(main).overflowY === "auto"
            ? main
            : document.scrollingElement!;
        const list =
          document.querySelector<HTMLElement>(
            "[data-month-group]",
          )!.parentElement!;
        list.style.overflow = "hidden";
        list.style.height = "3000px";
        const over = box.scrollHeight - box.clientHeight - want;
        list.style.height = `${3000 - over}px`;
        return box.scrollHeight - box.clientHeight;
      }, pinsAt + past);
      expect(end).toBe(pinsAt + past);
      const before = (await rowOf(page, 2)).onPage;
      await scrollPage(page, end);
      for (let i = 0; i < 6; i++) {
        await settled(page);
        expect(await placeOf(page), `${past} px past`).toBeCloseTo(end, 0);
        const moved = Math.abs((await rowOf(page, 2)).onPage - before);
        expect(moved, `${past} px past`).toBeLessThanOrEqual(1);
        await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
      }
    }
  });

  test(`${IN_BAR}: at 390 a search opened at rest and left in a pinned line moves nothing on the way back up, scroll=${scroll}`, async ({
    page,
  }) => {
    await openBar(page, `scroll:${scroll};${LONG}`, 390);
    await press(page, "list-head-search");
    await settled(page);
    await scrollPage(page, 500);
    await settled(page);
    const { seen } = await rowOf(page);
    await press(page, "list-head-search-cancel");
    await expect(page.getByTestId("list-head-search")).toBeFocused();
    await settled(page);
    const { seen: after, onPage } = await rowOf(page);
    expect(Math.abs(after - seen)).toBeLessThanOrEqual(2);
    for (let y = await placeOf(page); y > -25; y -= 25) {
      await scrollPage(page, Math.max(0, y));
      await settled(page);
      const moved = Math.abs((await rowOf(page)).onPage - onPage);
      expect(moved, `at ${y}`).toBeLessThanOrEqual(1);
    }
    await expect(page.locator(LINE)).not.toHaveAttribute("data-stuck");
  });

  test(`${IN_BAR}: at 390 a banner stays above the line in the bar's place, scroll=${scroll}`, async ({
    page,
  }) => {
    await openBar(page, `scroll:${scroll};banner:!true`, 390);
    const band = page.locator('[data-slot="app-shell-banner"]');
    const bar = await box(page, BAR);
    expect(bar.top).toBeGreaterThan(20);
    expect(await barOpen(page)).toBe(1);
    await scrollPage(page, 600);
    await expect.poll(() => lineTop(page)).toBeCloseTo(bar.top, 0);
    expect((await box(page, LINE)).bottom).toBeCloseTo(bar.bottom, 0);
    expect(await barOpen(page)).toBe(0);
    // The band is whole: a tap at its lower edge is still the band's.
    expect(
      await band.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          r.bottom - 3,
        );
        return el.contains(hit);
      }),
    ).toBe(true);
  });

  test(`${IN_BAR}: at 390 the bar comes back when the list goes while it holds the place, scroll=${scroll}`, async ({
    page,
  }) => {
    const kept = () =>
      page.evaluate(() =>
        [document.documentElement, document.querySelector("main")!].map(
          (el) => getComputedStyle(el).scrollPaddingTop,
        ),
      );
    // What a page without a list keeps free.
    await openBar(page, `scroll:${scroll}`, 390);
    const withList = await kept();
    await listed(page, false);
    await expect(page.locator(LINE)).toHaveCount(0);
    const without = await kept();
    expect(without).not.toEqual(withList);
    await listed(page, true);
    await page.locator(LINE).waitFor();
    await scrollPage(page, 600);
    await expect.poll(() => barOpen(page)).toBe(0);
    await listed(page, false);
    await expect(page.locator(LINE)).toHaveCount(0);
    await expect.poll(() => barOpen(page)).toBe(1);
    expect(await clickHome(page)).toBe(true);
    await expect.poll(kept).toEqual(without);
  });
}

/** Hands the story other args without a new page load. */
const setArgs = (page: Page, updatedArgs: Record<string, unknown>) =>
  page.evaluate(
    ([storyId, args]) => {
      const { __STORYBOOK_ADDONS_CHANNEL__: channel } = window as unknown as {
        __STORYBOOK_ADDONS_CHANNEL__: {
          emit: (event: string, payload: unknown) => void;
        };
      };
      channel.emit("updateStoryArgs", { storyId, updatedArgs: args });
    },
    [IN_BAR, updatedArgs] as const,
  );

/** Takes the list out of the page, or puts it back. */
const listed = (page: Page, on: boolean) => setArgs(page, { listed: on });

/**
 * A press where the control stands. `locator.click()` first asks the browser to
 * scroll the control into view, and that alone moves a list under a pinned line.
 */
async function press(page: Page, testId: string) {
  const at = (await page.getByTestId(testId).boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
}

/**
 * Scrolls down the list and hands back the check that it stays there: the rows,
 * not the scroll offset. The meta folds above the window, and the browser takes
 * that much off the offset to keep the rows in place.
 */
async function downTheList(page: Page) {
  await scrollPage(page, 600);
  await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
  await settled(page);
  const { seen } = await rowOf(page);
  return async () => {
    await settled(page);
    expect(Math.abs((await rowOf(page)).seen - seen)).toBeLessThanOrEqual(2);
    await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
  };
}

// The field takes focus in a pinned line, above the scroll padding that line
// sets: a browser asked to reveal it scrolls the list back to its start. A long
// title gives back the room under its cut line as well.
for (const pinAt of ["under-bar", "bar"])
  for (const scroll of ["document", "main"])
    for (const title of ["", `;${LONG}`])
      test(`${IN_BAR}: at 390 search keeps the place in the list, pinAt=${pinAt}, scroll=${scroll}${title && ", long title"}`, async ({
        page,
      }) => {
        await openBar(page, `pinAt:${pinAt};scroll:${scroll}${title}`, 390);
        const stays = await downTheList(page);
        await press(page, "list-head-search");
        await expect(page.getByTestId("list-head-search-input")).toBeFocused();
        await stays();
        await press(page, "list-head-search-cancel");
        await expect(page.getByTestId("list-head-search")).toBeFocused();
        await stays();
      });

// Focus comes back to the ⋯ in the pinned line when its sheet closes.
for (const pinAt of ["under-bar", "bar"])
  for (const scroll of ["document", "main"])
    test(`${IN_BAR}: at 390 closing a sheet opened from the line keeps the place in the list, pinAt=${pinAt}, scroll=${scroll}`, async ({
      page,
    }) => {
      await openBar(page, `pinAt:${pinAt};scroll:${scroll}`, 390);
      const stays = await downTheList(page);
      const sheet = page.getByTestId("overflow-sheet");
      await press(page, "list-head-overflow");
      await expect(sheet).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
      await expect(page.getByTestId("list-head-overflow")).toBeFocused();
      await stays();
      await press(page, "list-head-overflow");
      await page.getByTestId("invoices-select-menu").click();
      await expect(page.getByTestId("selection-exit")).toBeVisible();
      await expect(sheet).toHaveCount(0);
      await stays();
    });

// The browser itself reveals what a Tab reaches.
for (const pinAt of ["under-bar", "bar"])
  for (const scroll of ["document", "main"])
    test(`${IN_BAR}: at 390 Tab in the pinned line keeps the place in the list, pinAt=${pinAt}, scroll=${scroll}`, async ({
      page,
    }) => {
      await openBar(page, `pinAt:${pinAt};scroll:${scroll}`, 390);
      const stays = await downTheList(page);
      await page
        .getByTestId("list-head-search")
        .evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
      for (const [key, reached] of [
        ["Tab", "list-head-sort"],
        ["Tab", "list-head-overflow"],
        ["Shift+Tab", "list-head-sort"],
        ["Shift+Tab", "list-head-search"],
      ] as const) {
        await page.keyboard.press(key);
        await expect(
          page.locator(LINE).getByTestId(reached).first(),
        ).toBeFocused();
        await stays();
      }
    });

// The room under a cut title is as much as the title would take now.
for (const scroll of ["document", "main"])
  test(`${IN_BAR}: a turned phone, another text size, title or tool while the line is pinned moves no row when it lets go, scroll=${scroll}`, async ({
    page,
  }) => {
    await openBar(page, `scroll:${scroll};${LONG}`, 360);
    const heightAtRest = async () => {
      await expect(page.locator(LINE)).not.toHaveAttribute("data-stuck");
      await settled(page);
      const { top, bottom } = await box(page, LINE);
      return bottom - top;
    };
    const heading = page.locator(`${LINE} h1`);
    let before = await heightAtRest();
    for (const [what, change] of [
      ["width", () => page.setViewportSize({ width: 480, height: 844 })],
      [
        "text size",
        () =>
          page.evaluate(() => {
            document.documentElement.style.fontSize = "20px";
          }),
      ],
      [
        "title",
        async () => {
          await setArgs(page, { title: "Invoices" });
          await expect(heading).toHaveText("Invoices");
        },
      ],
      [
        "tools",
        async () => {
          await setArgs(page, { primary: "wide" });
          await expect(
            page.locator(LINE).getByRole("button", { name: "New invoice" }),
          ).toBeVisible();
        },
      ],
    ] as const) {
      await scrollPage(page, 600);
      await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
      await settled(page);
      await change();
      await settled(page);
      await settled(page);
      await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
      const { onPage } = await rowOf(page);
      await scrollPage(page, 0);
      const after = await heightAtRest();
      const moved = Math.abs((await rowOf(page)).onPage - onPage);
      expect(moved, what).toBeLessThanOrEqual(1);
      // Else the step changed nothing the line has to measure again.
      expect(Math.abs(after - before), what).toBeGreaterThan(4);
      before = after;
    }
  });

// Whatever an app puts in the line: a tool may be any control. Not a text field:
// there the browser reveals the caret, which takes no scroll margin.
for (const pinAt of ["under-bar", "bar"])
  test(`${IN_BAR}: at 390 focus on any control in the pinned line keeps the place in the list, pinAt=${pinAt}`, async ({
    page,
  }) => {
    await openBar(page, `pinAt:${pinAt}`, 390);
    await page.locator(LINE).evaluate((line) => {
      for (const tag of ["select", "summary", "div"]) {
        const el = document.createElement(tag);
        if (tag === "div") el.tabIndex = 0;
        el.dataset["testid"] = `own-${tag}`;
        el.style.cssText =
          "position:absolute;inset:0 auto auto 0;inline-size:20px;block-size:20px";
        const holder =
          tag === "summary" ? document.createElement("details") : line;
        if (holder !== line) line.append(holder);
        holder.append(el);
      }
    });
    const stays = await downTheList(page);
    for (const tag of ["select", "summary", "div"]) {
      const own = page.getByTestId(`own-${tag}`);
      await own.evaluate((el) => (el as HTMLElement).focus());
      await expect(own).toBeFocused();
      await stays();
    }
  });

// Its X goes with the mode, and focus moves on to the title line's first tool.
for (const pinAt of ["under-bar", "bar"])
  for (const scroll of ["document", "main"])
    for (const by of ["pointer", "keyboard"])
      test(`${IN_BAR}: at 390 leaving a selection by ${by} keeps the place in the list, pinAt=${pinAt}, scroll=${scroll}`, async ({
        page,
      }) => {
        await openBar(page, `pinAt:${pinAt};scroll:${scroll}`, 390);
        const stays = await downTheList(page);
        await press(page, "list-head-overflow");
        await page.getByTestId("invoices-select-menu").click();
        const exit = page.getByTestId("selection-exit");
        await expect(exit).toBeVisible();
        await expect(page.getByTestId("overflow-sheet")).toHaveCount(0);
        await stays();
        if (by === "pointer") await press(page, "selection-exit");
        else {
          await exit.evaluate((el) =>
            (el as HTMLElement).focus({ preventScroll: true }),
          );
          await page.keyboard.press("Enter");
        }
        await expect(exit).toHaveCount(0);
        await expect(page.locator(`${LINE} :focus`)).toHaveCount(1);
        await stays();
      });

test(`${IN_BAR}: at 390 search and selection leave the line where it is`, async ({
  page,
}) => {
  await openBar(page, "", 390);
  await scrollPage(page, 600);
  await expect.poll(() => lineTop(page)).toBeCloseTo(0, 0);
  const { bottom } = await box(page, LINE);
  const stays = async () => {
    await expect(page.locator(LINE)).toHaveAttribute("data-takes-bar", "");
    await expect.poll(() => lineTop(page)).toBeCloseTo(0, 0);
    expect((await box(page, LINE)).bottom).toBeCloseTo(bottom, 0);
    expect(await barOpen(page)).toBe(0);
  };
  await press(page, "list-head-search");
  await expect(page.getByTestId("list-head-search-input")).toBeVisible();
  await stays();
  await press(page, "list-head-search-cancel");
  await stays();
  await press(page, "list-head-overflow");
  await page.getByTestId("invoices-select-menu").click();
  await expect(page.getByTestId("selection-count")).toBeVisible();
  await expect(page.getByTestId("overflow-sheet")).toHaveCount(0);
  await stays();
});

test(`${IN_BAR}: a shell of 390 in a window of 1440 has its whole bar covered`, async ({
  page,
}) => {
  await openBar(page, "", 1440);
  // The gutter such a shell's page has, which no window class knows.
  await page.locator('[data-slot="app-shell"]').evaluate((shell) => {
    shell.parentElement!.style.cssText = "width: 390px";
    const gutter = shell.querySelector<HTMLElement>(
      '[data-slot="app-shell-main"] .px-4',
    )!;
    gutter.style.cssText = "padding-inline: 1rem; --au-page-pad: 1rem";
  });
  await expect(page.locator(LINE)).toHaveAttribute("data-takes-bar", "");
  await scrollPage(page, 600);
  await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
  const line = await box(page, LINE);
  const bar = await box(page, BAR);
  expect(bar.right - bar.left).toBeLessThanOrEqual(390);
  expect(line.left).toBeCloseTo(bar.left, 0);
  expect(line.right).toBeCloseTo(bar.right, 0);
  await expect.poll(() => barOpen(page)).toBe(0);
});

test(`${IN_BAR}: in a narrow column of a wider shell the line rests under the bar, with its meta`, async ({
  page,
}) => {
  await openBar(page, "", 700);
  await page
    .getByTestId("list-head-scope")
    .evaluate((head) => (head.style.maxWidth = "500px"));
  await scrollPage(page, 600);
  await expect(page.locator(LINE)).toHaveAttribute("data-stuck", "true");
  await expect(page.locator(LINE)).not.toHaveAttribute("data-takes-bar");
  const bar = await box(page, BAR);
  expect(Math.abs((await lineTop(page)) - bar.bottom)).toBeLessThanOrEqual(1);
  await expect(
    page.locator(`${LINE} [data-slot="list-head-meta"]`),
  ).toHaveCount(1);
});

test(`${IN_BAR}: at 390 a line too tall to pin scrolls away, and the bar stays`, async ({
  page,
}) => {
  await openBar(page, "", 390);
  await page.locator(LINE).evaluate((el) => {
    const tall = document.createElement("div");
    tall.style.cssText = "flex:none;block-size:330px";
    el.append(tall);
  });
  await expect(page.locator(LINE)).not.toHaveAttribute("data-takes-bar");
  await scrollPage(page, 900);
  const bar = await box(page, BAR);
  expect(bar.top).toBeCloseTo(0, 0);
  expect(await barOpen(page)).toBe(1);
  expect((await box(page, LINE)).bottom).toBeLessThan(bar.bottom);
  await expect
    .poll(async () => (await pinnedHeads(page)).length)
    .toBeGreaterThan(0);
  for (const top of await pinnedHeads(page))
    expect(Math.abs(top - bar.bottom)).toBeLessThanOrEqual(1);
});

for (const [args, why] of [
  ["sticky:!false", "sticky is off"],
  ["navigation:top", "the links stand in a strip under the bar"],
  ["pinAt:under-bar", "the head pins under the bar"],
] as const)
  test(`${IN_BAR}: at 390 the bar keeps its place while ${why}`, async ({
    page,
  }) => {
    await openBar(page, args, 390);
    await scrollPage(page, 600);
    await expect(page.locator("[data-takes-bar]")).toHaveCount(0);
    expect(await barOpen(page)).toBe(1);
  });

test(`${IN_BAR}: at 390 keyboard focus in the bar lifts it over the line`, async ({
  page,
}) => {
  await openBar(page, "", 390);
  await scrollPage(page, 600);
  await expect.poll(() => barOpen(page)).toBe(0);
  // A key first, so the focus below counts as the keyboard's.
  await page.keyboard.press("Shift");
  await page
    .locator(`${BAR} [data-slot="app-shell-home"]`)
    .evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
  await expect.poll(() => barOpen(page)).toBe(1);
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
