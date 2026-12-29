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
    await expect(
      page.locator('[data-slot="table"][data-overflow-end]'),
    ).toHaveCount(3);
    // Not by the overflow: a table scrolled to its end has none left.
    const tables = page.locator('[data-slot="table"]');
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
      await button.evaluate((el) => el.classList.add("table-test-pad"));
      // An app's own rule in no layer, weaker than an inline style.
      await page.addStyleTag({
        content: ".table-test-pad { padding-inline: 0 }",
      });
      expect((await box())[1]).toBe(0);
    });
  });
}

// The way back of the upgrade note, on a table that sets the row token itself.
test("the kept control height follows each table's own row token", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyUrl(`${TITLE}--row-controls`), { waitUntil: "load" });
  const table = page.locator(".au-table").first();
  await table.locator("tbody button").first().waitFor();
  await page.addStyleTag({
    content:
      "@layer app { .au-table { --au-table-control-h: var(--au-control-h-row); } }",
  });
  const height = () =>
    table
      .locator("tbody button")
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
  expect(await height()).toBeCloseTo(40, 0);
  await table.evaluate((el) =>
    el.style.setProperty("--au-control-h-row", "var(--au-control-h-sm)"),
  );
  expect(await height()).toBeCloseTo(32, 0);
});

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

// Figures stand at the end, and where the column says so at the start (a date).
test("a figure column stands where its head says, sort button included", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyUrl(`${TITLE}--all-variants`), { waitUntil: "load" });
  const sort = page.locator('[data-slot="table-sort"]').first();
  await sort.waitFor();
  const table = page.locator('table[aria-label="Ledger with totals"]');
  const seen = await table.evaluate((ledger: HTMLElement) => {
    /** The room left beside the text of a cell, at its start and its end. */
    const room = (cell: Element, text: Node = cell) => {
      const range = document.createRange();
      range.selectNodeContents(text);
      const t = range.getBoundingClientRect();
      const c = cell.getBoundingClientRect();
      const s = getComputedStyle(cell);
      return [
        Math.round(t.left - c.left - parseFloat(s.paddingLeft)),
        Math.round(c.right - t.right - parseFloat(s.paddingRight)),
      ];
    };
    const heads = [...ledger.querySelectorAll("thead th")];
    const cells = [...ledger.querySelectorAll("tbody tr:nth-child(2) > *")];
    return [heads[0]!, heads[2]!].map((head, i) => {
      const cell = cells[i * 2]!;
      const words = head.querySelector('[data-slot="table-head-label"]')!;
      const plain = room(head, words);
      // The same head with the button of a column that sorts.
      const button = document
        .querySelector('[data-slot="table-sort"]')!
        .cloneNode(true) as HTMLElement;
      words.replaceWith(button);
      const label = button.querySelector('[data-slot="table-head-label"]')!;
      const icon = button.querySelector('[data-slot="table-sort-icon"]')!;
      return {
        head: plain,
        cell: room(cell),
        sort: room(head, label),
        arrowFirst:
          icon.getBoundingClientRect().left <
          label.getBoundingClientRect().left,
      };
    });
  });
  const [start, end] = seen;
  for (const part of ["head", "cell", "sort"] as const) {
    expect(start![part][0], `${part} at the start`).toBeCloseTo(0, 0);
    expect(end![part][1], `${part} at the end`).toBeCloseTo(0, 0);
    expect(end![part][0], `${part} at the end`).toBeGreaterThan(5);
  }
  expect(start!.head[1]).toBeGreaterThan(5);
  expect([start!.arrowFirst, end!.arrowFirst]).toEqual([false, true]);
});

// Rows of real records: tones, the band, two lines, a long pinned name, the gutter.
const layers = (row: Element) =>
  [...row.children].map((cell) => {
    const s = getComputedStyle(cell);
    return {
      pinned: cell.hasAttribute("data-pin"),
      tints: s.backgroundImage.split("linear-gradient").length - 1,
      image: s.backgroundImage,
      ground: s.backgroundColor,
    };
  });

