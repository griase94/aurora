/**
 * Saved views overflow by scrolling, at every width (owner decision, 02.11.2026:
 * the tabs stay one row however many views there are, and the strip scrolls
 * instead of wrapping or widening the page).
 *
 * The ViewTabs Overflow story holds twelve long German view names. At 390,
 * 768 and 1440: the strip never wraps and never widens the page, the active
 * view rests whole between the edge fades, the actions („+ Ansicht“, the
 * bin, „geändert“) stand outside the scroller, and the arrow keys walk the
 * strip with every focused tab whole in view.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = storyUrl("components-data-display-list-query-viewtabs--overflow");

async function open(page: Page) {
  await page.goto(STORY, { waitUntil: "load" });
  await page.locator('[data-state-frame] [role="tablist"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  // Let each strip's ResizeObserver settle its rest.
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}

/** How far the tab's label box sits inside its strip's visible box, each side. */
async function clearance(page: Page, frame: string, selector: string) {
  return page.locator(`[data-state-frame="${frame}"]`).evaluate((root, sel) => {
    const strip = root.querySelector<HTMLElement>('[role="tablist"]')!;
    const tab = root.querySelector<HTMLElement>(sel)!;
    const label = tab.querySelector<HTMLElement>("span") ?? tab;
    const s = strip.getBoundingClientRect();
    const l = label.getBoundingClientRect();
    return { start: l.left - s.left, end: s.right - l.right };
  }, selector);
}

for (const width of [390, 768, 1440]) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("the strip scrolls on one line and never widens the page", async ({
      page,
    }) => {
      await open(page);
      const facts = await page.evaluate(() => {
        const strips = [
          ...document.querySelectorAll<HTMLElement>('[role="tablist"]'),
        ];
        return {
          pageOverflow:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
          strips: strips.map((s) => ({
            scrolls: s.scrollWidth > s.clientWidth + 1,
            tops: new Set(
              [...s.querySelectorAll<HTMLElement>('[role="tab"]')].map((t) =>
                Math.round(t.offsetTop),
              ),
            ).size,
          })),
        };
      });
      expect(facts.pageOverflow).toBeLessThanOrEqual(0);
      for (const s of facts.strips) {
        expect(
          s.scrolls,
          "twelve long names overflow, so the strip scrolls",
        ).toBe(true);
        expect(s.tops, "every tab on one line").toBe(1);
      }
    });

    test("the active view rests whole, clear of the edge chevrons", async ({
      page,
    }) => {
      await open(page);
      for (const [frame, id] of [
        ["middle", "lang-7"],
        ["end", "lang-12"],
      ] as const) {
        const c = await clearance(page, frame, `[data-tab-id="${id}"]`);
        // 1.75rem chevron run plus the shortest gradient's start.
        expect(c.start, `${frame}: leading clearance`).toBeGreaterThanOrEqual(
          28,
        );
        expect(c.end, `${frame}: trailing clearance`).toBeGreaterThanOrEqual(0);
        if (frame === "middle") expect(c.end).toBeGreaterThanOrEqual(28);
      }
    });

    test("only an edge with more behind it fades and gets a chevron", async ({
      page,
    }) => {
      await open(page);
      const chevrons = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[data-state-frame]")].map(
          (f) => ({
            id: f.dataset["stateFrame"],
            start: !f.querySelector<HTMLElement>(
              '[data-slot="tabs-scroll"][data-side="start"]',
            )!.hidden,
            end: !f.querySelector<HTMLElement>(
              '[data-slot="tabs-scroll"][data-side="end"]',
            )!.hidden,
          }),
        ),
      );
      expect(chevrons.find((c) => c.id === "start")).toMatchObject({
        start: false,
        end: true,
      });
      expect(chevrons.find((c) => c.id === "middle")).toMatchObject({
        start: true,
        end: true,
      });
      expect(chevrons.find((c) => c.id === "end")).toMatchObject({
        start: true,
        end: false,
      });
    });

    test("the actions stand outside the scroller", async ({ page }) => {
      await open(page);
      for (const testId of ["list-query-view-add", "list-query-view-delete"]) {
        const inside = await page
          .locator(`[data-state-frame="middle"] [data-testid="${testId}"]`)
          .evaluate((el) => !!el.closest('[role="tablist"]'));
        expect(inside, testId).toBe(false);
      }
      const dirty = page.locator(
        '[data-state-frame="end"] [data-testid="list-query-view-dirty-menu"]',
      );
      expect(
        await dirty.evaluate((el) => !!el.closest('[role="tablist"]')),
      ).toBe(false);
    });

    test("the arrow keys walk the strip, every focused tab whole in view", async ({
      page,
    }) => {
      await open(page);
      const frame = page.locator('[data-state-frame="start"]');
      await frame.locator('[role="tab"]').first().focus();
      for (let i = 1; i <= 12; i++) {
        await page.keyboard.press("ArrowRight");
        const focusedId = await page.evaluate(
          () => (document.activeElement as HTMLElement).dataset["tabId"],
        );
        expect(focusedId).toBe(`lang-${i}`);
        // Whole in the strip, and never under a chevron's run, once the
        // strip has come to rest (a glide takes a few frames).
        await expect
          .poll(
            async () => {
              const c = await clearance(
                page,
                "start",
                `[data-tab-id="lang-${i}"]`,
              );
              const shown = await frame.evaluate((f) => ({
                start: !f.querySelector<HTMLElement>(
                  '[data-slot="tabs-scroll"][data-side="start"]',
                )!.hidden,
                end: !f.querySelector<HTMLElement>(
                  '[data-slot="tabs-scroll"][data-side="end"]',
                )!.hidden,
              }));
              return (
                c.start >= (shown.start ? 28 : 0) &&
                c.end >= (shown.end ? 28 : 0)
              );
            },
            { message: `lang-${i} whole in view`, timeout: 3000 },
          )
          .toBe(true);
      }
    });
  });
}
