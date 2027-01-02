/**
 * The two forms of a list's parts: the phone form under 34rem of the part's own
 * width (544px at the default text size), else the wide one. What is fixed to the
 * window follows the window in both, a target the window and the pointer.
 * Measured, because the unit tests have no layout.
 */
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const HEAD = "components-data-display-listhead";
const PLAIN = `${HEAD}--playground`;
const SELECTION = `${HEAD}--selection-mode`;
const IN_SHELL = `${HEAD}--in-shell`;
const IN_BAR_PLACE = `${HEAD}--in-bar-place`;
const OWN_WIDTH = `${HEAD}--own-width`;
const QUERY = "components-data-display-list-query-queryrow--playground";
const QUERY_SELECTION =
  "components-data-display-list-query-queryrow--selection";
/** The same list as a whole page with key figures, a selection and tools as args. */
const LIST_PAGE = "components-data-display-list-query-queryrow--list-page";
const LINES_ALONE =
  "components-data-display-list-query-resultline--lines-alone";
const STRIP = "components-data-display-statcardstrip--playground";
const NESTED = `${HEAD}--nested-forms`;
/** The stories of a selection, and the args that start it. */
const SELECTIONS = [
  [SELECTION, ""],
  [LIST_PAGE, "selecting:!true"],
] as const;

async function open(
  page: Page,
  id: string,
  width: number,
  height = 900,
  args = "",
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height });
  await page.goto(`${storyUrl(id)}${args && `&args=${args}`}`, {
    waitUntil: "load",
  });
  await page.getByTestId("list-head-scope").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Gives the box the head stands in a width of its own. */
async function box(page: Page, px: number) {
  await page
    .getByTestId("list-head-scope")
    .first()
    .evaluate((head, width) => {
      const parent = head.parentElement!;
      parent.style.boxSizing = "content-box";
      parent.style.maxWidth = "none";
      parent.style.width = `${width}px`;
    }, px);
  await settled(page);
}

/** The observer has answered, and what it changed is painted. */
const settled = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
      ),
  );

/** Which form the first head wears, read from what is drawn. */
function form(page: Page, root = '[data-testid="list-head-scope"]') {
  return page
    .locator(root)
    .first()
    .evaluate((scope) => {
      const drawn = (selector: string) =>
        [...scope.querySelectorAll<HTMLElement>(selector)].filter(
          (el) =>
            el.getClientRects().length > 0 &&
            getComputedStyle(el).visibility !== "hidden",
        );
      const act = drawn('[data-slot="list-head-primary"] button')[0];
      const { width, left, right } = scope.getBoundingClientRect();
      // The reset's words end on the edge: its box may stand 8px past it.
      const out = drawn(
        'button:not([data-testid="toolbar-state-reset"]), input',
      ).map((el) => {
        const r = el.getBoundingClientRect();
        // A row of chips that scrolls sideways shows a chip up to its own edge.
        const row = el.closest(".scroll-x-quiet")?.getBoundingClientRect();
        return Math.max(
          left - Math.max(r.left, row?.left ?? r.left),
          Math.min(r.right, row?.right ?? r.right) - right,
        );
      });
      return {
        width,
        searchButton: drawn('[data-testid="list-head-search"]').length,
        fields: drawn(
          '[data-testid="member-search"], [data-slot="search-field"]',
        ).length,
        phoneSort: drawn('[data-testid="list-head-sort"]').length,
        folded: drawn('[data-testid="kpi-strip-summary"]').length,
        act: act ? act.getBoundingClientRect().width / width : null,
        filterButton: drawn('[data-testid="list-query-filter-button"]').length,
        triggers: drawn('[data-testid="list-query-triggers"]').length,
        overflow: Math.round(Math.max(0, ...out)),
      };
    });
}

/** The rule, once for the tests. */
const narrow = (self: number) => self < 544;

const PHONE = { searchButton: 1, fields: 0 };
const WIDE = { searchButton: 0, fields: 1, phoneSort: 0, folded: 0 };

for (const [px, expected] of [
  [400, PHONE],
  [543, PHONE],
  [544, WIDE],
  [720, WIDE],
] as const) {
  test(`a head of ${px}px in a wide window is ${expected === PHONE ? "a phone's" : "the wide one"}`, async ({
    page,
  }) => {
    await open(page, PLAIN, 1440);
    await box(page, px);
    const head = await form(page);
    expect(head.width).toBe(px);
    expect(head).toMatchObject(expected);
    expect(head.overflow).toBeLessThanOrEqual(0);
    // The act is as wide as its words at the title's end, or the whole line.
    if (expected === PHONE) expect(head.act).toBeGreaterThan(0.95);
    else expect(head.act).toBeLessThan(0.4);
  });

  test(`head and query row agree at ${px}px`, async ({ page }) => {
    await open(page, QUERY, 1440);
    await box(page, px);
    const head = await form(page);
    expect(head).toMatchObject(expected);
    // The facets: behind one button, or as triggers. Never both, never neither.
    expect([head.filterButton, head.triggers]).toEqual(
      expected === PHONE ? [1, 0] : [0, 1],
    );
    expect(head.overflow).toBeLessThanOrEqual(0);
  });
}

for (const width of [390, 744, 768, 1440])
  test(`a line that stands alone asks the window at ${width}, and its box is as wide as its words`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(LINES_ALONE));
    await page.getByTestId("alone-fit-state").waitFor();
    const seen = await page.evaluate(() =>
      ["block", "narrow", "fit", "cell", "row"].map((place) => {
        const at = (part: string) =>
          document.querySelector<HTMLElement>(
            `[data-testid="alone-${place}-${part}"]`,
          )!;
        const line = at("result").querySelector<HTMLElement>(
          '[data-slot="result-line"]',
        )!;
        const chip = at("state").querySelector('[data-testid="alone-chip"]')!;
        return {
          chip: chip.getClientRects().length,
          type: getComputedStyle(line).containerType,
          room: line.getBoundingClientRect().width > 40,
        };
      }),
    );
    for (const s of seen)
      expect(s).toEqual({
        chip: width < 768 ? 0 : 1,
        type: "normal",
        room: true,
      });
  });

