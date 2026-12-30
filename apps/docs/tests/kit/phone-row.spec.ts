/**
 * EntityRow's phone layouts, measured (styles/row-phone.css): `compact` stands
 * the amount at the end of the name's line and the status on the facts' line,
 * `regular` gives them a line of their own. Whatever the width or the text
 * size, nothing in a row overlaps, every amount ends on one edge, a status
 * never wraps in its pill and a name never breaks inside a short word.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

interface Row {
  title: string;
  height: number;
  /** The amount is centred on the name's first line. */
  amountOnName: boolean;
  amountRight: number;
  amountLeft: number;
  /** A row with actions ends its amounts before them. */
  kebab: boolean;
  clearOfKebab: boolean;
  overlaps: string[];
}

async function measure(page: Page, layout: string): Promise<Row[]> {
  return page.getByTestId(`phone-${layout}`).evaluate((list) =>
    [...list.querySelectorAll<HTMLElement>('[data-slot="entity-row"]')].map(
      (row) => {
        const slot = (s: string) =>
          row.querySelector<HTMLElement>(`[data-slot="entity-row-${s}"]`);
        const name = slot("title")!.firstElementChild!;
        const parts = [...slot("trail")!.children];
        const texts: [string, DOMRect[]][] = [
          ["name", [...name.getClientRects()]],
          ...[...(slot("meta")?.children ?? [])].map(
            (el, i): [string, DOMRect[]] => {
              const range = document.createRange();
              range.selectNodeContents(el);
              return [`fact ${i}`, [...range.getClientRects()]];
            },
          ),
          ...parts.map((el, i): [string, DOMRect[]] => [
            `part ${i}`,
            [el.getBoundingClientRect()],
          ]),
        ];
        const overlaps: string[] = [];
        texts.forEach(([a, as], i) => {
          for (const [b, bs] of texts.slice(i + 1)) {
            const hit = as.some((r) =>
              bs.some(
                (q) =>
                  Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 &&
                  // A pill is taller than its text line: 3px is its edge.
                  Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 3,
              ),
            );
            if (hit) overlaps.push(`${a} / ${b}`);
          }
        });
        // The amount's text, not its box: a squeezed box would hide a cut.
        const text = document.createRange();
        text.selectNodeContents(parts.at(-1)!);
        const amount = text.getBoundingClientRect();
        // The name's own lines: its box is one block, however often it wraps.
        const lines = document.createRange();
        lines.selectNodeContents(name);
        const line = lines.getClientRects()[0]!;
        return {
          title: name.textContent!.trim(),
          height: row.getBoundingClientRect().height,
          amountOnName:
            Math.abs(
              (amount.top + amount.bottom) / 2 - (line.top + line.bottom) / 2,
            ) < 3,
          amountRight: amount.right,
          amountLeft: amount.left,
          kebab: !!row.querySelector('[data-slot="entity-row-act"] button'),
          clearOfKebab:
            amount.right <=
            (row
              .querySelector('[data-slot="entity-row-act"] button')
              ?.getBoundingClientRect().left ?? Infinity),
          overlaps,
        };
      },
    ),
  );
}

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl("components-data-display-entityrow--phone-layout"), {
    waitUntil: "load",
  });
  await page.getByTestId("phone-compact").waitFor();
  await page.evaluate(() => document.fonts.ready);
}

test("a compact row carries its amount on the name's line and is shorter", async ({
  page,
}) => {
  await open(page, 390);
  const compact = await measure(page, "compact");
  const regular = await measure(page, "regular");
  expect(compact.filter((r) => !r.amountOnName)).toEqual([]);
  expect(regular.some((r) => r.amountOnName)).toBe(false);
  // Name and one meta line: about a line shorter than the regular row.
  expect(compact[0]!.height).toBeLessThan(regular[0]!.height - 15);
  // Where the amount costs the name a line, the row grows by that line at most.
  compact.forEach((r, i) => {
    expect(r.height - regular[i]!.height, r.title).toBeLessThanOrEqual(20);
  });
});

test("a row under 20rem keeps the regular layout", async ({ page }) => {
  await open(page, 320);
  const heights = async (layout: string) =>
    (await measure(page, layout)).map((r) => r.height);
  const [compact, regular] = [
    await heights("compact"),
    await heights("regular"),
  ];
  // Less than a pixel apart: the row without a meta is centred in both.
  compact.forEach((h, i) => expect(Math.abs(h - regular[i]!)).toBeLessThan(1));
});