test.describe("table rows of records", () => {
  test.use({ viewport: { width: 390, height: 900 } });

  test("a tone keeps its tint under the pointer and in a pinned cell", async ({
    page,
  }) => {
    await page.goto(storyUrl(`${TITLE}--row-tones`), { waitUntil: "load" });
    const table = page.locator('[data-slot="table"]').first();
    const toned = table.locator('[data-testid="i3"]');
    await toned.waitFor();
    const tint = (await toned.evaluate(layers))[0]!.image;
    expect(tint).toContain("linear-gradient");
    for (const hovered of [false, true]) {
      if (hovered) await toned.hover();
      const cells = await toned.evaluate(layers);
      expect(cells[0]!.pinned).toBe(true);
      // Opaque under the tint, or the scrolled cells would show through.
      expect(cells[0]!.ground).not.toMatch(/, 0\)$|\/ 0\)$|transparent/);
      for (const cell of cells) {
        expect(cell.image).toBe(cells[0]!.image);
        expect(cell.tints).toBe(hovered ? 2 : 1);
        expect(cell.image.endsWith(tint)).toBe(true);
      }
    }
    // The current row shows that it is current, not its tone.
    for (const cell of await table
      .locator('[data-testid="i7"]')
      .evaluate(layers))
      expect(cell.image).toBe("none");
  });

  test("a long pinned name takes 45 % of the box on two lines, whole in its title", async ({
    page,
  }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(storyUrl(`${TITLE}--pinned-long-names`), {
        waitUntil: "load",
      });
      const tables = page.locator('[data-slot="table"]');
      await tables.first().waitFor();
      await expect(
        tables.first().locator('[data-testid="i3"] th'),
      ).toHaveAttribute("title", /^Donau.*mbH$/);
      for (const table of await tables.all()) {
        const m = await table.evaluate((root) => {
          const box = root
            .querySelector('[data-slot="table-scroll"]')!
            .getBoundingClientRect().width;
          return [...root.querySelectorAll("tbody [data-pin]")].map(
            (cell) => cell.getBoundingClientRect().width / box,
          );
        });
        for (const share of m) expect(share).toBeLessThanOrEqual(0.455);
      }
      const name = tables
        .first()
        .locator('[data-testid="i3"] [data-slot="table-pin-text"]');
      expect((await name.boundingBox())!.height).toBeCloseTo(40, 0);
      const key = tables.nth(1).locator("tbody [data-cut]").first();
      await expect(key).toHaveAttribute("data-tail", "6-0001");
      expect(await key.textContent()).toBe("import_export_2026_2026-0001");
      const [code, tail] = await key.evaluate((el) => [
        getComputedStyle(el.querySelector("code")!).fontFamily,
        getComputedStyle(el, "::after").fontFamily,
      ]);
      expect(tail).toBe(code);
    }
  });

  test("the gutter follows the table's width, the inset stays", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(storyUrl(`${TITLE}--figures-on-a-phone`), {
      waitUntil: "load",
    });
    const tables = page.locator('[data-testid="figures"] [data-slot="table"]');
    await tables.first().waitFor();
    const pads = () =>
      tables.evaluateAll((all) =>
        all.map((table) => {
          const [first, second] = table.querySelectorAll(
            "tbody tr:first-child > *",
          );
          const px = (el: Element, side: "paddingLeft" | "paddingRight") =>
            parseFloat(getComputedStyle(el)[side]);
          return [
            px(first!, "paddingLeft"),
            px(first!, "paddingRight"),
            px(second!, "paddingLeft"),
          ];
        }),
      );
    await expect.poll(pads).toEqual([
      [16, 12, 12],
      [16, 8, 8],
      [16, 6, 6],
    ]);
    // Three amounts of a phone's table fit without scrolling.
    await expect(tables.nth(1)).toHaveAttribute("data-scroll", "fit");
    await page.evaluate(() =>
      document.body.style.setProperty("--au-table-pad", "0.75rem"),
    );
    await expect.poll(pads).toEqual(Array(3).fill([16, 12, 12]));
  });
});