/** The deprecated way back: main's form, by the window alone. */
const KEPT = "narrowBy:window";

for (const [width, px, expected] of [
  [744, 0, PHONE],
  [767, 0, PHONE],
  [768, 0, WIDE],
  [1440, 400, WIDE],
  [390, 0, PHONE],
] as const)
  test(`narrowBy="window" at ${width}${px ? `, a column of ${px}px` : ""}: ${expected === PHONE ? "the phone form" : "the wide one"}, for what stands inside too`, async ({
    page,
  }) => {
    await open(page, PLAIN, width, 900, KEPT);
    if (px) await box(page, px);
    expect(await form(page)).toMatchObject(expected);
    await open(page, LIST_PAGE, width, 900, KEPT);
    if (px) await box(page, px);
    const head = await form(page);
    expect(head).toMatchObject(expected);
    expect([head.filterButton, head.triggers]).toEqual(
      expected === PHONE ? [1, 0] : [0, 1],
    );
    expect((await strip(page)).display).toBe(
      expected === PHONE ? "grid" : "flex",
    );
    expect(
      await page
        .getByTestId("list-head-scope")
        .evaluate((el) => getComputedStyle(el).containerType),
    ).toBe("normal");
    // The old look as a whole: the search keeps its cap of 22rem.
    if (expected === WIDE) {
      const field = (await page
        .locator('[data-slot="toolbar-row"] [data-slot="search-field"]')
        .boundingBox())!;
      expect(field.width).toBeLessThanOrEqual(352);
    }
  });

for (const [width, px, own] of [
  [744, 0, 1],
  [1440, 400, 0],
] as const)
  test(`narrowBy="window": a selection at ${width}${px ? `, a column of ${px}px` : ""}`, async ({
    page,
  }) => {
    await open(page, LIST_PAGE, width, 900, `${KEPT};selecting:!true`);
    if (px) await box(page, px);
    // From a 48rem window the page's bar draws them, under names of its own.
    expect(await said(page)).toMatchObject({
      ...(own ? { exits: 1, counts: 1, all: 1 } : {}),
      own,
      titles: [own === 0],
    });
    const parts = page.locator('[data-slot="view-tabs"], [data-quick-phone]');
    if (own) await expect(parts.first()).toBeHidden();
    else {
      await expect(parts.first()).toBeVisible();
      // Over tools of two lines it stands on the first, as it did.
      const top = async (selector: string) =>
        (await page.locator(selector).first().boundingBox())!.y;
      expect(
        Math.abs(
          (await top('[data-slot="toolbar-row"] [data-slot="selection-bar"]')) -
            (await top('[data-testid="list-query-row"]')),
        ),
      ).toBeLessThanOrEqual(4);
    }
  });

test('narrowBy="window" reaches a head in the rows, and stays inside the head that has it', async ({
  page,
}) => {
  const nested = '[data-testid="nested"] [data-testid="list-head-scope"]';
  await open(page, NESTED, 1440, 900, KEPT);
  expect(await form(page, nested)).toMatchObject(WIDE);
  expect((await strip(page, '[data-testid="nested"]')).display).toBe("flex");
  // The head around it asks its own width: 720px are the wide form in any window.
  await open(page, NESTED, 744, 900, "inner:window");
  expect(await form(page, nested)).toMatchObject(PHONE);
  expect((await strip(page, '[data-testid="outer"]')).display).toBe("flex");
  await open(page, NESTED, 1440, 900, "inner:window");
  expect(await form(page, nested)).toMatchObject(WIDE);
});

test("a head is a container and fills its box, also as a flex item", async ({
  page,
}) => {
  await open(page, PLAIN, 1440);
  const seen = await page
    .getByTestId("list-head-scope")
    .first()
    .evaluate((head) => {
      const parent = head.parentElement!;
      parent.style.cssText = "display: flex; max-width: none; width: 1400px";
      return [
        getComputedStyle(head).containerType,
        head.getBoundingClientRect().width,
      ];
    });
  expect(seen).toEqual(["inline-size", 1400]);
});

test("a container named in a part's class does not take its form away", async ({
  page,
}) => {
  await open(page, LIST_PAGE, 1440);
  await page.addStyleTag({
    content:
      "@layer utilities { .mine { container-type: inline-size; container-name: mine; } }",
  });
  await page.evaluate(() =>
    document
      .querySelectorAll(
        '[data-list-measure="head"], [data-slot="query-row"], .kpi-cq',
      )
      .forEach((el) => el.classList.add("mine")),
  );
  for (const px of [480, 720]) {
    await box(page, px);
    const head = await form(page);
    expect(head).toMatchObject(px < 544 ? PHONE : WIDE);
    expect([head.filterButton, head.triggers]).toEqual(
      px < 544 ? [1, 0] : [0, 1],
    );
    expect((await strip(page)).display).toBe(px < 544 ? "grid" : "flex");
  }
});

for (const width of [390, 744, 767, 768, 1440])
  test(`every head of a page has the form of its own width at ${width}`, async ({
    page,
  }) => {
    await open(page, OWN_WIDTH, width);
    await settled(page);
    for (const px of [0, 400, 543, 544, 720]) {
      const head = await form(
        page,
        `[data-testid="own-width-${px}"] [data-testid="list-head-scope"]`,
      );
      expect(head, `${px}`).toMatchObject(narrow(head.width) ? PHONE : WIDE);
      expect(head.overflow, `${px}`).toBeLessThanOrEqual(0);
    }
  });