for (const { width, text } of [
  { width: 320, text: 100 },
  { width: 360, text: 100 },
  { width: 390, text: 100 },
  { width: 390, text: 110 },
  { width: 390, text: 200 },
]) {
  test(`nothing overlaps and the amounts share an edge at ${width}, text ${text} %`, async ({
    page,
  }) => {
    await open(page, width);
    await page.evaluate((t) => {
      document.documentElement.style.fontSize = `${t}%`;
    }, text);
    for (const layout of ["compact", "regular"]) {
      const rows = await measure(page, layout);
      expect(rows.flatMap((r) => r.overlaps)).toEqual([]);
      expect(rows.every((r) => r.clearOfKebab)).toBe(true);
      // One edge for the whole list in a compact row (from 20rem); a regular
      // row with actions ends its amount before them.
      const shared = layout === "compact" && width / text >= 390 / 110;
      const edges = rows
        .filter((r) => shared || !r.kebab)
        .map((r) => r.amountRight);
      expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(1);
    }
  });
}

// The letters from which a word may be hyphenated, by the row's width: 358px
// at 390 (22rem and up), 328px at 360.
for (const { width, long } of [
  { width: 390, long: 16 },
  { width: 360, long: 13 },
]) {
  test(`content of real length at ${width}: whole words, a status on one line, no overlap`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      storyUrl("components-data-display-entityrow--phone-real-lengths"),
      { waitUntil: "load" },
    );
    await page.getByTestId("real-de-compact").waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const lang of ["de", "en"]) {
      const list = page.getByTestId(`real-${lang}-compact`);
      const pills = await list
        .locator('[data-slot="entity-row-trail"] [data-slot="status-pill"]')
        .evaluateAll((all) => all.map((p) => p.getBoundingClientRect().height));
      expect(pills).toHaveLength(7);
      for (const height of pills) expect(height).toBeLessThan(28);
      // A word on two lines: only a long one, which made room for the amount.
      const broken = await list
        .locator('[data-slot="entity-row-title"] > span:first-child')
        .evaluateAll((names) =>
          names.flatMap((name) => {
            const text = document
              .createTreeWalker(name, NodeFilter.SHOW_TEXT)
              .nextNode()!;
            const range = document.createRange();
            return [...text.textContent!.matchAll(/\S+/g)].flatMap((word) => {
              range.setStart(text, word.index);
              range.setEnd(text, word.index + word[0].length);
              const tops = new Set(
                [...range.getClientRects()].map((r) => Math.round(r.top)),
              );
              return tops.size > 1 ? [word[0]] : [];
            });
          }),
        );
      expect(broken.filter((word) => word.length < long)).toEqual([]);
      // Rows with and without a kebab end their amounts and statuses on one edge.
      const edges = await list
        .locator('[data-slot="entity-row-trail"] > *')
        .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().right));
      expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(1);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}

test("content of real length, a menu in every row: the list is shorter, and no row more than a line taller", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entityrow--phone-real-lengths"),
    { waitUntil: "load" },
  );
  await page.getByTestId("real-de-compact").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const heights = (layout: string) =>
    page
      .getByTestId(`real-de-${layout}`)
      .locator('[data-slot="entity-row"]')
      .evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height));
  const [compact, regular] = [
    await heights("compact"),
    await heights("regular"),
  ];
  const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
  expect(sum(compact)).toBeLessThan(sum(regular));
  // The amount sends the name to one more line AND the status needs its own.
  const more = compact.map((h, i) => h - regular[i]!);
  expect(Math.max(...more)).toBeLessThanOrEqual(20);
});

test("a list without any menu keeps no column free for one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entityrow--phone-no-menus"),
    { waitUntil: "load" },
  );
  const list = page.getByTestId("plain-compact");
  await list.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const gaps = await list
    .locator('[data-slot="entity-row-grid"]')
    .evaluateAll((grids) =>
      grids.map((grid) => {
        const amount = grid.querySelector(
          '[data-slot="entity-row-trail"] > :last-child',
        )!;
        return (
          grid.getBoundingClientRect().right -
          parseFloat(getComputedStyle(grid).paddingInlineEnd) -
          amount.getBoundingClientRect().right
        );
      }),
    );
  expect(gaps).toHaveLength(8);
  for (const gap of gaps) expect(Math.abs(gap)).toBeLessThan(1);
});

