/**
 * The columns of one list, measured: whatever a row holds, its parts stand
 * where the other rows of the list have them.
 *
 * - From 30rem, once one row has an action cell (a chevron, a kebab), every
 *   row keeps that column free and is as tall as the others.
 * - From 30rem the amounts end on one edge and the statuses start on one,
 *   without a width from the app.
 * - From 30rem the letters of a row stand 12px from its upper and lower edge,
 *   status and amount stand on the name's line, and the arrow's tip on the
 *   card's text edge.
 * - On a phone an amount stands beside the name's first line, also where the
 *   name begins with a word too long for the room: it is hyphenated.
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
const statusStarts = (rows: Row[]) =>
  rows.flatMap((r) => (r.status ? [r.status.left] : []));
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

test("entering selection mode moves no column", async ({ page }) => {
  await open(page, `${QUERY}--playground`, 1440);
  const list = page.getByTestId("demo-list");
  const before = await measure(list);
  // What the mode does to a row: the link's chevron goes, a box leads it.
  await list.evaluate((el) => {
    for (const grid of el.querySelectorAll('[data-slot="entity-row-grid"]')) {
      grid.querySelector('[data-slot="entity-row-act"]')!.remove();
      const lead = document.createElement("div");
      lead.setAttribute("data-slot", "entity-row-lead");
      const box = document.createElement("input");
      box.type = "checkbox";
      lead.append(box);
      grid.prepend(lead);
    }
  });
  // At once, and still once the list has decided again.
  for (const wait of [0, 400]) {
    await page.waitForTimeout(wait);
    const after = await measure(list);
    expect(spread(statusStarts([...before, ...after]))).toBeLessThan(0.5);
    expect(
      spread([...oneLineHeights(before), ...oneLineHeights(after)]),
    ).toBeLessThan(0.5);
  }
});

for (const width of [768, 1440, 3440]) {
  test(`statuses start and amounts end on one edge at ${width}`, async ({
    page,
  }) => {
    // The open pill of the one story is narrower, the amounts of the other
    // have two to five figures.
    await open(page, `${ROW}--states`, width);
    const states = await measure(page.locator('[data-slot="entity-list"]'));
    expect(statusStarts(states)).toHaveLength(5);
    expect(spread(statusStarts(states))).toBeLessThan(0.5);
    expect(spread(amountEnds(states))).toBeLessThan(0.5);

    await open(page, `${QUERY}--many`, width);
    const many = await measure(page.getByTestId("demo-list"));
    expect(statusStarts(many).length).toBeGreaterThan(3);
    expect(spread(statusStarts(many))).toBeLessThan(0.5);
    expect(spread(amountEnds(many))).toBeLessThan(0.5);
    for (const row of many) {
      expect(row.status!.right).toBeLessThan(row.amount!.left);
    }
  });
}

test("a list with only a status starts its pills on one edge", async ({
  page,
}) => {
  await open(page, `${QUERY}--playground`, 1440);
  const rows = await measure(page.getByTestId("demo-list"));
  expect(amountEnds(rows)).toEqual([]);
  expect(statusStarts(rows).length).toBeGreaterThan(3);
  expect(spread(statusStarts(rows))).toBeLessThan(0.5);
});

/** Changes the third to fifth row of the story: what a list may mix. */
async function mix(page: Page) {
  const list = page.locator('[data-slot="entity-list"]');
  await list.evaluate((el) => {
    const trails = [...el.querySelectorAll('[data-slot="entity-row-trail"]')];
    trails[1]!.lastElementChild!.remove();
    trails[2]!.firstElementChild!.remove();
    trails[3]!.lastElementChild!.textContent = "€12,480.00";
  });
  // A change in the rows is decided again once they have settled.
  const column = () =>
    list.evaluate((el) =>
      Number.parseFloat(
        (el as HTMLElement).style.getPropertyValue("--row-trail-amount"),
      ),
    );
  await expect.poll(column).toBeGreaterThan(5);
  await settled(page);
  return list;
}

