/**
 * Pinned chrome, measured in the browser: nothing is readable underneath a
 * pinned bar, above a sticky head, or beside or below the selection dock.
 *
 * - Every pinned surface is opaque (alpha 1) and has no backdrop blur.
 * - The SelectionBar dock stands at one y at the top, middle and end of the
 *   page (within 0.5px), at 320, 390, 768 and 1280.
 * - Every point of the window's bottom strip the dock spans belongs to the
 *   dock: no row shows beside the card or below it. The page has no sidebar
 *   and does not zero the shell's sidebar tokens either (they keep their
 *   theme values): the dock's ground starts at the window's edge.
 * - Under reduced motion the dock moves by opacity alone, entering and
 *   leaving.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const DOCK = "components-actions-selectionbar--dock-open";
const DOCK_LEAVING = "components-actions-selectionbar--dock-leaving";
const STICKY_BAR = "components-page-frames-stickyactionbar--playground";
const COLUMN_HEAD = "components-data-display-entitylist--column-header";
const TABLE_STUCK = "components-data-display-table--sticky-head-stuck";
const TABLE_STICKY = "components-data-display-table--sticky-head";

/** Alpha and backdrop filter of an element's own fill. */
async function surface(page: Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el);
      const bg = cs.backgroundColor;
      const slash = /\/\s*([\d.]+%?)\s*\)$/.exec(bg);
      const rgba = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(bg);
      const raw = slash?.[1] ?? rgba?.[1] ?? "1";
      const alpha = raw.endsWith("%") ? parseFloat(raw) / 100 : parseFloat(raw);
      return { bg, alpha, backdrop: cs.backdropFilter || "none" };
    });
}

/** The dock's settled top: after its entrance has finished. */
async function settledDockTop(page: Page): Promise<number> {
  return page.locator('[data-slot="selection-dock"]').evaluate(async (el) => {
    await Promise.all(
      el.getAnimations({ subtree: true }).map((a) => a.finished),
    );
    await new Promise((r) => setTimeout(r, 600));
    return el
      .querySelector('[data-slot="selection-bar"]')!
      .getBoundingClientRect().top;
  });
}