test("a list measures a name on one line, however its row wraps it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entityrow--phone-real-lengths"),
    { waitUntil: "load" },
  );
  const grid = page
    .getByTestId("real-de-compact")
    .locator('[data-slot="entity-row-grid"]')
    .first();
  await grid.waitFor();
  await page.evaluate(() => document.fonts.ready);
  // The state row-fit.ts reads the widths in.
  const lines = await grid.evaluate((el) => {
    const name = el.querySelector('[data-slot="entity-row-title"] > *')!;
    const count = () => {
      const range = document.createRange();
      range.selectNodeContents(name);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top)))
        .size;
    };
    const wrapped = count();
    el.setAttribute("data-row-fit-measure", "");
    const measured = count();
    el.removeAttribute("data-row-fit-measure");
    return { wrapped, measured };
  });
  expect(lines.wrapped).toBeGreaterThan(1);
  expect(lines.measured).toBe(1);
});

test("other trails: pills stay together, a lone status is no sum, a head is no action, the hairline keeps its edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entityrow--phone-other-trails"),
    { waitUntil: "load" },
  );
  await page.getByTestId("trails-headed").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const rows = await page
    .getByTestId("trails-headed")
    .locator('[data-slot="entity-row-grid"]:not([data-row-head])')
    .evaluateAll((grids) =>
      grids.map((grid) => {
        const box = (el: Element) => {
          const { top, bottom, left, right } = el.getBoundingClientRect();
          return { top, bottom, left, right };
        };
        const body = grid.querySelector('[data-slot="entity-row-body"]')!;
        return {
          edge:
            grid.getBoundingClientRect().right -
            parseFloat(getComputedStyle(grid).paddingInlineEnd),
          title: box(grid.querySelector('[data-slot="entity-row-title"]')!),
          parts: [
            ...grid.querySelector('[data-slot="entity-row-trail"]')!.children,
          ].map(box),
          contained: getComputedStyle(body).containerType,
        };
      }),
    );
  expect(rows).toHaveLength(4);
  // `max-md:hidden` on the trail still hides it.
  const hidden = rows.pop()!;
  expect(hidden.parts[0]!.right - hidden.parts[0]!.left).toBe(0);
  for (const { edge, title, parts, contained } of rows) {
    expect(Math.abs(parts.at(-1)!.right - edge)).toBeLessThan(1);
    expect(contained).toBe("normal");
    // Two pills: under the name, side by side, the second at the edge.
    if (parts.length === 3) {
      expect(parts[2]!.top).toBeLessThan(title.bottom);
      expect(parts[2]!.left).toBeGreaterThan(title.left);
      expect(parts[0]!.top).toBeGreaterThanOrEqual(title.bottom - 1);
      expect(Math.abs(parts[1]!.right - edge)).toBeLessThan(1);
      expect(parts[1]!.left - parts[0]!.right).toBeLessThan(13);
      expect(Math.abs(parts[1]!.top - parts[0]!.top)).toBeLessThan(1);
    } else {
      expect(parts[0]!.top).toBeGreaterThanOrEqual(title.bottom - 1);
    }
  }
  // The hairline hangs on the title: one row padding above it is the row's top.
  const drop = await page
    .getByTestId("trails-bare")
    .locator('[data-slot="entity-row-grid"]')
    .last()
    .evaluate((grid) => {
      const title = grid.querySelector('[data-slot="entity-row-title"]')!;
      return (
        title.getBoundingClientRect().top -
        grid.getBoundingClientRect().top -
        parseFloat(getComputedStyle(grid).paddingTop)
      );
    });
  expect(Math.abs(drop)).toBeLessThan(1);
});

test("a standing takes the status's place, and the name has its line alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entityrow--phone-standing"),
    { waitUntil: "load" },
  );
  const list = page.getByTestId("phone-standing");
  await list.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const rows = await list
    .locator('[data-slot="entity-row"]')
    .evaluateAll((all) =>
      all.map((row) => {
        const box = (s: string) =>
          row.querySelector(s)!.getBoundingClientRect();
        const title = box('[data-slot="entity-row-title"]');
        const body = box('[data-slot="entity-row-grid"]');
        const standing = box('[data-slot="entity-row-trail"] > *');
        return {
          under: standing.top >= title.bottom - 1,
          nameWidth: title.width / body.width,
          right: standing.right,
        };
      }),
    );
  expect(rows).toHaveLength(5);
  for (const row of rows) {
    expect(row.under).toBe(true);
    expect(row.nameWidth).toBeGreaterThan(0.85);
    expect(row.right).toBeCloseTo(rows[0]!.right, 0);
  }
});

test("the columns a list lines up from 30rem cost a phone row no line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entitylist--all-variants"),
    {
      waitUntil: "load",
    },
  );
  // Its pills and amounts carry a `min-w-*`; name and facts are one line each.
  const row = page
    .locator('[data-variant="ledger"] [data-slot="entity-row"]')
    .first();
  await row.waitFor();
  await page.evaluate(() => document.fonts.ready);
  expect((await row.boundingBox())!.height).toBeLessThan(80);
});