test("a row with only a status or only an amount keeps it in its column", async ({
  page,
}) => {
  await open(page, `${ROW}--states`, 1440);
  const rows = await measure(await mix(page));
  expect(rows.map((r) => [!!r.status, !!r.amount])).toEqual([
    [true, true],
    [true, false],
    [false, true],
    [true, true],
    [true, true],
    [false, false],
  ]);
  expect(spread(statusStarts(rows))).toBeLessThan(0.5);
  expect(spread(amountEnds(rows))).toBeLessThan(0.5);
});

test("right to left the same edges hold, mirrored", async ({ page }) => {
  await open(page, `${ROW}--states`, 1440);
  const list = await mix(page);
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
  });
  await settled(page);
  const rows = await measure(list);
  const starts = rows.flatMap((r) => (r.status ? [r.status.right] : []));
  const ends = rows.flatMap((r) => (r.amount ? [r.amount.left] : []));
  expect(spread(starts)).toBeLessThan(0.5);
  expect(spread(ends)).toBeLessThan(0.5);
  expect(Math.max(...ends)).toBeLessThan(Math.min(...starts));
});

test("text at 200 % keeps the edges", async ({ page }) => {
  await open(page, `${ROW}--states`, 1440);
  const list = page.locator('[data-slot="entity-list"]');
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  // Another width, so that the list decides again at this text size.
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.waitForTimeout(400);
  await settled(page);
  const rows = await measure(list);
  expect(spread(statusStarts(rows))).toBeLessThan(0.5);
  expect(spread(amountEnds(rows))).toBeLessThan(0.5);
});

for (const width of [768, 1440]) {
  test(`one very long status widens its own row only at ${width}`, async ({
    page,
  }) => {
    await open(page, `${ROW}--states`, width);
    const list = page.locator('[data-slot="entity-list"]');
    const before = await measure(list);
    await list
      .locator('[data-slot="entity-row-trail"] [data-slot="status-pill-label"]')
      .first()
      .evaluate((label) => {
        label.textContent =
          "Waiting for the approval of the second signatory of the board";
      });
    // The list decides again once the rows have settled.
    await page.waitForTimeout(400);
    await settled(page);
    const [long, ...others] = await measure(list);
    expect(spread(statusStarts(others))).toBeLessThan(0.5);
    expect(
      Math.abs(statusStarts(others)[0]! - before[0]!.status!.left),
    ).toBeLessThan(0.5);
    expect(spread(amountEnds([long!, ...others]))).toBeLessThan(0.5);
    expect(long!.status!.left).toBeLessThan(others[0]!.status!.left);
    expect(long!.status!.right).toBeLessThan(long!.amount!.left);
    expect(
      await list.evaluate(
        (el) =>
          [
            ...el.querySelectorAll<HTMLElement>(
              '[data-slot="entity-row-trail"] *',
            ),
          ]
            .filter((part) => part.scrollWidth > part.clientWidth + 1)
            .filter((part) => getComputedStyle(part).display !== "inline")
            .length,
      ),
    ).toBe(0);
  });
}

test("a trail the app lays out itself keeps its layout", async ({ page }) => {
  await open(page, `${ROW}--states`, 1440);
  const list = page.locator('[data-slot="entity-list"]');
  await expect(list).toHaveAttribute("data-row-trail", "both");
  await list
    .locator('[data-slot="entity-row-trail"]')
    .first()
    .evaluate((trail) => {
      (trail as HTMLElement).style.flexDirection = "row-reverse";
      trail.append(document.createComment("changed"));
    });
  await expect(list).not.toHaveAttribute("data-row-trail");
});

/** The rows whose amount is not level with the name's first line. */
const dropped = (rows: Row[]) =>
  rows
    .filter(
      ({ amount, name }) =>
        amount &&
        Math.abs(
          (amount.top + amount.bottom) / 2 - (name.top + name.bottom) / 2,
        ) >= 3,
    )
    .map((r) => r.title);