test.describe("table pinned names on a phone", () => {
  const open = async (
    page: import("@playwright/test").Page,
    { width, columns }: { width: number; columns: 2 | 4 },
  ) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(`${TITLE}--pinned-long-names`), {
      waitUntil: "load",
    });
    const table = page.locator('[data-slot="table"]').first();
    await expect(table.locator("[data-pin-cap]")).toHaveCount(1);
    if (columns === 2)
      await table.evaluate((root) => {
        for (const row of root.querySelectorAll("tr")) {
          row.children[2]!.remove();
          row.children[1]!.remove();
        }
      });
    return table;
  };

  test("a name uses the room the other columns leave, in a button too", async ({
    page,
  }) => {
    const table = await open(page, { width: 320, columns: 2 });
    await expect(table).toHaveAttribute("data-scroll", "fit");
    await expect(table.locator("[data-pin-cap]")).toHaveCount(1);
    for (const inButton of [false, true]) {
      const [text, cell] = await table
        .locator('[data-testid="i3"] th')
        .evaluate((th: HTMLElement, wrap) => {
          const name = th.querySelector('[data-slot="table-pin-text"]')!;
          const s = getComputedStyle(th);
          const room =
            th.clientWidth -
            parseFloat(s.paddingLeft) -
            parseFloat(s.paddingRight);
          if (wrap) {
            const button = document.createElement("button");
            button.dataset["slot"] = "table-row-action";
            th.dataset["leads"] = "";
            name.replaceWith(button);
            button.append(name);
          }
          return [name.getBoundingClientRect().width, room];
        }, inButton);
      expect(text!, `in a button: ${inButton}`).toBeGreaterThanOrEqual(
        cell! - 1,
      );
    }
  });

  test("a cap at the content does not feed on its own width", async ({
    page,
  }) => {
    const table = await open(page, { width: 320, columns: 2 });
    const box = () =>
      table
        .locator('[data-slot="table-scroll"]')
        .evaluate((el: HTMLElement) =>
          el.style.getPropertyValue("--au-table-box"),
        );
    const before = await box();
    await table.evaluate((el: HTMLElement) =>
      el.style.setProperty("--au-table-max-width", "max-content"),
    );
    await page.waitForTimeout(200);
    expect(await box()).toBe(before);
  });

  test("a row that grows leaves the place scrolled to", async ({ page }) => {
    const table = await open(page, { width: 390, columns: 4 });
    const seen = await table.evaluate(async (root) => {
      const frames = async () => {
        for (let i = 0; i < 4; i++)
          await new Promise((done) => requestAnimationFrame(done));
      };
      // Short words: without the cap the column, and the table, is narrower.
      for (const name of root.querySelectorAll('[data-slot="table-pin-text"]'))
        name.textContent = "Ada Bea Cleo Dora Edda Finn Gia Hal Ida";
      await frames();
      const scroller = root.querySelector<HTMLElement>(
        '[data-slot="table-scroll"]',
      )!;
      scroller.scrollLeft = scroller.scrollWidth;
      const before = scroller.scrollLeft;
      scroller.removeAttribute("data-pin-cap");
      const uncapped = scroller.scrollWidth - scroller.clientWidth;
      scroller.setAttribute("data-pin-cap", "");
      scroller.scrollLeft = before;
      root.querySelector<HTMLElement>("tbody td")!.style.height = "120px";
      await frames();
      return { before, uncapped, after: scroller.scrollLeft };
    });
    // Else nothing would move the place, and the test would prove nothing.
    expect(seen.uncapped).toBeGreaterThan(0);
    expect(seen.uncapped).toBeLessThan(seen.before - 5);
    expect(seen.after).toBeCloseTo(seen.before, 0);
  });
});