test("right to left the amounts share the left edge and the list measures the same room", async ({
  page,
}) => {
  await open(page, 390);
  const list = page.getByTestId("phone-compact");
  await expect(list).toHaveAttribute("data-title-extra", "below");
  // A list whose pill fits beside its name: nothing to move, in either
  // direction. The tightest row goes, the name with the pill gets short.
  await list.evaluate((el) => {
    const rows = el.querySelectorAll('[data-slot="entity-row"]');
    rows[rows.length - 1]!.remove();
    rows[rows.length - 2]!.querySelector(
      '[data-slot="entity-row-title"] > span',
    )!.textContent = "Tent";
  });
  await expect(list).not.toHaveAttribute("data-title-extra");
  const runs = () =>
    page.evaluate(() => performance.getEntriesByName("row-fit").length);
  const before = await runs();
  await list.evaluate((el) => {
    document.documentElement.dir = "rtl";
    // Another width, so that the list measures again.
    el.style.width = "356px";
  });
  await expect.poll(runs).toBeGreaterThan(before);
  await expect(list).not.toHaveAttribute("data-title-extra");
  const rows = await measure(page, "compact");
  expect(rows.flatMap((r) => r.overlaps)).toEqual([]);
  const edges = rows.map((r) => r.amountLeft);
  expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(1);
});

test("a list decides again when its layout changes", async ({ page }) => {
  await open(page, 390);
  const runs = () =>
    page.evaluate(() => performance.getEntriesByName("row-fit").length);
  await page.waitForTimeout(400);
  const before = await runs();
  await page
    .getByTestId("phone-compact")
    .locator('[data-slot="entity-row-grid"]')
    .first()
    .evaluate((el) => el.setAttribute("data-phone-layout", "regular"));
  await expect.poll(runs).toBeGreaterThan(before);
});

test("a placeholder row stands in the layout of its rows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl("components-data-display-entitylist--states"), {
    waitUntil: "load",
  });
  const row = page.locator('[data-loading] [data-slot="skeleton-row"]').first();
  await row.waitFor();
  const beside = await row.evaluate((el) => {
    const top = (slot: string) =>
      el
        .querySelector(`[data-slot="entity-row-${slot}"]`)!
        .getBoundingClientRect().top;
    // The trail has no box in a compact row; its part has.
    const part = el.querySelector('[data-slot="entity-row-trail"] > *')!;
    return Math.abs(part.getBoundingClientRect().top - top("title"));
  });
  expect(beside).toBeLessThan(2);
  // `status-first` too: the amount beside the name, and no dot on its bar.
  const first = await row.evaluate((el) => {
    el.querySelector('[data-slot="entity-row-grid"]')!.setAttribute(
      "data-phone-layout",
      "status-first",
    );
    const box = (query: string) =>
      el.querySelector(query)!.getBoundingClientRect();
    const title = box('[data-slot="entity-row-title"]');
    const facts = box('[data-slot="entity-row-meta"] > *');
    const amount = box('[data-slot="entity-row-trail"] > *');
    return {
      beside: Math.abs(amount.top - title.top),
      edge: amount.right - box('[data-slot="entity-row-body"]').right,
      facts: facts.left - title.left,
      dot: getComputedStyle(
        el.querySelector('[data-slot="entity-row-trail"] > *')!,
        "::after",
      ).content,
    };
  });
  expect(first.beside).toBeLessThan(2);
  expect(first.edge).toBeCloseTo(0, 0);
  // The fact's own 14 px of dot stand before the name's edge.
  expect(first.facts).toBeCloseTo(-14, 0);
  expect(first.dot).toBe("none");
});

test("components-overlays-rowactionsmenu--phone-dots: larger dots, the same 44 px button and the same row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const measure = async (arg: string) => {
    await page.goto(
      `${storyUrl("components-overlays-rowactionsmenu--phone-dots")}${arg}`,
      { waitUntil: "load" },
    );
    const trigger = page.locator('[data-slot="row-actions-trigger"]').first();
    await trigger.waitFor();
    return trigger.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const svg = el.querySelector("svg")!;
      const scale = svg.getBoundingClientRect().width / 24;
      const row = el.closest('[role="listitem"]')!.getBoundingClientRect();
      return {
        dot: (2 + parseFloat(getComputedStyle(svg).strokeWidth)) * scale,
        button: [box.width, box.height],
        row: row.height,
      };
    });
  };
  const now = await measure("");
  const before = await measure("&args=dots:before");
  expect(before.dot).toBeCloseTo(2.5, 1);
  const medium = await measure("&args=dots:medium");
  expect(medium.dot).toBeCloseTo(3.3, 1);
  expect(medium.row).toBe(before.row);
  expect(now.dot).toBeGreaterThan(3.7);
  expect(now.button).toEqual([44, 44]);
  expect(before.button).toEqual([44, 44]);
  expect(now.row).toBe(before.row);
});

