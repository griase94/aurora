/**
 * Geometry the eye checks first, as numbers.
 *
 * - The ledger's gutter: from 48rem the meta column starts 24px after the
 *   title track on every row (a 0px gutter fused long titles with the date).
 * - Phone selection mode never cuts its own count („2 ausgewä…").
 * - A pill beside a row's name sits where its list says.
 * - Without a page frame the head, the figures and the list stop at the list
 *   measure; a page frame lifts it.
 * - A facts label stays whole in a narrow card, and its value is not cut.
 *
 * The application's own components (its tab bar, sidebar, ledger rows and
 * bulk bar) are measured by the application's own tests, against the
 * stories it serves.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

for (const id of ["patterns-list-page--compose"]) {
  test(`${id}: the meta column starts 24px after the title track at 1440`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(storyUrl(id), {
      waitUntil: "load",
    });
    await page.locator('[data-slot="entity-row-meta"]').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const gaps = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '[data-slot="entity-row-grid"]',
        ),
      ]
        .filter((g) => !g.hasAttribute("data-row-head"))
        .map((g) => {
          const title = g.querySelector<HTMLElement>(
            '[data-slot="entity-row-title"]',
          )!;
          const meta = g.querySelector<HTMLElement>(
            '[data-slot="entity-row-meta"]',
          )!;
          const sep = Number.parseFloat(
            getComputedStyle(meta).getPropertyValue("--meta-sep"),
          );
          const rem = Number.parseFloat(
            getComputedStyle(document.documentElement).fontSize,
          );
          // The meta's first `sep` px are its clipped dot strip.
          return (
            meta.getBoundingClientRect().left +
            sep * rem -
            title.getBoundingClientRect().right
          );
        }),
    );
    expect(gaps.length).toBeGreaterThan(0);
    for (const gap of gaps) expect(Math.round(gap)).toBe(24);
  });
}

for (const width of [320, 390]) {
  test(`patterns-list-page--states: selection mode keeps its count whole at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(storyUrl("patterns-list-page--states"), {
      waitUntil: "load",
    });
    const count = page.locator('[data-testid="selection-count"]').first();
    await count.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const r = await count.evaluate((el) => ({
      text: el.textContent?.trim(),
      cut:
        el.scrollWidth > el.clientWidth + 0.5 ||
        getComputedStyle(el).textOverflow === "ellipsis",
    }));
    expect(r.text).toBe("2 ausgewählt");
    expect(r.cut).toBe(false);
  });
}

for (const width of [320, 390, 1440]) {
  test(`patterns-list-page--compose: the head's meta facts stay whole and dotted once at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl("patterns-list-page--compose"), {
      waitUntil: "load",
    });
    const meta = page.locator('[data-slot="list-head-meta"]').first();
    await meta.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const r = await meta.evaluate((el) => {
      const facts = [
        ...el.querySelectorAll<HTMLElement>(":scope > [data-meta-fact]"),
      ];
      return {
        texts: facts.map((f) => f.textContent?.replace(/\s+/g, " ").trim()),
        // A fact never breaks inside itself: one line box each.
        split: facts.filter((f) => f.getClientRects().length > 1).length,
        cut: el.scrollWidth > el.clientWidth + 0.5,
      };
    });
    expect(r.texts.length).toBeGreaterThan(1);
    for (const t of r.texts) expect(t).toMatch(/\S/);
    expect(r.split).toBe(0);
    expect(r.cut).toBe(false);
  });
}

for (const width of [768, 1024, 1440]) {
  test(`components-data-display-entitylist--states: a loading row has the real row's height and money column at ${width}`, async ({
    page,
  }) => {
    // The EntityList's rows are links, so each has the 44px action cell from
    // 30rem (the chevron, 40px tall on a desk). A skeleton row without that
    // cell was 52px against 56 and set its amount ~2.5rem further right, so
    // the list jumped when the rows arrived.
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl("components-data-display-entitylist--states"), {
      waitUntil: "load",
    });
    await page.locator('[data-slot="skeleton-row"]').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const real = document.querySelector<HTMLElement>(
        '[data-slot="entity-list"]:not([data-loading]) [data-slot="entity-row"]',
      )!;
      const skel = document.querySelector<HTMLElement>(
        '[data-slot="skeleton-row"]',
      )!;
      const edge = (row: HTMLElement) => {
        const trail = row.querySelector<HTMLElement>(
          '[data-slot="entity-row-trail"]',
        );
        return trail ? trail.getBoundingClientRect().right : null;
      };
      return {
        realH: real.getBoundingClientRect().height,
        skelH: skel.getBoundingClientRect().height,
        realEdge: edge(real),
        skelEdge: edge(skel),
      };
    });
    expect(Math.abs(m.realH - m.skelH)).toBeLessThanOrEqual(1);
    if (m.realEdge !== null && m.skelEdge !== null) {
      expect(Math.abs(m.realEdge - m.skelEdge)).toBeLessThanOrEqual(1);
    }
  });
}

// A list puts a pill beside its name or under it, and the screen does what
// the list says (`data-title-extra`): a utility once beat the `beside` rule,
// so the attribute said beside while the pill sat under the name.
for (const width of [320, 360, 390, 768]) {
  test(`components-data-display-entityrow--states: the archived pill sits where the list says at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl("components-data-display-entityrow--states"), {
      waitUntil: "load",
    });
    await expect(page.locator("[data-row-fit]").first()).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const host = document.querySelector<HTMLElement>("[data-row-fit]")!;
      const title = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-slot="entity-row-title"]',
        ),
      ].find((t) => t.children.length > 1)!;
      const name = title.firstElementChild!;
      const range = document.createRange();
      range.selectNodeContents(name);
      const lines = [...range.getClientRects()];
      const pill = title.lastElementChild!.getBoundingClientRect();
      return {
        extra: host.getAttribute("data-title-extra"),
        firstTop: lines[0]!.top,
        lastBottom: lines[lines.length - 1]!.bottom,
        pillTop: pill.top,
        pillBottom: pill.bottom,
      };
    });
    if (r.extra === "below") {
      expect(r.pillTop).toBeGreaterThanOrEqual(r.lastBottom - 1);
    } else {
      // Beside (or everything fits): the pill shares the name's first line.
      expect(r.pillTop).toBeLessThan(r.firstTop + 12);
      expect(r.pillBottom).toBeGreaterThan(r.firstTop);
    }
  });
}

/** The edges of a story's list parts and the content box they stand in, at 3440. */
async function measureAt3440(page: Page, url: string, box: string) {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto(url, { waitUntil: "load" });
  await page.locator('[data-slot="entity-list"]').first().waitFor();
  return listEdges(page, box);
}

