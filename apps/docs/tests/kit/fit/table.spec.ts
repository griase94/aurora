/**
 * The Table family on the robustness sweep (fit/sweep.ts): its "Widths" and
 * "Containers" stories across the sampled matrix, left to right and right to
 * left. A table wider than its box scrolls inside its own region, so the
 * region may hold text wider than its box; the page and the story root may
 * not.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "../_helpers/story-url";
import { fitCases, pickFitStories, runFitCase } from "./sweep";
import { assertFitBudget, sampledMatrix } from "./matrix";

const TITLE = "components-data-display-table";

const stories = [
  ...new Set([
    `${TITLE}--widths`,
    `${TITLE}--containers`,
    ...pickFitStories([TITLE]),
  ]),
];

const options = {
  allowClip: ['[data-slot="table-scroll"]'],
  collapsedContainers: true,
};
const light = sampledMatrix().filter((c) => c.theme === "Light");
// The whole file, both directions: the sweep's 300 renders per spec.
assertFitBudget(stories.length, sampledMatrix().length + light.length);

for (const c of [
  ...fitCases("table", stories, options),
  ...fitCases("table rtl", stories, { ...options, dir: "rtl", cells: light }),
]) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

// A capped table centres in its box, also in a column that lines its
// content up at the start (the "Wide" story: a page column with
// `items-start`); uncapped it fills its box.
test.describe("table cap", () => {
  test.use({ viewport: { width: 1920, height: 900 } });
  test("a capped table centres in its box", async ({ page }) => {
    await page.goto(storyUrl(`${TITLE}--wide`), { waitUntil: "load" });
    const root = page.locator('[data-testid="wide-page"] [data-slot="table"]');
    await root.waitFor();
    const m = await root.evaluate((el) => {
      const box = el.parentElement!;
      const pad = getComputedStyle(box);
      const b = box.getBoundingClientRect();
      const t = el.getBoundingClientRect();
      return {
        start: t.left - (b.left + parseFloat(pad.paddingLeft)),
        end: b.right - parseFloat(pad.paddingRight) - t.right,
        width: t.width,
        cap: parseFloat(getComputedStyle(el).maxWidth),
      };
    });
    expect(m.width).toBeCloseTo(m.cap, 0);
    expect(m.start).toBeGreaterThan(100);
    expect(Math.abs(m.start - m.end)).toBeLessThanOrEqual(1);
  });
});

// A caller's margins hold: `mx-4` keeps the table inside its box with no
// sideways page scroll at 320; a plain table with `-mx-4` bleeds 2rem wider.
test.describe("table margins", () => {
  test.use({ viewport: { width: 320, height: 800 } });
  test("an inset table stays in its box and a bleed widens it", async ({
    page,
  }) => {
    await page.goto(storyUrl(`${TITLE}--margins`), { waitUntil: "load" });
    await page
      .locator('[data-testid="bleed-box"] [data-slot="table"]')
      .waitFor();
    const m = await page.evaluate(() => {
      const measure = (id: string) => {
        const box = document.querySelector<HTMLElement>(
          `[data-testid="${id}"]`,
        )!;
        const t = box.querySelector<HTMLElement>('[data-slot="table"]')!;
        const cs = getComputedStyle(box);
        const b = box.getBoundingClientRect();
        const r = t.getBoundingClientRect();
        return {
          boxLeft: b.left,
          boxRight: b.right,
          content:
            b.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
          left: r.left,
          right: r.right,
          width: r.width,
        };
      };
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      return {
        sideways:
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
        inset: measure("margin-box"),
        bleed: measure("bleed-box"),
        rem,
      };
    });
    expect(m.sideways).toBe(false);
    expect(m.inset.left).toBeGreaterThanOrEqual(m.inset.boxLeft + m.rem - 1);
    expect(m.inset.right).toBeLessThanOrEqual(m.inset.boxRight - m.rem + 1);
    expect(m.bleed.width).toBeCloseTo(m.bleed.content + 2 * m.rem, 0);
  });
});

// Totals under a pinned name (the "Pinned totals" story): the sum line has no
// gap at the pinned column's edge, and a pinned total stays above the figures
// that scroll beneath it, also in a sticky footer.
test.describe("table pinned totals", () => {
  test.use({ viewport: { width: 390, height: 900 } });
  test("the rules run across the pinned edge and the pinned total stays on top", async ({
    page,
  }) => {
    await page.goto(storyUrl(`${TITLE}--pinned-totals`), { waitUntil: "load" });
    const tables = page.locator('[data-slot="table"][data-overflow-end]');
    await expect(tables).toHaveCount(3);
    for (const table of await tables.all()) {
      const m = await table.evaluate((root) => {
        const scroller = root.querySelector<HTMLElement>(
          '[data-slot="table-scroll"]',
        )!;
        const rtl = getComputedStyle(scroller).direction === "rtl";
        const pinned = root.querySelector<HTMLElement>("tfoot [data-pin]")!;
        // How far each rule stops short of the pinned cell's outer edge.
        const gap = (cell: HTMLElement, pseudo: string) => {
          const own = getComputedStyle(cell);
          const rule = getComputedStyle(cell, pseudo);
          return (
            parseFloat(own.borderInlineEndWidth) +
            parseFloat(rule.insetInlineEnd)
          );
        };
        const head = root.querySelector<HTMLElement>("thead [data-pin]")!;
        const body = root.querySelector<HTMLElement>("tbody [data-pin]")!;
        scroller.scrollLeft = (rtl ? -1 : 1) * 60;
        pinned.scrollIntoView({ block: "center" });
        const r = pinned.getBoundingClientRect();
        // The half of the pinned cell the scrolled figures run beneath.
        const x = rtl ? r.left + r.width * 0.25 : r.right - r.width * 0.25;
        const top = document.elementFromPoint(x, r.top + r.height / 2);
        return {
          scrolled: Math.abs(scroller.scrollLeft),
          gaps: [
            gap(pinned, "::before"),
            gap(head, "::after"),
            gap(body, "::after"),
            // The stuck head's fade; no such layer on a head that cannot stick.
            ...(getComputedStyle(head, "::before").content === "none"
              ? []
              : [gap(head, "::before")]),
          ],
          own: root.getAttribute("data-scroll") === "own",
          onTop: top !== null && pinned.contains(top),
        };
      });
      expect(m.scrolled).toBeGreaterThan(30);
      expect(m.gaps).toEqual(m.own ? [0, 0, 0, 0] : [0, 0, 0]);
      expect(m.onTop).toBe(true);
    }
  });
});

// A linked row is a native link in every cell (the "Linked rows" story).
test.describe("table linked rows", () => {
  test.use({ viewport: { width: 1000, height: 800 } });
  test("any cell opens the record, also in a new tab, and a control keeps its click", async ({
    page,
    context,
  }) => {
    await page.goto(storyUrl(`${TITLE}--linked-rows`), { waitUntil: "load" });
    // Scoped to the table: Storybook's frame page holds a hidden one of its own.
    const rows = page.locator('[data-slot="table"] tbody tr');
    const row = rows.nth(1);
    const cell = row.locator('[data-slot="table-cell"]').nth(1);
    await cell.waitFor();

    // The Handbook's frame cancels link navigation, so the links that clicks
    // reach are recorded: a click passed on by the row counts as well.
    const followed = () =>
      page.evaluate(() => {
        const w = window as typeof window & { followed?: string[] };
        if (!w.followed) {
          const seen: string[] = (w.followed = []);
          window.addEventListener(
            "click",
            (e) => {
              const a = (e.target as Element).closest("a[href]");
              if (a) seen.push(a.getAttribute("href")!);
            },
            { capture: true },
          );
        }
        return w.followed;
      });
    // Records from here on: the first call is before the first click.
    await followed();

    const opened = context.waitForEvent("page");
    await cell.click({ button: "middle" });
    const tab = await opened;
    await tab.waitForURL(/#s2$/);
    await tab.close();
    // The browser alone opened it: the row passed no click on.
    expect(await followed()).toEqual([]);

    // A control and a title in a linked cell, and a title in the name
    // itself, stand above the link and keep the pointer.
    const edit = row.getByRole("button", { name: /^Edit/ });
    for (const part of [
      edit,
      row.locator('[data-slot="table-cell"] [title]'),
      row.locator('[data-slot="table-row-header"] [title]'),
    ]) {
      const onTop = await part.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        );
        return el.contains(top);
      });
      expect(onTop).toBe(true);
    }
    // So does a group of custom radios, in the gap between two of them too.
    const gapIsTheGroups = await cell.evaluate((td) => {
      const group = document.createElement("div");
      group.setAttribute("role", "radiogroup");
      group.style.cssText = "inline-size: 40px; block-size: 12px";
      td.append(group);
      const r = group.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + 20, r.top + 6);
      group.remove();
      return top === group;
    });
    expect(gapIsTheGroups).toBe(true);
    await edit.click();
    // Nor does a near miss in a controls' cell with `opensRow={false}`.
    await rows
      .first()
      .locator('[data-slot="table-cell"]')
      .last()
      .click({ position: { x: 2, y: 2 } });
    expect(await followed()).toEqual([]);

    await cell.click();
    expect(await followed()).toEqual(["#s2"]);
    // The press leaves focus on the row's one link, its name.
    await expect(row.getByRole("link")).toBeFocused();
  });

  test("the control under a pinned name does not rise over it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(storyUrl(`${TITLE}--linked-rows`), { waitUntil: "load" });
    const over = await page
      .locator('[data-slot="table-scroll"]')
      .evaluate((scroller) => {
        scroller.scrollLeft = scroller.scrollWidth;
        const seen: boolean[] = [];
        for (const th of scroller.querySelectorAll<HTMLElement>(
          "tbody [data-pin]",
        )) {
          const r = th.getBoundingClientRect();
          for (let x = r.left + 2; x < r.right - 2; x += 8) {
            const top = document.elementFromPoint(x, r.top + r.height / 2);
            seen.push(top !== null && th.contains(top));
          }
        }
        return seen;
      });
    expect(over.length).toBeGreaterThan(8);
    expect(over.every(Boolean)).toBe(true);
  });
});

// The controls of neighbouring rows never touch, at any density and pointer.
for (const [pointer, use] of [
  ["fine", {}],
  ["coarse", { hasTouch: true, isMobile: true }],
] as const) {
  test.describe(`table rows with a control, ${pointer} pointer`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, ...use });
    test(`stand clear of it, ${pointer} pointer`, async ({ page }) => {
      await page.goto(storyUrl(`${TITLE}--playground`), { waitUntil: "load" });
      const root = page.locator('[data-slot="table"]').first();
      await root
        .locator('tbody [data-control-scope="row"] button')
        .first()
        .waitFor();
      for (const [density, least] of [
        ["comfortable", 3.5],
        ["compact", 3.5],
      ] as const) {
        const gaps = await root.evaluate((table, value) => {
          table.setAttribute("data-aurora-density", value);
          return [...table.querySelectorAll("tbody tr")].flatMap((row) => {
            const button = row.querySelector(
              '[data-control-scope="row"] button',
            );
            if (!button) return [];
            const r = row.getBoundingClientRect();
            const b = button.getBoundingClientRect();
            return [b.top - r.top, r.bottom - b.bottom];
          });
        }, density);
        expect(gaps.length, density).toBeGreaterThan(2);
        for (const gap of gaps)
          expect(gap, density).toBeGreaterThanOrEqual(least);
      }
    });
  });
}

// The looks of the "Row controls" story; the first is the default.
for (const [look, rowHeight, height, gap] of [
  ["small", 40, 32, 4],
  ["clear", 48, 40, 4],
  ["flush", 40, 40, 0],
] as const) {
  test(`row controls ${look}: ${height} px controls in ${rowHeight} px rows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(
      `${storyUrl(`${TITLE}--row-controls`)}${look === "small" ? "" : `&args=controls:${look}`}`,
      { waitUntil: "load" },
    );
    const buttons = page.locator('tbody [data-control-scope="row"] button');
    await buttons.first().waitFor();
    const boxes = await buttons.evaluateAll((all) =>
      all.map((button) => {
        const r = button.closest("tr")!.getBoundingClientRect();
        const b = button.getBoundingClientRect();
        return [r.height, b.height, b.top - r.top, r.bottom - b.bottom];
      }),
    );
    expect(boxes.length).toBeGreaterThan(2);
    for (const [row, control, above, below] of boxes) {
      expect(row).toBeCloseTo(rowHeight, 0);
      expect(control).toBeCloseTo(height, 0);
      expect(above).toBeCloseTo(gap, 0);
      expect(below).toBeCloseTo(gap, 0);
    }
    if (look !== "small") return;
    // The button keeps the same air in a compact table.
    const compact = await page
      .locator('[data-slot="table"]')
      .first()
      .evaluate((table) => {
        table.setAttribute("data-aurora-density", "compact");
        const button = table.querySelector(
          'tbody [data-control-scope="row"] button',
        )!;
        const r = button.closest("tr")!.getBoundingClientRect();
        const b = button.getBoundingClientRect();
        return [b.top - r.top, r.bottom - b.bottom];
      });
    for (const air of compact) expect(air).toBeGreaterThanOrEqual(3.5);
  });
}

// A caller's own padding wins over the row's, and a finger's controls keep theirs.
for (const [pointer, use, height, inline] of [
  ["fine", {}, 32, 12],
  ["coarse", { hasTouch: true, isMobile: true }, 44, 16],
] as const) {
  test.describe(`a row's default button, ${pointer} pointer`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, ...use });
    test(`is ${height} px high with ${inline} px of padding, ${pointer} pointer`, async ({
      page,
    }) => {
      await page.goto(storyUrl(`${TITLE}--row-controls`), {
        waitUntil: "load",
      });
      const button = page
        .locator('tbody [data-control-scope="row"] button')
        .first();
      await button.waitFor();
      const box = () =>
        button.evaluate((el) => [
          el.getBoundingClientRect().height,
          parseFloat(getComputedStyle(el).paddingInlineStart),
        ]);
      const [h, pad] = await box();
      expect(h).toBeCloseTo(height, 0);
      expect(pad).toBeCloseTo(inline, 0);
      await button.evaluate((el) => (el.style.paddingInline = "0"));
      expect((await box())[1]).toBe(0);
    });
  });
}

// Which rows a control raises.
test.describe("table rows with a control, scope", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const heights = (rows: Element[]) =>
    rows.map((row) => row.getBoundingClientRect().height);

  test("kiosk rows stay 64 px", async ({ page }) => {
    await page.goto(`${storyUrl(`${TITLE}--playground`)}&args=density:kiosk`, {
      waitUntil: "load",
    });
    const rows = page.locator('[data-slot="table"] tbody tr');
    await rows.first().waitFor();
    for (const height of await rows.evaluateAll(heights))
      expect(height).toBeCloseTo(64, 0);
  });

  test("loading rows have the height of rows with a control under a marked head", async ({
    page,
  }) => {
    await page.goto(
      `${storyUrl(`${TITLE}--row-controls`)}&args=loading:!true;controls:clear`,
      { waitUntil: "load" },
    );
    const rows = page.locator('[data-slot="table-skeleton-row"]');
    await rows.first().waitFor();
    for (const height of await rows.evaluateAll(heights))
      expect(height).toBeCloseTo(48, 0);
  });

  test("a nested table's control leaves the outer rows", async ({ page }) => {
    await page.goto(storyUrl(`${TITLE}--states`), { waitUntil: "load" });
    const root = page.locator('[data-slot="table"]').first();
    await root.locator("tbody tr").first().waitFor();
    const height = await root.evaluate((table) => {
      const rows = table.querySelectorAll("tbody tr");
      rows[0]!
        .querySelector("td")!
        .insertAdjacentHTML(
          "beforeend",
          '<table><tbody><tr><td data-control-scope="row"></td></tr></tbody></table>',
        );
      return rows[1]!.getBoundingClientRect().height;
    });
    expect(height).toBeCloseTo(40, 0);
  });
});

// A plain table lies on its card (the "Inset" story): only a head that never
// sticks and is not pinned is transparent, and only its own.
test("a plain table's head is clear, a sticky, pinned or nested one is not", async ({
  page,
}) => {
  await page.goto(storyUrl(`${TITLE}--inset`), { waitUntil: "load" });
  const root = page.locator('.au-table[data-variant="plain"]');
  await root.waitFor();
  const grounds = await root.evaluate((table: HTMLElement) => {
    const ground = (t: Element) =>
      getComputedStyle(t.querySelector("thead th")!).backgroundColor;
    const head = table.querySelector("thead th")!;
    // The same table with a head of each kind, one of them inside a cell.
    const copy = (attribute: string, value: string) => {
      const c = table.cloneNode(true) as HTMLElement;
      c.setAttribute(attribute, value);
      return c;
    };
    const sticky = copy("data-sticky-head", "");
    const own = copy("data-scroll", "own");
    const surface = copy("data-variant", "surface");
    table.after(sticky);
    sticky.querySelector("tbody td")!.append(table.cloneNode(true));
    table.querySelector("tbody td")!.append(own, surface);
    const seen = {
      plain: ground(table),
      sticky: ground(sticky),
      nestedOwnHeight: ground(own),
      nestedSurface: ground(surface),
      nestedInSticky: ground(sticky.querySelector(".au-table")!),
      pinned: "",
    };
    head.setAttribute("data-pin", "start");
    seen.pinned = ground(table);
    return seen;
  });
  const { plain, ...opaque } = grounds;
  expect(plain).toBe("rgba(0, 0, 0, 0)");
  for (const [kind, colour] of Object.entries(opaque))
    expect(colour, kind).not.toMatch(/, 0\)$|\/ 0\)$|transparent/);
});