for (const width of [320, 390]) {
  test(`components-data-display-entityrow--phone-real-lengths: the dots stand on the name's first line, a status level with its facts at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(
      storyUrl("components-data-display-entityrow--phone-real-lengths"),
      { waitUntil: "load" },
    );
    await page.locator('[data-slot="row-actions-trigger"]').first().waitFor();
    const rows = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-slot="entity-row-grid"]:has([data-slot="row-actions-trigger"])',
        ),
      ].map((row) => {
        const rect = (el: Element | null) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, mid: r.top + r.height / 2 };
        };
        const range = document.createRange();
        range.selectNodeContents(
          row.querySelector('[data-slot="entity-row-title"]')!
            .firstElementChild!,
        );
        // The name's own lines, not the flex box around it.
        const line = range.getClientRects()[0]!;
        return {
          line: line.top + line.height / 2,
          dots: rect(row.querySelector('[data-slot="row-actions-trigger"]'))!
            .mid,
          // The last fact: a compact row's meta has no box of its own.
          meta: rect(
            row.querySelector('[data-slot="entity-row-meta"] > :last-child'),
          ),
          pill: rect(row.querySelector('[data-slot="status-pill"]')),
        };
      }),
    );
    // The size the row styles give the icon, in a story that sets none itself.
    const icon = page.locator('[data-slot="row-actions-trigger"] svg').first();
    expect((await icon.boundingBox())!.width).toBeCloseTo(22, 0);
    expect(rows.length).toBeGreaterThan(3);
    let shared = 0;
    for (const { line, dots, meta, pill } of rows) {
      expect(Math.abs(dots - line)).toBeLessThanOrEqual(1.5);
      if (!meta || !pill || pill.top >= meta.bottom) continue;
      shared++;
      expect(Math.abs(pill.mid - meta.mid)).toBeLessThanOrEqual(1);
    }
    if (width === 390) expect(shared).toBeGreaterThan(0);
  });
}

for (const { width, text } of [
  { width: 430, text: 100 },
  { width: 390, text: 100 },
  { width: 360, text: 100 },
  { width: 390, text: 110 },
]) {
  test(`components-data-display-entityrow--phone-status-first: the status leads every row's facts at ${width}, text ${text} %`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      storyUrl("components-data-display-entityrow--phone-status-first"),
      { waitUntil: "load" },
    );
    await page.getByTestId("status-status-first").waitFor();
    await page.evaluate((t) => {
      document.documentElement.style.fontSize = `${t}%`;
      return document.fonts.ready;
    }, text);
    const read = (layout: string) =>
      page.getByTestId(`status-${layout}`).evaluate((list) =>
        [...list.querySelectorAll('[data-slot="entity-row-grid"]')].map(
          (row) => {
            const box = (el: Element) => {
              const r = el.getBoundingClientRect();
              return {
                left: r.left,
                right: r.right,
                top: r.top,
                bottom: r.bottom,
              };
            };
            const part = (slot: string) =>
              row.querySelector(`[data-slot="entity-row-${slot}"]`)!;
            const trail = [...part("trail").children];
            return {
              height: row.getBoundingClientRect().height,
              title: box(part("title")),
              status: box(trail[0]!),
              amount: box(trail.at(-1)!),
              facts: [...part("meta").children].map(box),
              body: box(part("body")),
            };
          },
        ),
      );
    // The hairline between two rows is drawn as in a compact row: the pixels
    // just above a row, at its middle, differ from the ground above them.
    const lines = async (layout: string) => {
      const row = page
        .getByTestId(`status-${layout}`)
        .locator('[data-slot="entity-row"]')
        .nth(1);
      await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const box = (await row.boundingBox())!;
      const strip = (y: number) =>
        page.screenshot({
          clip: {
            x: Math.round(box.x + box.width / 2),
            y,
            width: 24,
            height: 4,
          },
        });
      const [edge, ground] = [
        await strip(Math.round(box.y) - 2),
        await strip(Math.round(box.y) - 8),
      ];
      return !edge.equals(ground);
    };
    expect(await lines("compact")).toBe(true);
    expect(await lines("status-first")).toBe(true);
    const first = await read("status-first");
    const compact = await read("compact");
    expect(first.length).toBe(7);
    const start = first[0]!.status.left;
    let wrapped = 0;
    first.forEach((row, i) => {
      // One place: the name's edge, under the name, before every fact.
      expect(row.status.left).toBeCloseTo(start, 0);
      expect(row.status.left).toBeCloseTo(row.title.left, 0);
      expect(row.status.top).toBeGreaterThanOrEqual(row.title.bottom + 2);
      expect(row.amount.right).toBeCloseTo(row.body.right, 0);
      for (const fact of row.facts) {
        expect(fact.bottom).toBeGreaterThan(row.status.top);
        expect(fact.right).toBeLessThanOrEqual(row.body.right + 1);
        const sameLine =
          fact.top < row.status.bottom && fact.bottom > row.status.top;
        if (sameLine)
          expect(fact.left).toBeGreaterThanOrEqual(row.status.right - 7);
      }
      // A line of facts under the status starts at the name's edge; a fact's
      // box starts with the 14 px of its dot.
      const under = row.facts.filter((f) => f.top >= row.status.bottom - 1);
      for (const top of new Set(under.map((f) => Math.round(f.top)))) {
        const line = under.filter((f) => Math.abs(f.top - top) < 2);
        const left = Math.min(...line.map((f) => f.left));
        expect(left + 0.14 * text).toBeCloseTo(row.title.left, 0);
        wrapped++;
      }
      // Both layouts fill lines with whole facts, so with the status in front
      // the last fact may need a line more.
      expect(row.height).toBeLessThanOrEqual(compact[i]!.height + 0.21 * text);
    });
    expect(wrapped).toBeGreaterThan(0);
    // `compact`: the status ends at the amounts' edge, on the last line of the
    // facts where it fits there, clear of the last fact.
    let shared = 0;
    for (const row of compact) {
      expect(row.status.right).toBeCloseTo(row.amount.right, 0);
      const last = row.facts.at(-1)!;
      if (row.status.top >= last.bottom - 1) continue;
      expect(row.status.left - last.right).toBeGreaterThanOrEqual(11);
      expect(row.facts[0]!.left + 0.14 * text).toBeCloseTo(row.title.left, 0);
      if (last.top >= row.facts[0]!.bottom - 1) shared++;
    }
    if (width === 390 && text === 100) expect(shared).toBeGreaterThan(2);
  });
}

