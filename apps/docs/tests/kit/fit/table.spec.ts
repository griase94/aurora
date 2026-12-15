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