for (const [width, height] of [
  [700, 900],
  [744, 1133],
  [767, 900],
] as const)
  test(`a list that fills a small tablet of ${width} has the wide form`, async ({
    page,
  }) => {
    for (const id of [PLAIN, QUERY, LIST_PAGE, IN_SHELL]) {
      await open(page, id, width, height);
      const head = await form(page);
      expect(head.width, id).toBeGreaterThanOrEqual(544);
      expect(head, id).toMatchObject(WIDE);
      expect(head.overflow, id).toBeLessThanOrEqual(0);
    }
    const bar = page.locator('[data-slot="list-head-bar"]').first();
    expect(await bar.evaluate((el) => getComputedStyle(el).position)).not.toBe(
      "sticky",
    );
  });

/** How many cards of the first strip stand in its first row, and whether the strip is a grid. */
const strip = (page: Page, root = "body") =>
  page
    .locator(`${root} .kpi-cells`)
    .first()
    .evaluate((cells) => {
      const tops = [...cells.children].map((c) =>
        Math.round(c.getBoundingClientRect().top),
      );
      return {
        inRow: tops.filter((t) => t === tops[0]).length,
        display: getComputedStyle(cells).display,
      };
    });

for (const [width, expected] of [
  [390, { display: "grid", inRow: 2 }],
  [744, { display: "flex", inRow: 4 }],
  [1440, { display: "flex", inRow: 4 }],
] as const)
  test(`a strip alone at ${width}: ${expected.inRow} in a row`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(STRIP));
    await page.locator(".kpi-cells").first().waitFor();
    expect(await strip(page)).toEqual(expected);
  });

for (const width of [744, 1440])
  test(`the nearest head answers for what stands in it at ${width}`, async ({
    page,
  }) => {
    await open(page, NESTED, width);
    await settled(page);
    const nested = '[data-testid="nested"]';
    // The outer head's own line: its nested head has tools of its own.
    const own = await page.getByTestId("outer").evaluate((root) => {
      const head = root.querySelector('[data-testid="list-head-scope"]')!;
      const drawn = (selector: string) =>
        [...head.querySelectorAll(selector)].filter(
          (el) =>
            el.parentElement!.closest('[data-testid="list-head-scope"]') ===
              head && el.getClientRects().length > 0,
        ).length;
      return {
        searchButton: drawn('[data-testid="list-head-search"]'),
        fields: drawn('[data-testid="member-search"]'),
      };
    });
    expect(own).toEqual({ searchButton: 0, fields: 1 });
    expect(
      await form(page, `${nested} [data-testid="list-head-scope"]`),
    ).toMatchObject(PHONE);
    expect(await strip(page, '[data-testid="outer"]')).toMatchObject({
      display: "flex",
    });
    expect(await strip(page, nested)).toMatchObject({ display: "grid" });
  });

test("a small tablet has the wide form in the shell and in a card there", async ({
  page,
}) => {
  await open(page, IN_SHELL, 744);
  const inShell = await form(page);
  expect(inShell.width).toBeLessThan(744 - 80);
  expect(inShell).toMatchObject(WIDE);
  expect(inShell.act).toBeLessThan(0.4);

  await page
    .getByTestId("list-head-scope")
    .first()
    .evaluate((head) => {
      const card = document.createElement("div");
      card.style.cssText =
        "padding: 16px; background: white; border: 1px solid";
      head.before(card);
      card.append(head);
    });
  await settled(page);
  const inCard = await form(page);
  expect(inCard.width).toBe(inShell.width - 34);
  expect(inCard).toMatchObject(WIDE);
});

/** Windows, and the box the head stands in where it does not fill one: tools of two lines. */
const TWO_LINES = [
  [576, 0],
  [744, 0],
  [1024, 896],
] as const;

for (const [width, px] of TWO_LINES)
  test(`the search fills its line at ${width}`, async ({ page }) => {
    const ends = async (id: string, args: string) => {
      await open(page, id, width, 900, args);
      if (px) await box(page, px);
      await settled(page);
      return page
        .locator('[data-slot="toolbar-row"]')
        .first()
        .evaluate((row) => {
          const r = (el: Element) => el.getBoundingClientRect();
          const field = row.querySelector(
            '[data-slot="search-field"], [data-testid="member-search"]',
          )!;
          const { top, bottom, right } = r(field);
          // What stands behind it on its line, if anything does.
          const next = [...row.querySelectorAll("button, a")]
            .map(r)
            .filter((b) => b.width && b.top < bottom && b.bottom > top)
            .map((b) => b.left)
            .filter((left) => left >= right - 1);
          return Math.min(r(row).right, ...next) - right;
        });
    };
    expect(await ends(LIST_PAGE, "tools:!true")).toBeLessThanOrEqual(1);
    expect(await ends(LIST_PAGE, "tools:!false")).toBeLessThanOrEqual(1);
    // Up to 8px stand between two groups of one line.
    expect(await ends(PLAIN, "")).toBeLessThanOrEqual(8);
  });

for (const [width, px] of TWO_LINES)
  test(`a selection stands next to the list at ${width}, and the list stays`, async ({
    page,
  }) => {
    const seen = async (args: string) => {
      await open(page, LIST_PAGE, width, 1133, args);
      if (px) await box(page, px);
      await settled(page);
      return page.evaluate(() => {
        const at = (selector: string) =>
          [...document.querySelectorAll(selector)]
            .map((el) => el.getBoundingClientRect())
            .find((r) => r.height > 0);
        const tools = at('[data-testid="list-query-row"]')!;
        const next = at("[data-quick-phone]")!;
        const own = [
          '[data-slot="toolbar-row"] [data-slot="selection-head"]',
          '[data-slot="toolbar-row"] [data-slot="selection-bar"]',
        ]
          .map(at)
          .find(Boolean);
        return {
          gap: Math.round(next.top - (own ?? tools).bottom),
          list: at('[data-slot="list-body"]')!.top,
        };
      });
    };
    const rest = await seen("filtered:!true");
    expect(await seen("selecting:!true")).toEqual(rest);
  });