function listEdges(page: Page, box: string) {
  return page.evaluate((selector) => {
    const edges = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { start: r.left, end: r.right, width: r.width };
    };
    const at = (sel: string) => {
      const el = document.querySelector(sel);
      return el ? edges(el) : null;
    };
    const host = document.querySelector(selector)!;
    const cs = getComputedStyle(host);
    const r = edges(host);
    const start = r.start + parseFloat(cs.paddingLeft);
    const end = r.end - parseFloat(cs.paddingRight);
    return {
      box: { start, end, width: end - start },
      head: at('[data-testid="list-head-scope"]')!,
      list: at('[data-slot="entity-list"]')!,
      strip: at('[data-slot="stat-card-strip"]'),
    };
  }, box);
}

const WIDE_WINDOW = "components-data-display-listhead--wide-window";

for (const [measure, width] of [
  ["wide", 1680],
  ["list", 1200],
  ["none", null],
] as const) {
  test(`${WIDE_WINDOW}: head, figures and list share both edges at 3440, measure ${measure}`, async ({
    page,
  }) => {
    // The default runs without the arg: it is what an app gets with nothing set.
    const arg = measure === "wide" ? "" : `&args=measure:${measure}`;
    const m = await measureAt3440(
      page,
      `${storyUrl(WIDE_WINDOW)}${arg}`,
      "article:has([data-testid=list-head-scope])",
    );
    expect(m.head.width).toBeCloseTo(width ?? m.box.width, 0);
    if (width === null) expect(m.box.width).toBeGreaterThan(3000);
    // In the middle: as much room before it as after it.
    expect(m.head.start - m.box.start).toBeCloseTo(m.box.end - m.head.end, 0);
    for (const part of [m.list, m.strip!]) {
      expect(part.start).toBeCloseTo(m.head.start, 0);
      expect(part.end).toBeCloseTo(m.head.end, 0);
    }
  });
}