for (const { width, dir } of [
  { width: 360, dir: "ltr" },
  { width: 390, dir: "ltr" },
  { width: 390, dir: "rtl" },
]) {
  test(`status-first: the amounts share an edge, with one part and without actions too, at ${width} ${dir}`, async ({
    page,
  }) => {
    await open(page, width);
    await page.evaluate((d) => (document.documentElement.dir = d), dir);
    const list = page.getByTestId("phone-status-first");
    // The pill beside a name goes under it in every row, as in `compact`.
    for (const layout of ["compact", "status-first"])
      await expect(page.getByTestId(`phone-${layout}`)).toHaveAttribute(
        "data-title-extra",
        "below",
      );
    const rows = await measure(page, "status-first");
    expect(rows.flatMap((r) => r.overlaps)).toEqual([]);
    const edge = (r: Row) => (dir === "rtl" ? r.amountLeft : r.amountRight);
    const spread = (all: number[]) => Math.max(...all) - Math.min(...all);
    expect(spread(rows.map(edge))).toBeLessThan(1);
    // An amount alone, after facts: the dot of a status in plain words is not for it.
    const lone = await list.evaluate((el) =>
      [...el.querySelectorAll("[data-after-facts] > :only-child")].map(
        (part) => getComputedStyle(part, "::after").content,
      ),
    );
    expect(lone).toEqual(["none"]);

    await page.goto(
      storyUrl("components-data-display-entityrow--phone-no-menus"),
      { waitUntil: "load" },
    );
    const plain = page.getByTestId("plain-status-first");
    await plain.waitFor();
    await page.evaluate((d) => (document.documentElement.dir = d), dir);
    const ends = await plain.evaluate(
      (el, d) =>
        [...el.querySelectorAll('[data-slot="entity-row-trail"]')].map(
          (trail) => {
            const box = trail.lastElementChild!.getBoundingClientRect();
            return d === "rtl" ? box.left : box.right;
          },
        ),
      dir,
    );
    expect(ends.length).toBeGreaterThan(3);
    expect(spread(ends)).toBeLessThan(1);
  });
}