test.describe("pinned surfaces are opaque, without blur", () => {
  test("the dock at 390 and its card at 1280, the stuck ListHead bar at 390", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(storyUrl(DOCK), { waitUntil: "load" });
    await expect(
      page.locator('[data-slot="list-head-bar"][data-stuck]'),
    ).toHaveCount(1);
    for (const sel of [
      '[data-slot="selection-dock"]',
      '[data-slot="list-head-bar"]',
    ]) {
      const s = await surface(page, sel);
      expect(s.alpha, `${sel} ${s.bg}`).toBe(1);
      expect(s.backdrop, sel).toBe("none");
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    const card = await surface(
      page,
      '[data-slot="selection-dock"] [data-slot="selection-bar"]',
    );
    expect(card.alpha, card.bg).toBe(1);
    expect(card.backdrop).toBe("none");
    const ground = await surface(page, '[data-slot="selection-dock"]');
    expect(ground.alpha, ground.bg).toBe(1);
  });

  test("StickyActionBar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(storyUrl(STICKY_BAR), { waitUntil: "load" });
    const s = await surface(page, '[data-slot="sticky-action-bar"]');
    expect(s.alpha, s.bg).toBe(1);
    expect(s.backdrop).toBe("none");
  });

  test("EntityList's column head, stuck", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(storyUrl(COLUMN_HEAD), { waitUntil: "load" });
    await page
      .getByTestId("entity-list-header-scroller")
      .evaluate((el) => el.scrollTo(0, 400));
    const head = page.locator('[data-slot="entity-list-header"]');
    await expect(head).toHaveAttribute("data-stuck", "");
    const s = await surface(page, '[data-slot="entity-list-header"]');
    expect(s.alpha, s.bg).toBe(1);
    expect(s.backdrop).toBe("none");
  });

  test("the Table's head, stuck: opaque, square corners", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(storyUrl(TABLE_STUCK), { waitUntil: "load" });
    const table = page.locator('[data-slot="table"][data-head-stuck]');
    await expect(table).toHaveCount(1);
    const s = await surface(
      page,
      '[data-slot="table"][data-head-stuck] thead th',
    );
    expect(s.alpha, s.bg).toBe(1);
    expect(s.backdrop).toBe("none");
    const corners = await table.locator("thead th").evaluateAll((ths) =>
      ths.map((th) => {
        const cs = getComputedStyle(th);
        return [cs.borderStartStartRadius, cs.borderStartEndRadius];
      }),
    );
    for (const c of corners) expect(c).toEqual(["0px", "0px"]);
  });

  test("the Table's head in a scroller of its own: stuck once its rows run under it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(storyUrl(TABLE_STICKY), { waitUntil: "load" });
    const table = page
      .locator('[data-slot="table"][data-scroll="own"]')
      .first();
    await expect(table).not.toHaveAttribute("data-head-stuck", "");
    await table.evaluate((el) => {
      const scroller = [...el.querySelectorAll<HTMLElement>("*")].find(
        (n) =>
          n.scrollHeight > n.clientHeight + 1 &&
          getComputedStyle(n).overflowY !== "visible",
      )!;
      scroller.scrollTo(0, 160);
    });
    await expect(table).toHaveAttribute("data-head-stuck", "");
    const s = await surface(
      page,
      '[data-slot="table"][data-scroll="own"][data-head-stuck] thead th',
    );
    expect(s.alpha, s.bg).toBe(1);
  });
});

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [768, 1024],
  [1280, 800],
] as const) {
  test(`the dock stands at one y at the top, middle and end of the page at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(storyUrl(DOCK), { waitUntil: "load" });
    // No sidebar override on the page: the theme's sidebar width is not 0.
    const sidebar = await page
      .getByTestId("dock-demo")
      .evaluate((el) =>
        getComputedStyle(el).getPropertyValue("--sidebar-w").trim(),
      );
    expect(sidebar).not.toMatch(/^(0|0px)?$/);
    const tops: number[] = [];
    for (const to of ["top", "middle", "end"] as const) {
      await page.evaluate((where) => {
        const end = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(
          0,
          where === "top" ? 0 : where === "end" ? end : Math.round(end / 2),
        );
      }, to);
      tops.push(await settledDockTop(page));
    }
    expect(
      Math.max(...tops) - Math.min(...tops),
      tops.join(", "),
    ).toBeLessThanOrEqual(0.5);

    // Nothing readable beside or below it: every point of the strip from the
    // dock's top to the window's bottom edge belongs to the dock.
    const strays = await page.evaluate(() => {
      const dock = document.querySelector<HTMLElement>(
        '[data-slot="selection-dock"]',
      )!;
      const r = dock.getBoundingClientRect();
      const out: string[] = [];
      for (let y = Math.ceil(r.top) + 1; y < window.innerHeight; y += 4)
        for (let x = 1; x < window.innerWidth; x += 12) {
          const hit = document.elementFromPoint(x, y);
          if (hit && !dock.contains(hit)) out.push(`${x},${y} ${hit.tagName}`);
        }
      return out;
    });
    expect(strays, strays.slice(0, 5).join("; ")).toEqual([]);
  });
}

test("under reduced motion the dock comes and goes without travel", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const id of [DOCK, DOCK_LEAVING]) {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(storyUrl(id), { waitUntil: "load" });
      const dock = page.locator('[data-slot="selection-dock"]');
      if (id === DOCK_LEAVING)
        await expect(dock).not.toHaveAttribute("data-open", "");
      const t = await dock.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { translate: cs.translate, transform: cs.transform };
      });
      expect(t.translate, `${id} at ${width}`).toBe("none");
      expect(t.transform).toBe("none");
    }
  }
});