test(`${WIDE_WINDOW}: --au-list-center 0 keeps head, figures and list at the start edge at 3440`, async ({
  page,
}) => {
  const box = "article:has([data-testid=list-head-scope])";
  const url = (args: string) => `${storyUrl(WIDE_WINDOW)}&args=${args}`;
  const m = await measureAt3440(page, url("place:start"), box);
  expect(m.head.width).toBeCloseTo(1680, 0);
  expect(m.head.start).toBeCloseTo(m.box.start, 0);
  for (const part of [m.list, m.strip!]) {
    expect(part.start).toBeCloseTo(m.head.start, 0);
    expect(part.end).toBeCloseTo(m.head.end, 0);
  }
  // Without a cap there is nothing to centre.
  const all = await measureAt3440(page, url("measure:none"), box);
  expect(all.head.start).toBeCloseTo(all.box.start, 0);
  expect(all.head.width).toBeCloseTo(all.box.width, 0);
});

for (const [id, slot] of [
  ["components-data-display-entitylist--playground", "entity-list"],
  ["components-data-display-statcardstrip--playground", "stat-card-strip"],
] as const) {
  test(`${id}: on its own it stops at the list measure at 3440`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 3440, height: 1440 });
    await page.goto(storyUrl(id), { waitUntil: "load" });
    const part = page.locator(`[data-slot="${slot}"]`).first();
    await part.waitFor();
    const width = await part.evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeCloseTo(1680, 0);
  });
}

test("components-data-display-entitylist--playground: a width of the caller's own keeps its place at 3440", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto(storyUrl("components-data-display-entitylist--playground"), {
    waitUntil: "load",
  });
  const list = page.locator('[data-slot="entity-list"]').first();
  await list.waitFor();
  const start = () => list.evaluate((el) => el.getBoundingClientRect().left);
  const centred = await start();
  // The class as an app writes it; its declaration, should no page use it.
  await list.evaluate((el) => {
    el.classList.add("max-w-3xl");
    el.style.maxInlineSize = "48rem";
  });
  const own = await list.evaluate((el) => {
    const parent = el.parentElement!;
    return (
      el.getBoundingClientRect().left -
      parent.getBoundingClientRect().left -
      parseFloat(getComputedStyle(parent).paddingInlineStart)
    );
  });
  expect(own).toBeCloseTo(0, 0);
  expect(await start()).toBeLessThan(centred - 500);
});

test("components-data-display-listhead--rail: the head has one cap with its rail docked and without", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1000 });
  await page.goto(storyUrl("components-data-display-listhead--rail"), {
    waitUntil: "load",
  });
  const head = page.getByTestId("list-head-scope");
  await head.waitFor();
  const width = () => head.evaluate((el) => el.getBoundingClientRect().width);
  expect(await width()).toBeCloseTo(1680, 0);
  await page.setViewportSize({ width: 2239, height: 1000 });
  expect(await width()).toBeCloseTo(1680, 0);
});

test("patterns-list-page--playground: a page column keeps deciding the list's width at 3440", async ({
  page,
}) => {
  const column = '[data-slot="page-shell-column"]';
  const m = await measureAt3440(
    page,
    storyUrl("patterns-list-page--playground"),
    column,
  );
  // The list page's 1200px column less its 32px gutters.
  expect(m.box.width).toBeCloseTo(1136, 0);
  expect(m.list.width).toBeCloseTo(m.box.width, 0);
  expect(m.head.width).toBeCloseTo(m.box.width, 0);
  // A column wider than the list measure still fills.
  await page
    .locator('[data-slot="page-shell"]')
    .evaluate((el) => el.setAttribute("data-width", "full"));
  const full = await listEdges(page, column);
  expect(full.box.width).toBeCloseTo(2336, 0);
  expect(full.list.width).toBeCloseTo(full.box.width, 0);
  // A value on the PageShell itself reaches the parts.
  await page
    .locator('[data-slot="page-shell"]')
    .evaluate((el) => el.style.setProperty("--au-list-max-width", "50rem"));
  const own = await listEdges(page, column);
  expect(own.head.width).toBeCloseTo(800, 0);
  expect(own.list.width).toBeCloseTo(800, 0);
});

