/**
 * Geometry the eye checks first, as numbers.
 *
 * - The ledger's gutter: from 48rem the meta column starts 24px after the
 *   title track on every row (a 0px gutter fused long titles with the date).
 * - Phone selection mode never cuts its own count („2 ausgewä…").
 * - A pill beside a row's name sits where its list says.
 * - A facts label stays whole in a narrow card, and its value is not cut.
 *
 * The application's own components (its tab bar, sidebar, ledger rows and
 * bulk bar) are measured by the application's own tests, against the
 * stories it serves.
 */
import { expect, test } from "@playwright/test";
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
