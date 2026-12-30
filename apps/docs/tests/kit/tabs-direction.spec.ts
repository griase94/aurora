/**
 * Tabs in a browser: the strip right to left, and its chevrons and tabs under
 * a finger. The logic has unit tests; scroll positions, masks and hit areas
 * need a layout.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const OVERFLOW = "components-choice-tabs--overflow";
const RTL = "components-choice-tabs--rtl";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator('[role="tablist"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await frames(page);
}

/** Two frames: a strip answers a scroll or a resize in the next one. */
const frames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

/** Turns the page right to left and lets every strip measure again. */
async function turnRtl(page: Page) {
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
    for (const strip of document.querySelectorAll<HTMLElement>(
      '[role="tablist"]',
    )) {
      // A size change is what the strip measures on, so its room shrinks,
      // however wide the look and its frame make it.
      const room = strip.parentElement!;
      room.style.maxInlineSize = `${room.offsetWidth - 16}px`;
    }
  });
  await frames(page);
}

test("right to left, the strip rests on its active tab and fades the edges that hide tabs", async ({
  page,
}) => {
  await open(page, OVERFLOW);
  await turnRtl(page);
  const strips = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[role="tablist"]')].map(
      (strip) => {
        const box = strip.getBoundingClientRect();
        const tab = strip.querySelector<HTMLElement>('[aria-selected="true"]')!;
        const label = tab.querySelector("span")!.getBoundingClientRect();
        return {
          scrollLeft: strip.scrollLeft,
          left: label.left - box.left,
          right: box.right - label.right,
        };
      },
    ),
  );
  expect(strips.length).toBeGreaterThanOrEqual(2);
  for (const s of strips) {
    expect(s.scrollLeft).toBeLessThan(0);
    expect(s.left).toBeGreaterThanOrEqual(0);
    expect(s.right).toBeGreaterThanOrEqual(0);
  }

  // At its start a strip hides tabs at the left: the mask fades to the left.
  const mask = await page.evaluate(async () => {
    const strip = document.querySelector<HTMLElement>('[role="tablist"]')!;
    strip.scrollTo({ left: 0, behavior: "instant" });
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    return {
      overflow: strip.dataset["overflow"],
      image: getComputedStyle(strip).maskImage,
    };
  });
  expect(mask.overflow).toBe("end");
  expect(mask.image).toContain("to left");
});

test("right to left, the rule lies under the active tab", async ({ page }) => {
  await open(page, RTL);
  const strip = page.locator('[role="tablist"]').first();
  await expect
    .poll(() =>
      strip.evaluate((el) => {
        const rule = el
          .querySelector('[data-slot="tab-indicator"]')!
          .getBoundingClientRect();
        const tab = el
          .querySelector('[aria-selected="true"]')!
          .getBoundingClientRect();
        // The rule is measured in whole pixels, a tab's edges are not.
        return [rule.left - tab.left, tab.right - rule.right].every(
          (inset) => Math.abs(inset - 8) < 1,
        );
      }),
    )
    .toBe(true);
});

for (const width of [390, 768]) {
  test.describe(`under a finger at ${width}`, () => {
    test.use({
      viewport: { width, height: 844 },
      hasTouch: true,
      isMobile: true,
    });

    test("a chevron covers the transparent run and no more", async ({
      page,
    }) => {
      await open(page, OVERFLOW);
      const chevrons = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            '[data-slot="tabs-scroll"]:not([hidden])',
          ),
        ].map((c) => {
          const strip =
            c.parentElement!.querySelector<HTMLElement>('[role="tablist"]')!;
          const s = strip.getBoundingClientRect();
          const r = c.getBoundingClientRect();
          const side = c.dataset["side"]!;
          return {
            width: r.width,
            height: r.height,
            hull: getComputedStyle(c, "::after").content,
            reach: side === "start" ? r.right - s.left : s.right - r.left,
            run: parseFloat(strip.style.getPropertyValue(`--hide-${side}`)),
          };
        }),
      );
      expect(chevrons.length).toBeGreaterThan(0);
      for (const c of chevrons) {
        expect(c.width).toBeCloseTo(28, 0);
        expect(c.height).toBeGreaterThanOrEqual(40);
        expect(c.hull).toBe("none");
        expect(c.reach).toBeLessThanOrEqual(c.run + 0.5);
      }
    });

    test("every tab answers a 44 px touch once it is in view", async ({
      page,
    }) => {
      await open(page, OVERFLOW);
      const tabs = page.locator('[role="tab"]');
      const count = await tabs.count();
      expect(count).toBeGreaterThanOrEqual(8);
      for (let i = 0; i < count; i++) {
        await tabs.nth(i).evaluate((el) =>
          el.scrollIntoView({
            block: "center",
            inline: "center",
            behavior: "instant",
          }),
        );
        await frames(page);
        const misses = await tabs.nth(i).evaluate((el) => {
          const r = el.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          return [
            [-21, -21],
            [21, -21],
            [-21, 21],
            [21, 21],
          ].filter(([dx, dy]) => {
            const hit = document.elementFromPoint(x + dx!, y + dy!);
            return !hit || !el.contains(hit);
          });
        });
        expect(misses, `tab ${i}`).toEqual([]);
      }
    });
  });
}

test("in a flex row the strip shrinks instead of pushing its neighbour out", async ({
  page,
}) => {
  await open(page, OVERFLOW);
  const overflow = await page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>(
      '[data-slot="tabs"][data-variant="underline"]',
    )!;
    const row = document.createElement("div");
    row.style.cssText = "display: flex; inline-size: 12rem";
    frame.before(row);
    const neighbour = document.createElement("span");
    neighbour.textContent = "Neighbour";
    row.append(frame, neighbour);
    return row.scrollWidth - row.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
});

test("forced colours: no mask fades the labels", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, OVERFLOW);
  const strip = page.locator('[role="tablist"]').first();
  await expect(strip).toHaveAttribute("data-overflow", /.+/);
  expect(await strip.evaluate((el) => getComputedStyle(el).maskImage)).toBe(
    "none",
  );
});
