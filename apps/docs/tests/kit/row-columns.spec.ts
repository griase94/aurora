/**
 * The columns of one list, measured: whatever a row holds, its parts stand
 * where the other rows of the list have them.
 *
 * - From 30rem, once one row has an action cell (a chevron, a kebab), every
 *   row keeps that column free and is as tall as the others.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const ROW = "components-data-display-entityrow";
const QUERY = "components-data-display-list-query-queryrow";

interface Row {
  title: string;
  height: number;
  /** The name and its facts take one line each. */
  oneLine: boolean;
  /** The name's first line. */
  name: { top: number; bottom: number };
  /** The amount: the trail's last part, unless that is a pill. */
  amount: Box | null;
  /** The status: the part before the amount, or a pill at the end. */
  status: Box | null;
  start: number;
}

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

async function open(page: Page, id: string, width: number, text = 100) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  await page.locator('[data-slot="entity-row"]').first().waitFor();
  if (text !== 100) {
    await page.evaluate((t) => {
      document.documentElement.style.fontSize = `${t}%`;
    }, text);
  }
  await settled(page);
}

/** Every list has decided, with the fonts it shows. */
async function settled(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("[data-row-fit]").first()).toBeAttached();
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
}

function measure(list: Locator): Promise<Row[]> {
  return list.evaluate((el) => {
    const rem = Number.parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    );
    const box = (part: Element) => {
      const { top, bottom, left, right } = part.getBoundingClientRect();
      return { top, bottom, left, right };
    };
    return [
      ...el.querySelectorAll<HTMLElement>('[data-slot="entity-row"]'),
    ].map((row) => {
      const slot = (s: string) =>
        row.querySelector<HTMLElement>(`[data-slot="entity-row-${s}"]`);
      const name = slot("title")!.firstElementChild!;
      const range = document.createRange();
      range.selectNodeContents(name);
      const line = range.getClientRects()[0]!;
      const meta = slot("meta");
      const parts = [...(slot("trail")?.children ?? [])];
      const last = parts.at(-1);
      const pill = last?.matches(
        '[data-slot="status-pill"], [data-slot="badge"]',
      );
      const amount = pill ? undefined : last;
      const status = pill ? last : parts.at(-2);
      return {
        title: name.textContent!.trim(),
        height: row.getBoundingClientRect().height,
        oneLine:
          slot("title")!.getBoundingClientRect().height < 2 * rem &&
          (meta?.getBoundingClientRect().height ?? 0) < 2 * rem,
        name: { top: line.top, bottom: line.bottom },
        amount: amount ? box(amount) : null,
        status: status ? box(status) : null,
        start: slot("title")!.getBoundingClientRect().left,
      };
    });
  });
}

/** How far apart the values stand. */
const spread = (values: number[]) =>
  values.length ? Math.max(...values) - Math.min(...values) : 0;
const amountEnds = (rows: Row[]) =>
  rows.flatMap((r) => (r.amount ? [r.amount.right] : []));
const oneLineHeights = (rows: Row[]) =>
  rows.filter((r) => r.oneLine).map((r) => r.height);

for (const width of [768, 1440, 3440]) {
  test(`a row without an action keeps its column free at ${width}`, async ({
    page,
  }) => {
    await open(page, `${ROW}--states`, width);
    const rows = await measure(page.locator('[data-slot="entity-list"]'));
    // One row of the story has neither a link nor a menu.
    expect(amountEnds(rows)).toHaveLength(5);
    expect(spread(amountEnds(rows))).toBeLessThan(0.5);
    expect(oneLineHeights(rows).length).toBeGreaterThan(3);
    expect(spread(oneLineHeights(rows))).toBeLessThan(0.5);
  });
}

test("a list none of whose rows has an action keeps nothing free", async ({
  page,
}) => {
  await open(page, `${ROW}--states`, 1440);
  const list = page.locator('[data-slot="entity-list"]');
  await list.evaluate((el) => {
    for (const act of el.querySelectorAll('[data-slot="entity-row-act"]')) {
      act.remove();
    }
  });
  const gaps = await list
    .locator('[data-slot="entity-row-grid"]')
    .evaluateAll((grids) =>
      grids.flatMap((grid) => {
        const trail = grid.querySelector('[data-slot="entity-row-trail"]');
        return trail
          ? [
              grid.getBoundingClientRect().right -
                Number.parseFloat(getComputedStyle(grid).paddingInlineEnd) -
                trail.getBoundingClientRect().right,
            ]
          : [];
      }),
    );
  expect(gaps).toHaveLength(5);
  for (const gap of gaps) expect(Math.abs(gap)).toBeLessThan(0.5);
});

test("months that share one host share the action's column", async ({
  page,
}) => {
  await open(page, `${ROW}--states`, 1440);
  // Two months without a list around them, one of them without any action, in
  // the host as row-fit.ts marks it.
  await page.locator('[data-slot="entity-list"]').evaluate((list) => {
    const rows = [...list.querySelectorAll('[data-slot="entity-row"]')];
    const host = document.createElement("div");
    host.id = "months";
    host.setAttribute("data-row-act", "");
    for (const group of [rows.slice(0, 2), rows.slice(4, 5)]) {
      const month = document.createElement("section");
      month.setAttribute("data-month-group", "");
      const box = document.createElement("div");
      box.setAttribute("data-ledger", "");
      box.append(...group);
      month.append(box);
      host.append(month);
    }
    list.replaceWith(host);
  });
  const rows = await measure(page.locator("#months"));
  expect(rows).toHaveLength(3);
  expect(spread(amountEnds(rows))).toBeLessThan(0.5);
});

test("selection mode does not shrink the rows", async ({ page }) => {
  const heights: number[][] = [];
  for (const story of ["playground", "selection"]) {
    await open(page, `${QUERY}--${story}`, 1440);
    const rows = await measure(page.getByTestId("demo-list"));
    heights.push(oneLineHeights(rows));
  }
  expect(heights[0]!.length).toBeGreaterThan(1);
  expect(heights[1]!.length).toBeGreaterThan(1);
  expect(spread(heights.flat())).toBeLessThan(0.5);
});