test("components-data-display-entityrow--phone-status-first: rows without facts, and right to left", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entityrow--phone-status-first"),
    { waitUntil: "load" },
  );
  const list = page.getByTestId("status-status-first");
  await list.waitFor();
  const read = await list.evaluate((el) => {
    const rows = [...el.querySelectorAll('[data-slot="entity-row-grid"]')];
    const part = (i: number, slot: string) =>
      rows[i]!.querySelector(`[data-slot="entity-row-${slot}"]`)!;
    const box = (node: Element) => {
      const r = node.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const dot = () =>
      getComputedStyle(part(6, "trail").firstElementChild!, "::after").content;
    const withFacts = dot();
    document.documentElement.dir = "rtl";
    const rtl = {
      title: box(part(3, "title")),
      status: box(part(3, "trail").firstElementChild!),
      clip: getComputedStyle(part(3, "body")).clipPath,
      amounts: rows.map((_, i) => box(part(i, "trail").lastElementChild!).left),
    };
    document.documentElement.dir = "ltr";
    // As EntityRow writes a row without `meta`.
    for (const i of [0, 1, 2, 6]) {
      part(i, "meta").remove();
      part(i, "trail").removeAttribute("data-after-facts");
    }
    part(0, "trail").firstElementChild!.remove();
    part(1, "trail").lastElementChild!.remove();
    return {
      rtl,
      amount: [box(part(0, "title")), box(part(0, "trail").firstElementChild!)],
      pill: [box(part(1, "title")), box(part(1, "trail").firstElementChild!)],
      end: box(part(1, "body")).right,
      both: [box(part(2, "title")), box(part(2, "trail").firstElementChild!)],
      withFacts,
      dot: dot(),
    };
  });
  const middle = (b: { top: number; bottom: number }) => (b.top + b.bottom) / 2;
  const [name, amount] = read.amount;
  expect(Math.abs(middle(name!) - middle(amount!))).toBeLessThanOrEqual(1.5);
  // A status alone: one line, as in `compact`. With an amount: under the name.
  const [title, pill] = read.pill;
  expect(Math.abs(middle(title!) - middle(pill!))).toBeLessThanOrEqual(1.5);
  expect(pill!.right).toBeCloseTo(read.end, 0);
  const [above, status] = read.both;
  expect(status!.left).toBeCloseTo(above!.left, 0);
  expect(status!.top).toBeGreaterThanOrEqual(above!.bottom + 2);
  expect(read.withFacts).toContain("·");
  expect(read.dot).toBe("none");
  expect(read.rtl.status.right).toBeCloseTo(read.rtl.title.right, 0);
  const { amounts } = read.rtl;
  expect(Math.max(...amounts) - Math.min(...amounts)).toBeLessThan(1);
  // top, right, bottom, left: the clipped strip is at the right.
  const [, right, , left] = [...read.rtl.clip.matchAll(/-?[\d.]+px/g)].map(
    ([value]) => parseFloat(value),
  );
  expect(right).toBeCloseTo(10, 0);
  expect(left).toBeLessThan(-100);
});