test.describe("table rows, the band and the air", () => {
  test.use({ viewport: { width: 1440, height: 1200 } });

  test("the hover band shows where a press does something", async ({
    page,
  }) => {
    await page.goto(storyUrl(`${TITLE}--row-hover`), { waitUntil: "load" });
    const tables = page.locator('[data-slot="table"]');
    await tables.first().waitFor();
    for (const [index, tints] of [
      [0, 2],
      [1, 0],
      [2, 2],
    ] as const) {
      const row = tables.nth(index).locator("tbody tr").first();
      await row.hover();
      for (const cell of await row.evaluate(layers))
        expect(cell.tints, `table ${index}`).toBe(tints);
    }
    const select = page.locator('[data-testid="select-row"]').first();
    await select.hover();
    expect((await select.evaluate(layers))[0]!.tints).toBe(2);
    const form = page.locator('[data-testid="form-row"]');
    await form.hover();
    expect((await form.evaluate(layers))[0]!.tints).toBe(0);
    // A switch acts on its own, not on the row.
    const settings = page.locator('[data-testid="switch-row"]');
    await expect(settings.getByRole("switch")).toBeVisible();
    await settings.hover();
    for (const cell of await settings.evaluate(layers))
      expect(cell.tints, "a row with a switch").toBe(0);
  });

  test("two lines keep 8 px to the hairlines, and none with a zero", async ({
    page,
  }) => {
    await page.goto(storyUrl(`${TITLE}--two-lines`), { waitUntil: "load" });
    const rows = page.locator('[data-testid="i1"]');
    await rows.first().waitFor();
    const air = await rows.evaluateAll((all) =>
      all.map((row) => {
        const s = getComputedStyle(row.querySelector("td")!);
        return [parseFloat(s.paddingTop), parseFloat(s.paddingBottom)];
      }),
    );
    expect(air).toEqual([
      [8, 8],
      [0, 0],
    ]);
  });

  test("a capped plain table starts under its card's title, or centres on request", async ({
    page,
  }) => {
    for (const width of [1440, 3440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(storyUrl(`${TITLE}--few-columns`), { waitUntil: "load" });
      const cards = page.locator('[data-testid="wide-card"]');
      await cards.first().waitFor();
      const [start, centre] = await cards.evaluateAll((all) =>
        all.map((card) => {
          const c = card.getBoundingClientRect();
          const t = card
            .querySelector('[data-slot="table"]')!
            .getBoundingClientRect();
          return [t.left - c.left, c.right - t.right, t.width];
        }),
      );
      expect(start![0]).toBeCloseTo(0, 0);
      expect(start![2]).toBeLessThan(600);
      expect(Math.abs(centre![0]! - centre![1]!)).toBeLessThanOrEqual(1);
    }
  });
});

// The `keep` rules of the upgrade note `table-fit`; change both together.
const KEEP = [
  ":root { --au-table-pad: 0.75rem; --au-table-pad-block: 0rem; --au-table-pin-max: 100vw; }",
  '.au-table.au-table.au-table.au-table.au-table.au-table [data-slot="table-pin-text"] { display: contents; overflow-wrap: inherit; white-space: inherit; }',
  '.au-table.au-table[data-variant="plain"]:not([data-justify]) { margin-inline: auto; }',
  '@media (hover: hover) and (pointer: fine) { .au-table tbody tr[data-slot="table-row"]:not([aria-disabled], [data-tone]):hover > :is(th, td) { background-image: linear-gradient(var(--au-state-hover), var(--au-state-hover)); background-color: var(--au-table-ground); } }',
];

test.describe("table names with room, and the kept look", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test("a pinned name is whole while the table fits, also capped at its content", async ({
    page,
  }) => {
    await page.goto(storyUrl(`${TITLE}--pinned-long-names`), {
      waitUntil: "load",
    });
    const table = page.locator('[data-slot="table"]').first();
    await expect(table).toHaveAttribute("data-scroll", "fit");
    for (const cap of ["none", "max-content"]) {
      await table.evaluate(
        (el: HTMLElement, value) =>
          el.style.setProperty("--au-table-max-width", value),
        cap,
      );
      await page.waitForTimeout(100);
      await expect(table.locator("[data-pin-cap]")).toHaveCount(0);
      await expect(table.locator("tbody th[title]")).toHaveCount(0);
    }
  });

  test("a row of one line keeps its height at every density", async ({
    page,
  }) => {
    await page.goto(storyUrl(`${TITLE}--row-hover`), { waitUntil: "load" });
    const table = page.locator('[data-slot="table"]').nth(1);
    await table.waitFor();
    for (const [density, height] of [
      ["comfortable", 40],
      ["compact", 32],
    ] as const) {
      const rows = await table.evaluate((el, value) => {
        el.setAttribute("data-aurora-density", value);
        return [...el.querySelectorAll("tbody tr")].map(
          (row) => row.getBoundingClientRect().height,
        );
      }, density);
      for (const row of rows) expect(row, density).toBeCloseTo(height, 0);
    }
  });

  test("the upgrade note's rules bring the earlier look back", async ({
    page,
  }) => {
    const keep = `@layer aurora.components { ${KEEP.join("\n")} }`;

    await page.goto(storyUrl(`${TITLE}--row-hover`), { waitUntil: "load" });
    await page.addStyleTag({
      content: `@layer aurora.components { [data-testid="own-ground"] td { background-color: rgb(1, 2, 3); } }\n${keep}`,
    });
    const row = page.locator('[data-slot="table"]').nth(1).locator("tbody tr");
    await row
      .first()
      .evaluate((el) => el.setAttribute("data-testid", "own-ground"));
    const painted = (await row.first().evaluate(layers)).at(-1)!.ground;
    expect(painted).toBe("rgb(1, 2, 3)");
    await row.first().hover();
    const kept = await row.first().evaluate(layers);
    for (const cell of kept) expect(cell.tints).toBe(1);
    // As before, the band lies on the table's ground, not on a cell's own.
    expect(kept.at(-1)!.ground).not.toBe(painted);

    await page.goto(storyUrl(`${TITLE}--few-columns`), { waitUntil: "load" });
    await page.addStyleTag({ content: keep });
    const card = page.locator('[data-testid="wide-card"]').first();
    const [start, end] = await card.evaluate((el) => {
      const c = el.getBoundingClientRect();
      const t = el
        .querySelector('[data-slot="table"]')!
        .getBoundingClientRect();
      return [t.left - c.left, c.right - t.right];
    });
    expect(Math.abs(start! - end!)).toBeLessThanOrEqual(1);

    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(storyUrl(`${TITLE}--pinned-long-names`), {
      waitUntil: "load",
    });
    await page.addStyleTag({ content: keep });
    const name = page.locator('[data-testid="i3"] th').first();
    // The cap is asked for here, and the kept rules undo it.
    await expect(page.locator("[data-pin-cap]").first()).toBeAttached();
    expect(
      await name.evaluate((th) => {
        const text = th.querySelector('[data-slot="table-pin-text"]')!;
        return [
          getComputedStyle(text).display,
          getComputedStyle(th).paddingTop,
          getComputedStyle(th).paddingRight,
        ];
      }),
    ).toEqual(["contents", "0px", "12px"]);
  });
});