/** The selection's line, its bar, and whether the two leave no hole. */
function selection(page: Page) {
  return page.evaluate(() => {
    const drawn = (selector: string) =>
      [...document.querySelectorAll<HTMLElement>(selector)].filter(
        (el) =>
          el.getClientRects().length > 0 &&
          getComputedStyle(el).visibility !== "hidden",
      );
    const foot = drawn('[data-slot="sticky-action-bar"]')[0]!;
    const r = foot.getBoundingClientRect();
    return {
      exits: drawn('[data-testid="selection-exit"]').length,
      counts: drawn('[data-testid="selection-count"]').length,
      fixed: getComputedStyle(foot).position === "fixed",
      /** What it keeps free under itself is its own rule (a bar below it). */
      bottom: Math.round(
        innerHeight - r.bottom - parseFloat(getComputedStyle(foot).bottom),
      ),
      left: Math.round(r.left),
      width: Math.round(r.width),
      titles: drawn('[data-testid="list-head-scope"] h1').length,
    };
  });
}

for (const [id, width, args] of [
  ...[SELECTION, QUERY_SELECTION].flatMap((id) =>
    [390, 640, 744, 767].map((width) => [id, width, ""] as const),
  ),
  [LIST_PAGE, 744, "selecting:!true"] as const,
])
  test(`${id}: one line for the selection, and its foot on the window at ${width}${args && ` (${args})`}`, async ({
    page,
  }) => {
    await open(page, id, width, 900, args);
    await settled(page);
    const s = await selection(page);
    expect([s.exits, s.counts]).toEqual([1, 1]);
    // The container does not tie a fixed foot to the head's box.
    expect(s.fixed).toBe(true);
    expect(s.bottom).toBe(0);
    expect(s.left).toBe(0);
    expect(s.width).toBe(width);
    // The list keeps room for the foot: its last row can stand above it.
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const free = await page.evaluate(() => {
      const rows = document.querySelectorAll('[data-slot="entity-row"]');
      const last = rows[rows.length - 1]!.getBoundingClientRect();
      const foot = document
        .querySelector('[data-slot="sticky-action-bar"]')!
        .getBoundingClientRect();
      return foot.top - last.bottom;
    });
    expect(free).toBeGreaterThanOrEqual(0);
  });

/** Puts the box the first head stands in out of sight, or back, as a closed tab does. */
async function hide(page: Page, hidden: boolean) {
  await page
    .getByTestId("list-head-scope")
    .first()
    .evaluate((head, off) => {
      head.parentElement!.style.display = off ? "none" : "";
    }, hidden);
  await settled(page);
}

// The window changes with the head, so that a phone's form is the smaller answer in both.
for (const [from, to] of [
  [700, 390],
  [390, 700],
] as const)
  test(`a head hidden at ${from} and shown at ${to} has the form it is shown in`, async ({
    page,
  }) => {
    const turn = async (id: string, args: string) => {
      await open(page, id, from, 900, args);
      await box(page, from - 32);
      await hide(page, true);
      await page.setViewportSize({ width: to, height: 900 });
      await box(page, to - 32);
      await hide(page, false);
    };
    for (const id of [PLAIN, LIST_PAGE]) {
      await turn(id, "");
      expect(await form(page)).toMatchObject(to < 544 ? PHONE : WIDE);
      if (to < 544) {
        await page.getByTestId("list-head-search").click();
        await expect(page.getByTestId("list-head-search-input")).toBeFocused();
      }
    }
    for (const [id, args] of SELECTIONS) {
      await turn(id, args);
      expect(await said(page)).toMatchObject({ exits: 1, counts: 1, own: 1 });
      await expect(page.getByTestId("selection-exit")).toBeVisible();
    }
  });

/** The items above the list that are in the flow and have no height: each would take a gap for nothing. */
const empties = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const walk = (el: Element) => {
      const { display, position } = getComputedStyle(el);
      if (display === "none" || position === "fixed" || position === "absolute")
        return;
      if (display === "contents") return [...el.children].forEach(walk);
      if (el.getBoundingClientRect().height === 0) found.push(el.className);
    };
    const list = document.querySelector('[data-slot="list-body"]')!;
    for (const el of list.parentElement!.children) if (el !== list) walk(el);
    return found;
  });

test("at 390 the list stands as close under its filters with a selection as before", async ({
  page,
}) => {
  const gap = async (selecting: boolean) => {
    await open(page, IN_SHELL, 390, 900, `selecting:!${selecting}`);
    await settled(page);
    await expect(page.getByTestId("selection-exit")).toHaveCount(
      selecting ? 1 : 0,
    );
    expect(await empties(page)).toEqual([]);
    return page.evaluate(() => {
      const at = (slot: string) =>
        document
          .querySelector(`[data-slot="${slot}"]`)!
          .getBoundingClientRect();
      return at("list-body").top - at("toolbar-row").bottom;
    });
  };
  expect(await gap(true)).toBe(await gap(false));
});

for (const width of [390, 700, 1440])
  test(`a head without a bar for its selection leaves no empty item at ${width}`, async ({
    page,
  }) => {
    await open(page, IN_BAR_PLACE, width);
    await page.locator('[data-testid*="overflow"]:visible').first().click();
    await page.locator('[data-testid^="invoices-select"]:visible').click();
    await expect(
      page.locator('[data-slot="selection-dock"][data-open]'),
    ).toBeVisible();
    await settled(page);
    expect(await empties(page)).toEqual([]);
  });

const bar = (page: Page) => page.locator('[data-slot="sticky-action-bar"]');

