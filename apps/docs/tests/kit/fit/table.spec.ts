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