/** Whether this browser has a dictionary to hyphenate `lang` with. */
const hyphenates = (page: Page, lang: string) =>
  page.evaluate((l) => {
    const box = document.createElement("div");
    box.lang = l;
    box.style.cssText = "position:absolute;width:6rem;hyphens:auto";
    box.textContent = "Telecommunications";
    document.body.append(box);
    const whole = document.createRange();
    whole.selectNodeContents(box);
    const lines = whole.getClientRects().length;
    box.remove();
    return lines > 1;
  }, lang);

/** The list's rows, `width` wide whatever the page around them leaves. */
async function phoneList(page: Page, width: number, lang: string) {
  await open(page, `${ROW}--phone-real-lengths`, 390);
  const list = page.getByTestId(`real-${lang}-compact`);
  await list.evaluate((el, w) => {
    const frame = el.parentElement!;
    frame.style.width = `${w}px`;
    frame.style.maxWidth = "none";
  }, width);
  await settled(page);
  return list;
}

// 358px is the list on a phone of 390; 320px is a list from edge to edge on
// the smallest one. Under 20rem a row has the regular layout, which has no
// amount beside the name (phone-row.spec.ts).
for (const { width, langs } of [
  { width: 358, langs: ["de", "en"] },
  { width: 320, langs: ["de", "en"] },
  { width: 440, langs: ["de", "en"] },
]) {
  test(`an amount stays on the name's first line in a row of ${width}px`, async ({
    page,
  }) => {
    let checked = 0;
    for (const lang of langs) {
      const list = await phoneList(page, width, lang);
      // Without one a long word stays whole and may send the amount down
      // (the test below): Chromium has none for English on some systems.
      if (!(await hyphenates(page, lang))) continue;
      const rows = await measure(list);
      expect(rows).toHaveLength(8);
      expect(dropped(rows), lang).toEqual([]);
      expect(spread(amountEnds(rows))).toBeLessThan(0.5);
      checked++;
    }
    test.skip(checked === 0, "this browser hyphenates none of the languages");
  });
}

for (const width of [358, 320, 288]) {
  test(`without a dictionary nothing is cut or overflows in a row of ${width}px`, async ({
    page,
  }) => {
    const list = await phoneList(page, width, "de");
    // A language no browser hyphenates.
    await list.evaluate((el) => el.setAttribute("lang", "zxx"));
    await settled(page);
    const faults = await list
      .locator('[data-slot="entity-row"]')
      .evaluateAll((rows) =>
        rows.flatMap((row) => {
          const grid = row.querySelector('[data-slot="entity-row-grid"]')!;
          const edge =
            grid.getBoundingClientRect().right -
            Number.parseFloat(getComputedStyle(grid).paddingInlineEnd);
          const lines = (el: Element) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return [...range.getClientRects()];
          };
          const name = row.querySelector('[data-slot="entity-row-title"] > *')!;
          const amount = row.querySelector(
            '[data-slot="entity-row-trail"] > :last-child',
          )!;
          const out = [...lines(name), ...lines(amount)].some(
            (r) => r.right > edge + 1,
          );
          const over = lines(name).some((a) =>
            lines(amount).some(
              (b) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3,
            ),
          );
          return out || over ? [name.textContent!.trim()] : [];
        }),
      );
    expect(faults).toEqual([]);
  });
}

test("a list inside another one has its own trail", async ({ page }) => {
  await open(page, `${ROW}--states`, 1440);
  const list = page.locator('[data-slot="entity-list"]');
  // The hosts as row-fit.ts marks them: an outer list with columns, an inner
  // one that decided against them, then one with only a status.
  const inner = await list.evaluate((el) => {
    const outer = document.createElement("div");
    outer.setAttribute("data-row-fit", "");
    outer.setAttribute("data-row-trail", "both");
    outer.style.setProperty("--row-trail-status", "6rem");
    outer.style.setProperty("--row-trail-amount", "9rem");
    el.replaceWith(outer);
    outer.append(el);
    const trail = el.querySelector('[data-slot="entity-row-trail"]')!;
    el.removeAttribute("data-row-trail");
    const own = getComputedStyle(trail).display;
    el.setAttribute("data-row-trail", "status");
    (el as HTMLElement).style.setProperty("--row-trail-status", "6rem");
    trail.lastElementChild!.remove();
    return {
      own,
      status: trail.getBoundingClientRect().width,
      rem: Number.parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      ),
    };
  });
  expect(inner.own).toBe("flex");
  expect(Math.abs(inner.status - 6 * inner.rem)).toBeLessThan(0.5);
});