/** What the selection's bar and the head say, each counted over both. */
const said = (page: Page) =>
  page.evaluate(() => {
    const drawn = (...ids: string[]) =>
      ids
        .flatMap((id) => [
          ...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`),
        ])
        .filter(
          (el) =>
            el.getClientRects().length > 0 &&
            getComputedStyle(el).visibility !== "hidden",
        ).length;
    const titles = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="list-head-scope"] h1',
      ),
    ].filter((el) => el.getClientRects().length > 0);
    return {
      exits: drawn("selection-exit", "members-bulk-cancel"),
      counts: drawn("selection-count", "members-bulk-count"),
      all: drawn("selection-all-open", "members-bulk-all-open"),
      own: drawn("selection-exit"),
      // One that is for a screen reader only is a pixel wide.
      titles: titles.map((el) => el.offsetWidth > 1),
    };
  });

for (const [width, px, frozen] of [
  [1440, 400, true],
  [1440, 720, false],
  [744, 700, false],
  [390, 390, true],
] as const)
  test(`in a head of ${px} at ${width} the views and the quick rows ${frozen ? "step aside for" : "stay with"} a selection`, async ({
    page,
  }) => {
    const parts = page.locator('[data-slot="view-tabs"], [data-quick-phone]');
    await open(page, LIST_PAGE, width);
    await box(page, px);
    await expect(parts.first()).toBeVisible();
    await expect(parts.last()).toBeVisible();
    await open(page, LIST_PAGE, width, 900, "selecting:!true");
    await box(page, px);
    const drawn = await parts.evaluateAll((all) =>
      all.map((el) => el.getClientRects().length > 0),
    );
    expect(new Set(drawn)).toEqual(new Set([!frozen]));
    if (width < 768) return;
    // What "all" is a part of stays, and so does the title.
    await expect(page.getByTestId("list-query-result")).toBeVisible();
    await expect(
      page.locator('[data-testid="list-head-scope"] h1'),
    ).toBeVisible();
    const commit = (await page
      .locator('[data-slot="selection-commit"]')
      .boundingBox())!;
    if (px < 544) expect(commit.width).toBeGreaterThan(px - 40);
    else expect(commit.width).toBeLessThan(px / 2);
  });

for (const id of [SELECTION, QUERY_SELECTION]) {
  test(`${id}: a narrow head in a wide window says the selection once, in its bar, under the title`, async ({
    page,
  }) => {
    await open(page, id, 1440);
    await box(page, 400);
    const once = { exits: 1, counts: 1, all: 1 };
    expect(await said(page)).toEqual({ ...once, own: 0, titles: [true] });
    // What "all" means stays in sight: the result line, or the state band.
    await expect(
      page.locator(
        '[data-testid="list-query-result"], [data-testid="toolbar-state"]',
      ),
    ).toBeVisible();
    // The window alone decides whether the bar is the window's foot.
    await page.setViewportSize({ width: 767, height: 900 });
    await settled(page);
    expect(await said(page)).toEqual({ ...once, own: 1, titles: [false] });
    await page.setViewportSize({ width: 768, height: 900 });
    await settled(page);
    expect(await said(page)).toEqual({ ...once, own: 0, titles: [true] });
  });
}

for (const [head, width, inRow] of [
  [390, 390, false],
  [520, 700, false],
  [660, 700, true],
  [600, 767, true],
] as const)
  test(`a head of ${head} at ${width} draws the selection's controls in the ${inRow ? "row" : "title"}'s place`, async ({
    page,
  }) => {
    for (const [id, args] of SELECTIONS) {
      await open(page, id, width, 900, args);
      await box(page, head);
      expect(await said(page)).toEqual({
        exits: 1,
        counts: 1,
        all: 1,
        own: 1,
        titles: [inRow],
      });
    }
  });

test("from a 48rem window the bar draws them", async ({ page }) => {
  await open(page, SELECTION, 768);
  await box(page, 600);
  expect(await said(page)).toMatchObject({ exits: 1, own: 0, titles: [true] });
});

test("the exit and select-all keep the focus when their line changes its place", async ({
  page,
}) => {
  for (const id of ["selection-exit", "selection-all-open"]) {
    await open(page, SELECTION, 767);
    await box(page, 700);
    for (const px of [420, 700]) {
      if (px === 420) await page.getByTestId(id).focus();
      await box(page, px);
      await expect(page.getByTestId(id)).toHaveCount(1);
      await expect(page.getByTestId(id)).toBeFocused();
    }
  }
});

test("on a phone nothing the head holds comes after the foot in tab order", async ({
  page,
}) => {
  await open(page, QUERY_SELECTION, 390);
  await settled(page);
  const after = await bar(page).evaluate((foot) =>
    [
      ...foot
        .closest('[data-slot="query-row"]')!
        .querySelectorAll<HTMLElement>("button, a[href], input"),
    ]
      .filter(
        (el) =>
          foot.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING &&
          !foot.contains(el) &&
          !el.closest("[inert]") &&
          el.checkVisibility({ visibilityProperty: true }),
      )
      .map((el) => el.dataset["testid"] ?? el.textContent),
  );
  expect(after).toEqual([]);
  await expect(page.getByTestId("list-query-quick-beitrag")).toBeHidden();
});

test("in a narrow head the list's count stands right under a bar in the flow", async ({
  page,
}) => {
  await open(page, QUERY_SELECTION, 1440);
  await box(page, 400);
  const foot = (await bar(page).boundingBox())!;
  const line = (await page
    .locator('[data-slot="result-line"]')
    .first()
    .boundingBox())!;
  expect(Math.round(line.y - foot.y - foot.height)).toBe(8);
});

/** The head as the server sends it, in a page that runs no script, with the built styles. */
test.describe("first paint", () => {
  test.use({ javaScriptEnabled: false });
  const BARS = ["sticky", "docked", "plain"] as const;
  const html: Record<string, string> = {};

  test.beforeAll(async () => {
    const root = fileURLToPath(new URL("../../../../", import.meta.url));
    const { createServer } = await import("vite");
    const { svelte } = await import("@sveltejs/vite-plugin-svelte");
    // A cache of its own: workers that share one move it away under each other.
    const cacheDir = mkdtempSync(join(tmpdir(), "first-paint-"));
    const vite = await createServer({
      configFile: false,
      cacheDir,
      root: join(root, "apps/docs"),
      logLevel: "error",
      appType: "custom",
      server: { middlewareMode: true, hmr: false, ws: false },
      optimizeDeps: { noDiscovery: true },
      plugins: [svelte({ configFile: false })],
    });
    try {
      const { render } = await vite.ssrLoadModule("svelte/server");
      const { createRawSnippet } = await vite.ssrLoadModule("svelte");
      const { ListHead } = await vite.ssrLoadModule(
        "@aurora/svelte/list-toolbar",
      );
      const { default: BulkBar } = await vite.ssrLoadModule(
        "/src/lib/kit/stand-ins/BulkBar.svelte",
      );
      const { SelectionBar } = await vite.ssrLoadModule(
        "@aurora/svelte/selection-bar",
      );
      const noop = () => {};
      /* eslint-disable @typescript-eslint/no-explicit-any -- compiled components are functions of a renderer and props */
      const bars: Record<(typeof BARS)[number], any> = {
        sticky: BulkBar,
        docked: (out: any, p: any) =>
          SelectionBar(out, {
            placement: "dock",
            count: p.count,
            commitLabel: p.commitLabel,
            oncommit: noop,
            onexit: noop,
            selectAll: {
              checked: false,
              indeterminate: true,
              label: p.allOpenLabel,
              onchange: noop,
            },
          }),
        plain: (out: any) =>
          out.push(
            '<div><span class="contents max-md:hidden"><button data-testid="members-bulk-cancel">x</button><span data-testid="members-bulk-count">3</span><input type="checkbox" data-testid="members-bulk-all-open" /></span><button>Go</button></div>',
          ),
      };
      /* eslint-enable @typescript-eslint/no-explicit-any */
      for (const name of BARS)
        html[name] = render(ListHead, {
          props: {
            title: "Members",
            state: { resultCount: 3, totalCount: 20, onReset: noop },
            children: createRawSnippet(() => ({ render: () => "<p>Rows</p>" })),
            selectionBar: bars[name],
            selection: {
              count: 3,
              allOpenLabel: "All open",
              allOpenChecked: false,
              onToggleAllOpen: noop,
              onExit: noop,
              gezahltAm: "2026-09-15",
              onPickDate: noop,
              commitLabel: "Mark 3 as paid",
              onCommit: noop,
              gateText: "Nothing selected",
            },
          },
        }).body;
    } finally {
      await vite.close();
      rmSync(cacheDir, { recursive: true, force: true });
    }
  });

  for (const name of BARS)
    for (const [head, width, own, title] of [
      [390, 390, 1, false],
      [400, 1440, 0, true],
      [520, 700, 1, false],
      [660, 700, 1, true],
      [600, 767, 1, true],
      [600, 768, 0, true],
    ] as const)
      test(`a ${name} bar, a head of ${head} at ${width}: the ${own ? "head" : "bar"} draws the exit before any script`, async ({
        page,
      }) => {
        const styles = readdirSync(
          join(process.env["KIT_STATIC_DIR"]!, "assets"),
        ).filter((f) => f.endsWith(".css"));
        await page.route("**/first-paint", (route) =>
          route.fulfill({
            contentType: "text/html",
            body: `<!doctype html><html data-aurora-brand="aurora"><head>${styles
              .map((f) => `<link rel="stylesheet" href="/assets/${f}">`)
              .join(
                "",
              )}</head><body style="margin:0"><div style="width:${head}px">${html[name]}</div></body></html>`,
          }),
        );
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/first-paint");
        const docked = await page
          .locator('[data-slot="selection-dock"] [data-slot="selection-exit"]')
          .count();
        const s = await said(page);
        expect(s.own).toBe(own);
        // A docked SelectionBar has its own exit in every window.
        expect(s.exits + docked).toBe(name === "docked" ? own + 1 : 1);
        expect(s.titles).toEqual([title]);
        const band = page.getByTestId("toolbar-state");
        const phone = narrow(head);
        const aside = phone && (own === 1 || name === "docked");
        if (aside) await expect(band).toBeHidden();
        else await expect(band).toBeVisible();
      });
});

for (const [head, width, form] of [
  [600, 700, "wide"],
  [400, 1440, "phone"],
  [400, 700, "phone"],
  [600, 1440, "wide"],
] as const)
  test(`a filter that hides its carriers by the window is there in a head of ${head} at ${width}`, async ({
    page,
  }) => {
    await open(page, PLAIN, width);
    const row = page
      .locator('[data-slot="toolbar-row"]')
      .getByRole("button", { name: "Filter", includeHidden: true })
      .first();
    const bar = page
      .locator('[data-slot="list-head-tools"]')
      .getByRole("button", { name: "Filter öffnen", includeHidden: true });
    await row.evaluate((el) => el.classList.add("max-md:hidden"));
    await bar.evaluate((el) => el.classList.add("md:hidden"));
    await box(page, head);
    const [shown, hidden] = form === "wide" ? [row, bar] : [bar, row];
    await expect(shown).toBeVisible();
    await expect(hidden).toBeHidden();
    // A button keeps its icon and its word on one line.
    expect(await shown.evaluate((el) => getComputedStyle(el).display)).toMatch(
      /flex$/,
    );
  });

test("a carrier the window hid gets its own display back, and a hidden one stays hidden", async ({
  page,
}) => {
  await open(page, PLAIN, 700);
  await box(page, 600);
  const seen = (width: number, slot: string, classes: string[]) =>
    page.setViewportSize({ width, height: 900 }).then(() =>
      page.evaluate(
        ([slot, classes]) => {
          const host = document.createElement("div");
          host.dataset["formSlot"] = slot as string;
          document.body.append(host);
          const all = (classes as string[]).map((c) => {
            const el = document.createElement("div");
            el.className = c;
            host.append(el);
            return getComputedStyle(el).display;
          });
          host.remove();
          return all;
        },
        [slot, classes] as const,
      ),
    );
  const displays = ["block", "flex", "grid", "contents", "inline-flex", "none"];
  // Written as an app would: the class that hides, then the display it stood beside.
  expect(
    await seen(700, "wide", [
      "max-md:hidden",
      "max-md:hidden md:flex",
      "max-md:hidden md:grid",
      "max-md:hidden md:contents",
      "max-md:hidden md:inline-flex",
      "max-md:hidden hidden",
    ]),
  ).toEqual(displays);
  expect(
    await seen(1440, "phone", [
      "md:hidden",
      "flex md:hidden",
      "grid md:hidden",
      "max-md:contents md:hidden",
      "inline-flex md:hidden",
      "md:hidden hidden",
    ]),
  ).toEqual(displays);
});

test("the filters' line stands 16px under the search's where the row wraps", async ({
  page,
}) => {
  await open(page, PLAIN, 1440);
  await box(page, 700);
  const gap = async () => {
    const [find, narrow] = await Promise.all(
      ["toolbar-row-find", "toolbar-row-narrow"].map(
        async (slot) =>
          (await page.locator(`[data-slot="${slot}"]`).boundingBox())!,
      ),
    );
    return narrow!.y - (find!.y + find!.height);
  };
  expect(await gap()).toBe(16);
  await setOnRoot(page, "--au-list-line-gap", "0.5rem");
  expect(await gap()).toBe(8);
});

test("the list stays where it is when a selection starts under tools of two lines", async ({
  page,
}) => {
  const top = async (selecting: boolean) => {
    await open(page, IN_SHELL, 1440, 900, `selecting:!${selecting}`);
    // A lens too wide to stand beside the search.
    await page.addStyleTag({
      content: "[data-slot=toolbar-lens] { min-width: 900px; }",
    });
    await box(page, 1000);
    return page
      .locator('[data-slot="list-body"]')
      .evaluate((el) => el.getBoundingClientRect().top);
  };
  expect(await top(true)).toBe(await top(false));
});

test("a lens on its own line stands 8px under the filters", async ({
  page,
}) => {
  await open(page, `${HEAD}--all-variants`, 1440);
  const gap = () =>
    page
      .locator('[data-slot="toolbar-lens-line"]')
      .first()
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          el.previousElementSibling!.getBoundingClientRect().bottom,
      );
  expect(await gap()).toBe(8);
  await setOnRoot(page, "--au-list-line-gap", "0.5rem");
  expect(await gap()).toBe(8);
});

test("the label of a chip row that wraps stands on its first line", async ({
  page,
}) => {
  await open(page, QUERY, 1440);
  // The chips wrap where their own row has 34rem; in a narrower one they scroll.
  await box(page, 720);
  const chips = page.locator(
    '[data-testid^="list-query-quick-"] [role="radio"]',
  );
  const tops = await chips.evaluateAll((all) =>
    all.map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  // Wider than their words, so that they wrap.
  if (new Set(tops).size === 1)
    await chips.evaluateAll((all) =>
      all.forEach((el) => (el.style.minWidth = "240px")),
    );
  const middle = async (l: ReturnType<Page["locator"]>) => {
    const r = (await l.boundingBox())!;
    return r.y + r.height / 2;
  };
  const last = await middle(chips.last());
  const first = await middle(chips.first());
  expect(last - first).toBeGreaterThan(20);
  const label = await middle(
    page.locator('[data-testid^="list-query-quick-label-"]').first(),
  );
  expect(Math.abs(label - first)).toBeLessThanOrEqual(0.5);
  // An app that keeps the middle.
  await setOnRoot(page, "--au-list-quick-align", "center");
  const row = (await page
    .locator('[data-slot="query-row"] [data-quick-phone]')
    .first()
    .boundingBox())!;
  const kept = await middle(
    page.locator('[data-testid^="list-query-quick-label-"]').first(),
  );
  expect(Math.abs(kept - row.y - row.height / 2)).toBeLessThanOrEqual(1);
});

test("the label of a quick row is level with its chips in a small window", async ({
  page,
}) => {
  await open(page, QUERY, 744);
  const middle = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (r.top + r.bottom) / 2;
      });
  const label = await middle('[data-testid^="list-query-quick-label-"]');
  const chip = await middle(
    '[data-testid^="list-query-quick-"] [role="radio"]',
  );
  expect(Math.abs(label - chip)).toBeLessThanOrEqual(0.5);
});

test("the state band beside a rail has the head's form, not one of its own", async ({
  page,
}) => {
  await open(page, `${HEAD}--states`, 1440);
  const band = page.getByTestId("toolbar-state").first();
  // A wide head whose band has less room than 34rem, as beside a docked rail.
  const seen = await band.evaluate((el) => {
    const head = el.closest<HTMLElement>('[data-testid="list-head-scope"]')!;
    head.parentElement!.style.width = "700px";
    head.parentElement!.style.maxWidth = "none";
    el.parentElement!.style.width = "400px";
    const edit = el.querySelector('[data-testid="toolbar-state-reset"]')!;
    return {
      head: head.getBoundingClientRect().width,
      height: edit.getBoundingClientRect().height,
    };
  });
  expect(seen).toEqual({ head: 700, height: 32 });
});

test("the search opens from its button in the phone's form, and closes again", async ({
  page,
}) => {
  await open(page, QUERY, 1440);
  await box(page, 543);
  await page.getByTestId("list-head-search").click();
  const field = page.locator('[data-testid="list-head-search-bar"] input');
  await expect(field).toBeFocused();
  expect((await form(page)).overflow).toBeLessThanOrEqual(0);
  await page.getByTestId("list-head-search-cancel").click();
  await expect(page.getByTestId("list-head-search")).toBeVisible();
  await expect(field).toHaveCount(0);

  // From 34rem the field stands there: nothing opens, nothing moves.
  await box(page, 544);
  const wide = page.locator('[data-slot="search-field"] input');
  const before = await wide.boundingBox();
  await wide.click();
  await expect(wide).toBeFocused();
  expect(await wide.boundingBox()).toEqual(before);
  await expect(page.getByTestId("list-head-search")).toBeHidden();
});

test("text and focus stay in the search while the head crosses 34rem", async ({
  page,
}) => {
  await open(page, QUERY, 1440);
  await box(page, 700);
  const wide = page.locator(
    '[data-slot="toolbar-row"] [data-slot="search-field"] input',
  );
  const narrow = page.locator('[data-testid="list-head-search-bar"] input');
  await wide.click();
  await wide.pressSequentially("Anna");
  await box(page, 420);
  await expect(narrow).toBeFocused();
  await expect(narrow).toHaveValue("Anna");
  await page.keyboard.type(" E");
  await box(page, 700);
  await expect(wide).toBeFocused();
  await expect(wide).toHaveValue("Anna E");
});

test("text at 200 % brings the phone's form to a wider head", async ({
  page,
}) => {
  await open(page, PLAIN, 1440);
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await box(page, 1087);
  expect(await form(page)).toMatchObject(PHONE);
  await box(page, 1088);
  const wide = await form(page);
  expect(wide).toMatchObject(WIDE);
  expect(wide.overflow).toBeLessThanOrEqual(0);
});

test("right to left the act stands at the title line's left end", async ({
  page,
}) => {
  await open(page, PLAIN, 1440);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await box(page, 544);
  expect(await form(page)).toMatchObject(WIDE);
  const scope = (await page
    .getByTestId("list-head-scope")
    .first()
    .boundingBox())!;
  const act = (await page
    .locator('[data-slot="list-head-primary"] button:visible')
    .first()
    .boundingBox())!;
  expect(act.x - scope.x).toBeLessThanOrEqual(1);
});

test("the pinned line is the phone form's: from 34rem the head scrolls away", async ({
  page,
}) => {
  await open(page, IN_SHELL, 1440);
  const bar = page.locator('[data-slot="list-head-bar"]').first();
  const position = () => bar.evaluate((el) => getComputedStyle(el).position);
  await box(page, 543);
  await expect.poll(position).toBe("sticky");
  await box(page, 544);
  await expect.poll(position).not.toBe("sticky");
});

/** An app's setting in its own stylesheet. */
const setOnRoot = (page: Page, name: string, value: string) =>
  page.addStyleTag({ content: `:root { ${name}: ${value}; }` });

test("a phone on its side: the wide form, nothing pinned, no sideways scroll", async ({
  page,
}) => {
  await open(page, QUERY, 844, 390);
  expect(await form(page)).toMatchObject(WIDE);
  await page.locator('[data-slot="search-field"] input').click();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

for (const width of [320, 390, 544, 576, 744])
  for (const [id, args] of [
    ...[PLAIN, SELECTION, QUERY, QUERY_SELECTION].map(
      (id) => [id, ""] as const,
    ),
    [LIST_PAGE, "selecting:!true"] as const,
  ])
    test(`${id}: no sideways scroll at ${width}${args && ` (${args})`}`, async ({
      page,
    }) => {
      await open(page, id, width, 900, args);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBe(0);
    });

/** The controls of line 1 that a finger or a mouse aims at. */
const heights = (page: Page) =>
  page
    .locator(
      '[data-slot="toolbar-row"] :is([data-testid="member-search"], [data-testid="member-sort"], [data-testid="toolbar-overflow"]):visible',
    )
    .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().height));

test("with a mouse a tool is 40px high from a 48rem window, 44px under it", async ({
  page,
}) => {
  await open(page, PLAIN, 1440);
  for (const px of [544, 1200]) {
    await box(page, px);
    const seen = await heights(page);
    expect(seen.length).toBeGreaterThan(1);
    expect(new Set(seen)).toEqual(new Set([40]));
  }
  await open(page, PLAIN, 744);
  const seen = await heights(page);
  expect(seen.length).toBeGreaterThan(1);
  expect(new Set(seen)).toEqual(new Set([44]));
});

test("with a mouse the search, the sort and the tools of a query row are one height", async ({
  page,
}) => {
  for (const [width, px] of [
    [744, 44],
    [1024, 40],
  ] as const) {
    await open(page, LIST_PAGE, width, 900, "tools:!true");
    const seen = await page
      .locator('[data-slot="query-row"]')
      .first()
      .evaluate((row) =>
        [
          row.querySelector('[data-slot="search-field"] > div'),
          ...row.querySelectorAll(
            '[data-testid="list-query-sort"], [data-testid="toolbar-overflow"]',
          ),
        ]
          .map((el) => el?.getBoundingClientRect().height ?? 0)
          .filter((h) => h > 0),
      );
    expect(seen.length).toBeGreaterThan(2);
    expect(new Set(seen)).toEqual(new Set([px]));
  }
});

test.describe("touch", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("with a finger a tool is at least 44px high at every width", async ({
    page,
  }) => {
    for (const width of [744, 1180]) {
      await open(page, PLAIN, width);
      const seen = await heights(page);
      expect(seen.length).toBeGreaterThan(1);
      expect(Math.min(...seen)).toBeGreaterThanOrEqual(44);
    }
  });
});