// A settled status in a ledger wears no pill: the space of one would leave its
// mark or its word short of the edge every other row ends on.
for (const { width, dir } of [
  { width: 390, dir: "ltr" },
  { width: 430, dir: "ltr" },
  { width: 320, dir: "ltr" },
  { width: 390, dir: "rtl" },
])
  test(`components-data-display-entityrow--phone-settled-status: a status without a pill stands on the edge at ${width} ${dir}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      storyUrl("components-data-display-entityrow--phone-settled-status"),
      { waitUntil: "load" },
    );
    await page.getByTestId("settled-compact").waitFor();
    await page.evaluate((d) => {
      document.documentElement.dir = d;
      return document.fonts.ready;
    }, dir);
    for (const layout of ["compact", "regular", "status-first"]) {
      const rows = await page.getByTestId(`settled-${layout}`).evaluate(
        (list, rtl) =>
          [...list.querySelectorAll('[data-slot="entity-row-grid"]')].map(
            (row) => {
              const slot = (name: string) =>
                row.querySelector(`[data-slot="${name}"]`)!;
              // From the reading edge: a mirrored page measures the same.
              const box = (el: Element) => {
                const r = el.getBoundingClientRect();
                return {
                  start: rtl ? -r.right : r.left,
                  end: rtl ? -r.left : r.right,
                  top: r.top,
                  bottom: r.bottom,
                };
              };
              const pill = slot("status-pill");
              return {
                settled: pill.getAttribute("data-tone") === "neutral",
                pill: box(pill),
                first: box(pill.firstElementChild!),
                label: box(slot("status-pill-label")),
                title: box(slot("entity-row-title")),
                amount: box(slot("entity-row-trail").lastElementChild!),
                fact: box(slot("entity-row-meta").firstElementChild!),
              };
            },
          ),
        dir === "rtl",
      );
      expect(rows.filter((r) => r.settled).length).toBe(3);
      // Under 20rem every layout is `regular`.
      const leads = layout === "status-first" && width >= 390;
      for (const r of rows.filter((r) => r.settled)) {
        if (leads) expect(r.first.start).toBeCloseTo(r.title.start, 0);
        else if (layout === "compact" && width >= 390)
          expect(r.label.end).toBeCloseTo(r.amount.end, 0);
        // Beside the amount: only the row's own gap between the two.
        else if (r.pill.top < r.amount.bottom && r.pill.bottom > r.amount.top)
          expect(r.amount.start - r.label.end).toBeCloseTo(12, 0);
      }
      if (leads) {
        // The fact after the status starts at one place in every row.
        const starts = rows.map((r) => r.fact.start);
        expect(Math.max(...starts) - Math.min(...starts)).toBeLessThan(1);
      }
    }
  });

test("compact: a hidden last fact, a pill beside a name, and two pills keep their gaps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entityrow--phone-status-first"),
    { waitUntil: "load" },
  );
  const list = page.getByTestId("status-compact");
  await list.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const read = await list.evaluate((el) => {
    const rows = [...el.querySelectorAll('[data-slot="entity-row-grid"]')];
    const part = (i: number, slot: string) =>
      rows[i]!.querySelector(`[data-slot="entity-row-${slot}"]`)!;
    const text = (node: Element) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()].at(-1)!;
    };
    // The last fact is hidden on a phone, and the one before it fills the line.
    const facts = part(0, "meta").children;
    facts[3]!.setAttribute("style", "display: none");
    const gaps: number[] = [];
    for (let n = 1; n <= 24; n++) {
      facts[2]!.textContent = "m".repeat(n);
      const pill = part(0, "trail").firstElementChild!.getBoundingClientRect();
      const fact = text(facts[2]!);
      if (pill.top < fact.bottom && pill.bottom > fact.top)
        gaps.push(pill.left - fact.right);
    }
    // As EntityRow writes a row without `meta`, with a status alone.
    part(1, "meta").remove();
    part(1, "trail").removeAttribute("data-after-facts");
    part(1, "trail").lastElementChild!.remove();
    const name = part(1, "title").firstElementChild!;
    const beside: number[] = [];
    for (let n = 1; n <= 24; n++) {
      name.textContent = "Hall hire ".repeat(3) + "m".repeat(n);
      const pill = part(1, "trail").firstElementChild!.getBoundingClientRect();
      const line = text(name);
      if (pill.top < line.bottom && pill.bottom > line.top)
        beside.push(pill.left - name.getBoundingClientRect().right);
    }
    // Two pills: side by side, or one above the other, always at the edge.
    const trail = part(3, "trail");
    trail.prepend(trail.firstElementChild!.cloneNode(true));
    const pills: { apart: number; stacked: number; edge: number }[] = [];
    for (let n = 1; n <= 24; n++) {
      part(3, "meta").children[3]!.textContent = "m".repeat(n);
      const [a, b, amount] = [...trail.children].map((c) =>
        c.getBoundingClientRect(),
      );
      pills.push({
        apart: b!.left - a!.right,
        stacked: a!.bottom <= b!.top ? Math.abs(a!.right - b!.right) : -1,
        edge: Math.abs(b!.right - amount!.right),
      });
    }
    // The facts stand as far under the name as in a row with one pill.
    const under = [3, 4].map((i) => {
      const facts = part(i, "meta").firstElementChild!;
      return (
        facts.getBoundingClientRect().top -
        part(i, "title").getBoundingClientRect().bottom
      );
    });
    return { gaps, beside, pills, under };
  });
  expect(read.gaps.length).toBeGreaterThan(3);
  expect(Math.min(...read.gaps)).toBeGreaterThanOrEqual(11);
  expect(read.beside.length).toBeGreaterThan(3);
  expect(Math.abs(read.under[0]! - read.under[1]!)).toBeLessThan(3);
  expect(Math.min(...read.beside)).toBeGreaterThanOrEqual(11);
  for (const p of read.pills) {
    if (p.stacked < 0) expect(p.apart).toBeCloseTo(12, 0);
    else expect(p.stacked).toBeLessThan(1);
    expect(p.edge).toBeLessThan(1);
  }
});