test("a list inside another one has its own action's column", async ({
  page,
}) => {
  await open(page, `${ROW}--states`, 1440);
  const list = page.locator('[data-slot="entity-list"]');
  const free = await list.evaluate((el) => {
    // The outer list's rows have actions, the inner one's have none.
    const inner = el.cloneNode(true) as HTMLElement;
    const acts = [...inner.querySelectorAll('[data-slot="entity-row-act"]')];
    for (const act of acts) act.remove();
    inner.removeAttribute("data-row-acted");
    el.querySelector('[role="list"]')!.append(inner);
    const grids = inner.querySelectorAll('[data-slot="entity-row-grid"]');
    const column = () => {
      const { display, width } = getComputedStyle(grids[0]!, "::after");
      return display === "none" ? 0 : Number.parseFloat(width);
    };
    const alone = column();
    // A box whose lists share their columns hands the outer one's on.
    const shared = ["data-row-fit-host", "data-ledger"].map((mark) => {
      const box = document.createElement("div");
      box.setAttribute(mark, "");
      inner.replaceWith(box);
      box.append(inner);
      const width = column();
      box.replaceWith(inner);
      return width;
    });
    grids[1]!.append(acts[0]!);
    return { alone, shared, own: column() };
  });
  expect(free).toEqual({ alone: 0, shared: [40, 40], own: 40 });
});