test(`${WIDE_WINDOW}: an app's own data-page-shell frame lifts the measure`, async ({
  page,
}) => {
  const frame = "article:has([data-testid=list-head-scope])";
  await measureAt3440(page, storyUrl(WIDE_WINDOW), frame);
  await page.locator(frame).evaluate((el) => {
    el.setAttribute("data-page-shell", "");
    el.style.width = "105rem";
  });
  const m = await listEdges(page, frame);
  // The frame less the story's 24px padding on each side.
  expect(m.box.width).toBeCloseTo(1632, 0);
  for (const part of [m.head, m.list, m.strip!])
    expect(part.width).toBeCloseTo(m.box.width, 0);
});

for (const rem of [16, 18, 22]) {
  test(`components-data-display-factstable--all-variants: a long label stays on one line in a ${rem}rem box`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(
      storyUrl("components-data-display-factstable--all-variants"),
      { waitUntil: "load" },
    );
    const table = page.locator('[data-slot="facts-table"]').first();
    await table.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const measured = await table.evaluate((el, width) => {
      el.style.inlineSize = `${width}rem`;
      // One label beside a short value takes a long word. Every value of the
      // table is measured at this width, its own and the long ones.
      const label = [...el.querySelectorAll("dt")].find(
        (dt) => dt.textContent?.trim() === "Eintritt",
      )!;
      label.textContent = "Leistungszeitraum";
      const text = document.createRange();
      text.selectNodeContents(label);
      const edge = el.getBoundingClientRect().right;
      return {
        lines: new Set([...text.getClientRects()].map((r) => r.top)).size,
        cut: [...el.querySelectorAll("dd")]
          .filter(
            (dd) =>
              dd.scrollWidth > dd.clientWidth ||
              dd.getBoundingClientRect().right > edge + 0.5,
          )
          .map((dd) => dd.textContent?.trim()),
      };
    }, rem);
    expect(measured).toEqual({ lines: 1, cut: [] });
  });
}

test("components-data-display-factstable--all-variants: in a 16rem box no value breaks inside a word or is cut", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    storyUrl("components-data-display-factstable--all-variants"),
    { waitUntil: "load" },
  );
  const table = page.locator('[data-slot="facts-table"]').first();
  await table.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const measured = await table.evaluate((el) => {
    el.style.inlineSize = "16rem";
    const edge = el.getBoundingClientRect().right;
    // A name, an e-mail address and a masked IBAN.
    return ["Huber, Anna", "anna.huber@example.de", "••••"].map((want) => {
      const value = [...el.querySelectorAll("dd")].find((dd) =>
        dd.textContent?.includes(want),
      )!;
      const nodes = document.createTreeWalker(value, NodeFilter.SHOW_TEXT);
      let split = 0;
      for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
        for (const word of node.textContent!.matchAll(/[^\s@.]+/g)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          if (range.getClientRects().length > 1) split += 1;
        }
      }
      return {
        want,
        split,
        cut:
          value.scrollWidth > value.clientWidth ||
          value.getBoundingClientRect().right > edge + 0.5,
      };
    });
  });
  for (const value of measured) {
    expect(value).toEqual({ want: value.want, split: 0, cut: false });
  }
});

for (const width of ["max-content", "auto", "7.5rem", "40%"]) {
  test(`components-data-display-factstable--label-width: a narrow card keeps two columns with ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      storyUrl("components-data-display-factstable--label-width"),
      { waitUntil: "load" },
    );
    const table = page.getByTestId("keyword-width");
    await table.waitFor();
    await page.evaluate(() => document.fonts.ready);
    const rows = await table.evaluate((el, value) => {
      el.style.setProperty("--facts-lbl", value);
      const edge = el.getBoundingClientRect();
      return [...el.querySelectorAll('[data-slot="kv"]')].map((row) => {
        const label = row.querySelector("dt")!.getBoundingClientRect();
        const fact = row.querySelector("dd")!.getBoundingClientRect();
        return {
          columns: getComputedStyle(row).gridTemplateColumns.split(" ").length,
          beside: fact.top < label.bottom && fact.left >= label.right,
          onRuler: Math.abs(fact.right - edge.right) < 1,
          // At least 6rem, and not the whole row for a short label.
          label: label.width >= 96 && label.width < edge.width / 2,
        };
      });
    }, width);
    // Rows of `rows` and a FactsRow, in the band between 15 and 20rem.
    expect(rows).toHaveLength(3);
    for (const row of rows)
      expect(row).toEqual({
        columns: 2,
        beside: true,
        onRuler: true,
        label: true,
      });
  });
}