// While a list is measured its rows stand without the last decision, a changed
// one on a single line: the list is shorter for a moment, and a page at its end
// would be moved up by that and stay there.
for (const [head, why] of [
  [true, "with its column head"],
  [false, "without a column head"],
] as const)
  test(`a list scrolled to its end stays there while it is measured, ${why}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto(
      storyUrl("components-data-display-entitylist--column-header"),
      { waitUntil: "load" },
    );
    await page.evaluate(() => document.fonts.ready);
    const scroller = page.getByTestId("entity-list-header-scroller");
    const list = scroller.locator('[data-slot="entity-list"]').first();
    await expect(list).toHaveAttribute("data-row-band", "on");
    await list.evaluate((el, keep) => {
      if (!keep) el.querySelector("[data-row-head]")!.remove();
      // Too long for the band, so the rows stay stacked.
      for (const fact of el.querySelectorAll<HTMLElement>(
        '[data-slot="entity-row"] [data-slot="entity-row-meta"] > .truncate',
      )) {
        fact.classList.remove("truncate");
        fact.textContent = "Garden, tools and everything around them ".repeat(
          5,
        );
      }
    }, head);
    await expect(list).toHaveAttribute("data-row-band", "off");

    const { from, to, runs } = await scroller.evaluate(async (box) => {
      const el = box.querySelector<HTMLElement>('[data-row-band="off"]')!;
      // Chromium's scroll anchoring would hide the fault; Safari has none.
      (box as HTMLElement).style.overflowAnchor = "none";
      box.scrollTop = box.scrollHeight;
      const from = box.scrollTop;
      const facts = [
        ...el.querySelectorAll('[data-slot="entity-row-meta"] > *'),
      ].filter((f) => f.textContent!.startsWith("Garden"));
      performance.clearMeasures("row-fit");
      // The same length in every row: only the measuring can move anything.
      for (const fact of facts) {
        fact.textContent = "Garden, tools, and everything around them".repeat(
          5,
        );
      }
      while (!performance.getEntriesByName("row-fit").length)
        await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const runs = performance.getEntriesByName("row-fit").length;
      return { from, to: box.scrollTop, runs };
    });
    expect(runs, "the list was measured again").toBeGreaterThan(0);
    expect(from, "the story scrolls").toBeGreaterThan(100);
    expect(Math.abs(to - from)).toBeLessThanOrEqual(1);
    await expect(list).toHaveAttribute("data-row-band", "off");
    expect(await list.evaluate((el) => el.style.minHeight)).toBe("");
  });

// A search, a page or selection mode may replace every row: the list then
// decides as if for the first time, though the reader has scrolled it already.
test("a list whose every row is replaced stays where it was scrolled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto(storyUrl(`${QUERY}--many`), { waitUntil: "load" });
  await settled(page);
  const list = page.getByTestId("demo-list");
  // From one search to another, so that nothing but the rows changes.
  await page
    .getByTestId("list-query-search")
    .evaluate((field: HTMLInputElement) => {
      field.value = "Material";
      field.dispatchEvent(new InputEvent("input", { bubbles: true }));
    });
  await expect(
    list.locator('[data-slot="entity-row"]', { hasNotText: "Material" }),
  ).toHaveCount(0);
  await page.waitForTimeout(400);
  await settled(page);
  const seen = await list.evaluate(async (el) => {
    const box = document.scrollingElement!;
    // Chromium's scroll anchoring would hide the fault; Safari has none.
    document.documentElement.style.overflowAnchor = "none";
    document.body.style.overflowAnchor = "none";
    box.scrollTop = box.scrollHeight;
    const from = box.scrollTop;
    const old = [...el.querySelectorAll('[data-slot="entity-row"]')];
    performance.clearMeasures("row-fit");
    const search = document.querySelector<HTMLInputElement>(
      '[data-testid="list-query-search"]',
    )!;
    search.value = "Fahrt";
    search.dispatchEvent(new InputEvent("input", { bubbles: true }));
    while (!performance.getEntriesByName("row-fit").length)
      await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return {
      from,
      to: box.scrollTop,
      // The page may be shorter now: then its end is the place.
      end: box.scrollHeight - box.clientHeight,
      rows: el.querySelectorAll('[data-slot="entity-row"]').length,
      kept: old.filter((row) => row.isConnected).length,
    };
  });
  expect(seen.rows, "the search has rows").toBeGreaterThan(3);
  expect(seen.kept, "every row is a new one").toBe(0);
  expect(seen.from, "the story scrolls").toBeGreaterThan(100);
  expect(Math.abs(seen.to - Math.min(seen.from, seen.end))).toBeLessThanOrEqual(
    1,
  );
});

interface Space {
  height: number;
  /** The name's first line of letters below the row's upper edge. */
  above: number;
  /** The name's or the facts' last line above the row's lower edge. */
  below: number;
  lines: number;
  /** How far under the name's middle the status and the amount stand. */
  trail: number[];
  /** The middle of what stands in the action's column, from the row's. */
  action: number | null;
  /** From the arrow's tip, or the menu's dots, out to the edge of the card's text. */
  tip: number | null;
}

/** The room in the rows of a list, by their letters and not by their boxes. */
const space = (list: Locator): Promise<Space[]> =>
  list
    .locator(
      ':is([data-slot="entity-row"], [data-slot="skeleton-row"]) > [data-slot="entity-row-grid"]',
    )
    .evaluateAll((grids) =>
      grids.map((grid) => {
        const box = grid.getBoundingClientRect();
        const style = getComputedStyle(grid);
        const rtl = style.direction === "rtl";
        const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
        const letters = (el: Element) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return [...range.getClientRects()].filter((r) => r.width > 2);
        };
        const slot = (s: string) =>
          grid.querySelector(`[data-slot="entity-row-${s}"]`);
        const name = letters(slot("title")!.firstElementChild!);
        const facts = [...(slot("meta")?.children ?? [])].flatMap(letters);
        const all = [...name, ...facts];
        const act = slot("act")?.firstElementChild?.getBoundingClientRect();
        // The drawing's box is the path without its stroke; the round tip
        // reaches half a stroke of 2/24 of the glyph further.
        const svg = slot("act")?.querySelector("svg");
        const path = svg
          ?.querySelector("path, circle")
          ?.getBoundingClientRect();
        const pad = Number.parseFloat(style.paddingInlineEnd);
        const stroke = svg
          ? (svg.getBoundingClientRect().width / 48) *
            Number.parseFloat(getComputedStyle(svg).strokeWidth)
          : 0;
        return {
          height: box.height,
          above: name.length ? name[0]!.top - box.top : 0,
          below: all.length
            ? box.bottom - Math.max(...all.map((r) => r.bottom))
            : 0,
          // Letters of two sizes on one line start a pixel or two apart.
          lines: all
            .map((r) => r.top)
            .sort((a, b) => a - b)
            .filter((top, i, tops) => i === 0 || top - tops[i - 1]! > 8).length,
          trail: name.length
            ? [...(slot("trail")?.children ?? [])].map(
                (part) =>
                  middle(part.getBoundingClientRect()) - middle(name[0]!),
              )
            : [],
          action: act?.height ? middle(act) - middle(box) : null,
          tip: path?.width
            ? (rtl ? path.left - box.left : box.right - path.right) -
              pad -
              stroke
            : null,
        };
      }),
    );

/** The list in a column of 44rem, where its rows stand on two lines. */
async function stacked(page: Page, width: number) {
  await open(page, `${ROW}--states`, width);
  const list = page.locator('[data-slot="entity-list"]');
  await list.evaluate((el) => {
    el.parentElement!.style.width = "44rem";
  });
  await expect(list).toHaveAttribute("data-row-band", "off");
  await settled(page);
  return list;
}

/** What an app sets to keep the look the rows had before. */
const KEPT =
  "--au-row-air: 0px; --au-row-trail-shift: calc(1.25rem + var(--au-row-air, 0.1875rem) - 50%); --au-row-arrow-out: 0px;";

for (const width of [744, 1024, 1440]) {
  test(`rows of two and three lines have 12px above and below at ${width}`, async ({
    page,
  }) => {
    const rows = await space(await stacked(page, width));
    expect(rows).toHaveLength(6);
    for (const row of rows) {
      expect(Math.abs(row.above - 12)).toBeLessThanOrEqual(0.6);
      expect(Math.abs(row.below - 12)).toBeLessThanOrEqual(0.6);
      // The action keeps to the middle of the first two lines.
      if (row.lines === 2 && row.action !== null)
        expect(Math.abs(row.action)).toBeLessThan(1);
      for (const under of row.trail) expect(Math.abs(under)).toBeLessThan(1);
    }
    expect(rows.at(-1)!.lines).toBe(3);
    expect(rows.at(-1)!.height).toBeGreaterThan(rows[0]!.height + 15);
  });
}

test("a row of one line stays 56px and in its middle, in both lists", async ({
  page,
}) => {
  await open(page, `${ROW}--states`, 1440);
  const band = await space(page.locator('[data-slot="entity-list"]'));
  const list = await stacked(page, 1440);
  await list.evaluate((el) => {
    el.querySelector('[data-slot="entity-row-meta"]')!.remove();
  });
  const [alone] = await space(list);
  for (const row of [...band, alone!]) {
    expect(row.lines).toBe(1);
    expect(Math.abs(row.height - 56)).toBeLessThan(0.5);
    expect(Math.abs(row.above - row.below)).toBeLessThanOrEqual(1);
    if (row.action !== null) expect(Math.abs(row.action)).toBeLessThan(0.5);
    for (const under of row.trail) expect(Math.abs(under)).toBeLessThan(1);
  }
});

for (const width of [744, 1440]) {
  for (const dir of ["ltr", "rtl"]) {
    test(`the arrow's tip ends on the card's text edge at ${width}, ${dir}`, async ({
      page,
    }) => {
      await open(page, `${QUERY}--many`, width);
      const list = page.getByTestId("demo-list");
      await page.evaluate((d) => {
        document.documentElement.dir = d;
      }, dir);
      await settled(page);
      const tips = (await space(list)).flatMap((r) => r.tip ?? []);
      expect(tips.length).toBeGreaterThan(3);
      for (const tip of tips) expect(Math.abs(tip)).toBeLessThan(0.5);
      // The arrow alone went out: the amounts keep the distance they had.
      const before = await measure(list);
      await page.evaluate(() => {
        document.documentElement.style.setProperty("--au-row-arrow-out", "0px");
      });
      const kept = (await space(list)).flatMap((r) => r.tip ?? []);
      expect(kept[0]).toBeCloseTo(width < 768 ? 11.33 : 9.33, 0);
      expect(amountEnds(await measure(list))).toEqual(amountEnds(before));
    });
  }
}

for (const { width, touch } of [
  { width: 744, touch: true },
  { width: 1024, touch: true },
  { width: 1440, touch: false },
]) {
  test.describe(`at ${width}${touch ? " under a finger" : ""}`, () => {
    test.use({ hasTouch: touch });
    for (const dir of ["ltr", "rtl"]) {
      test(`arrows and menus of one list end on one edge, ${dir}`, async ({
        page,
      }) => {
        const list = await stacked(page, width);
        await page.evaluate((d) => {
          document.documentElement.dir = d;
        }, dir);
        await settled(page);
        const tips = (await space(list)).flatMap((r) => r.tip ?? []);
        expect(tips).toHaveLength(5);
        for (const tip of tips) expect(Math.abs(tip)).toBeLessThan(0.5);
        const menu = await list
          .locator('[data-slot="row-actions-trigger"]')
          .evaluate((el) => {
            const row = el.closest('[data-slot="entity-row"]')!;
            const a = el.getBoundingClientRect();
            const b = row.getBoundingClientRect();
            return {
              size: Math.min(a.width, a.height),
              // The room of the focus ring stays inside the row.
              room: Math.min(a.left - b.left, b.right - a.right),
              scrolls:
                document.documentElement.scrollWidth >
                document.documentElement.clientWidth,
            };
          });
        expect(menu.size).toBeGreaterThanOrEqual(touch ? 44 : 40);
        expect(menu.room).toBeGreaterThanOrEqual(3.9);
        expect(menu.scrolls).toBe(false);
      });
    }
  });
}

test("in a card with 16px at the side nothing leaves the row", async ({
  page,
}) => {
  const list = await stacked(page, 744);
  const amounts = amountEnds(await measure(list));
  await list.evaluate((el) => {
    (el as HTMLElement).style.setProperty("--card-pad", "1rem");
  });
  await settled(page);
  expect(spread(amountEnds(await measure(list)))).toBeLessThan(0.5);
  expect(amounts).toHaveLength(5);
  const out = await list
    .locator('[data-slot="entity-row-chevron"], .row-menu-trigger')
    .evaluateAll((cells) =>
      cells.map(
        (cell) =>
          cell.getBoundingClientRect().right -
          cell.closest('[data-slot="entity-row"]')!.getBoundingClientRect()
            .right,
      ),
    );
  expect(out).toHaveLength(5);
  for (const past of out) expect(past).toBeLessThanOrEqual(-3.9);
});

for (const width of [744, 1440]) {
  test(`a row whose facts write nothing stands on one line at ${width}`, async ({
    page,
  }) => {
    const list = await stacked(page, width);
    // One row without a meta, one with an empty one, as Svelte leaves it.
    await list.evaluate((el) => {
      const metas = el.querySelectorAll('[data-slot="entity-row-meta"]');
      metas[0]!.remove();
      metas[1]!.replaceChildren(document.createComment(""));
    });
    await settled(page);
    for (const row of (await space(list)).slice(0, 2)) {
      expect(Math.abs(row.above - row.below)).toBeLessThanOrEqual(1);
      expect(Math.abs(row.height - (width < 768 ? 60 : 56))).toBeLessThan(0.5);
      expect(Math.abs(row.action!)).toBeLessThan(0.5);
      expect(row.trail).toHaveLength(2);
      for (const under of row.trail) expect(Math.abs(under)).toBeLessThan(1);
    }
  });
}

test("an app's own row keeps a second line of another name", async ({
  page,
}) => {
  const list = await stacked(page, 1440);
  const gap = await list.evaluate((el) => {
    const row = el.querySelector<HTMLElement>('[data-slot="entity-row"]')!;
    row.dataset.slot = "own-row";
    const meta = row.querySelector<HTMLElement>(
      '[data-slot="entity-row-meta"]',
    )!;
    meta.removeAttribute("data-slot");
    meta.style.gridArea = "meta";
    return (
      row.getBoundingClientRect().bottom - meta.getBoundingClientRect().bottom
    );
  });
  expect(gap).toBeGreaterThan(7);
});

/** Sets the arguments of the story on the page. */
const args = (page: Page, storyId: string, updatedArgs: object) =>
  page.evaluate(
    (event) => {
      (
        window as unknown as {
          __STORYBOOK_ADDONS_CHANNEL__: {
            emit: (name: string, event: object) => void;
          };
        }
      ).__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", event);
    },
    { storyId, updatedArgs },
  );

test("a list that has loaded does not jump, and loads again as high", async ({
  page,
}) => {
  const id = "components-data-display-entitylist--playground";
  await open(page, id, 1440);
  const rows = page.locator('[data-slot="entity-row"]');
  const bones = page.locator('[data-slot="skeleton-row"]');
  const height = (at: Locator) =>
    at.first().evaluate((el) => el.getBoundingClientRect().height);
  await args(page, id, { loading: true });
  await bones.first().waitFor();
  const loading = await height(bones);
  await args(page, id, { loading: false });
  await rows.first().waitFor();
  await settled(page);
  expect(Math.abs((await height(rows)) - loading)).toBeLessThan(0.6);

  // The same list where its rows need two lines.
  const list = page.locator('[data-slot="entity-list"]');
  await expect(list).toHaveAttribute("data-row-band", "on");
  await list.evaluate((el) => el.setAttribute("data-row-band", "off"));
  const two = await height(rows);
  expect(two).toBeGreaterThan(loading + 4);
  await args(page, id, { loading: true });
  await bones.first().waitFor();
  expect(Math.abs((await height(bones)) - two)).toBeLessThan(0.6);
});

test("on a phone the three settings change nothing", async ({ page }) => {
  await open(page, `${ROW}--states`, 390);
  const list = page.locator('[data-slot="entity-list"]');
  const now = await space(list);
  const parts = await measure(list);
  await page.addStyleTag({ content: `:root { ${KEPT} }` });
  expect(await space(list)).toEqual(now);
  expect(await measure(list)).toEqual(parts);
  expect(now[0]!.above).toBeCloseTo(13, 0);
});

test("the look before can be kept, alone and with a list's own trail", async ({
  page,
}) => {
  const list = await stacked(page, 1440);
  // One row without facts, the last with a name on two lines.
  await list.evaluate((el) => {
    el.querySelectorAll('[data-slot="entity-row-meta"]')[4]!.remove();
  });
  await settled(page);
  const now = await space(list);
  // The recipe that keeps the trails from before the shared columns.
  await page.addStyleTag({
    content: `@layer aurora.components { [data-row-trail][data-row-trail] { --_row-trail-cols: auto; --_row-trail-before: auto; --_row-trail-last: end; --_row-trail-pill: -2; --_row-trail-pill-2: -3; --_row-trail-pill-3: -4; } }`,
  });
  const own = await space(list);
  expect(own.map((r) => r.height)).toEqual(now.map((r) => r.height));
  for (const under of own.flatMap((r) => r.trail))
    expect(Math.abs(under)).toBeLessThan(1);
  await page.addStyleTag({
    content: `@layer aurora.components { :root { ${KEPT} } [data-slot="entity-row-grid"][data-slot] { grid-template-rows: none; --_row-side: initial; --_row-side-y: initial; } }`,
  });
  for (const [i, row] of (await space(list)).entries()) {
    expect(row.above).toBeCloseTo(9, 0);
    if (row.lines === 1) {
      expect(row.below).toBeCloseTo(28, 0);
      expect(row.height).toBeCloseTo(now[i]!.height, 0);
      continue;
    }
    expect(row.below).toBeLessThan(10.5);
    expect(row.height).toBeLessThan(now[i]!.height - 4);
    // Between the name and the facts.
    for (const under of row.trail) expect(under).toBeGreaterThan(7);
  }
});
