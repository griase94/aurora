/**
 * The robustness sweep for Progress, and what only a layout can show: every
 * stage is equally high, nothing moves under reduced motion, and right to left
 * the bar fills from the right.
 */
import { expect, test } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const PROGRESS = "components-feedback-progress";

const stories = [
  ...new Set([
    `${PROGRESS}--widths`,
    `${PROGRESS}--long-content`,
    ...pickFitStories([PROGRESS]),
  ]),
];

for (const c of fitCases("progress", stories, {})) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

test("hidden, running, finishing, failed and done are equally high", async ({
  page,
}) => {
  await openStory(page, `${PROGRESS}--one-height`);
  const jobs = await page.locator('[data-slot="progress"]').evaluateAll((els) =>
    els.map((el) => ({
      hidden: getComputedStyle(el).visibility === "hidden",
      height: el.getBoundingClientRect().height,
    })),
  );
  // The story: not shown yet, running, no share, finishing, failed, done.
  expect(jobs.map((job) => job.hidden)).toEqual([
    true,
    false,
    false,
    false,
    false,
    false,
  ]);
  for (const job of jobs)
    expect(Math.abs(job.height - jobs[0]!.height)).toBeLessThan(0.5);
});

test("a segment travels, and under reduced motion nothing does", async ({
  page,
}) => {
  const running = () =>
    page
      .locator('[data-slot="progress"]')
      .evaluate(
        (el) =>
          el
            .getAnimations({ subtree: true })
            .filter((animation) => animation.playState === "running").length,
      );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openStory(page, `${PROGRESS}--unknown`);
  expect(await running()).toBe(1);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStory(page, `${PROGRESS}--unknown`);
  expect(await running()).toBe(0);
  const track = (await page
    .locator('[data-slot="progress-track"]')
    .boundingBox())!;
  const stripes = (await page
    .locator('[data-slot="progress-travel"]')
    .boundingBox())!;
  expect(Math.abs(stripes.width - track.width)).toBeLessThan(0.5);
});

test("right to left the bar fills from the right", async ({ page }) => {
  await openStory(page, `${PROGRESS}--rtl`);
  const track = page.locator('[data-slot="progress-track"][data-fill="part"]');
  const outer = (await track.boundingBox())!;
  const inner = (await track
    .locator('[data-slot="progress-fill"]')
    .boundingBox())!;
  expect(
    Math.abs(inner.x + inner.width - (outer.x + outer.width)),
  ).toBeLessThan(0.5);
  expect(inner.width).toBeLessThan(outer.width / 2);
});

test("nearly full leaves a gap, and finishing does not", async ({ page }) => {
  await openStory(page, `${PROGRESS}--stages`);
  const gaps = await page
    .locator('[data-slot="progress-track"]')
    .evaluateAll((tracks) =>
      tracks.map(
        (track) =>
          track.getBoundingClientRect().right -
          track
            .querySelector('[data-slot="progress-fill"]')!
            .getBoundingClientRect().right,
      ),
    );
  // The story: no share, nothing, a part, 99.6 %, full, done, failed twice.
  expect(gaps).toHaveLength(8);
  expect(gaps[3]).toBeGreaterThanOrEqual(2);
  expect(gaps[4]).toBeLessThan(0.5);
  expect(gaps[5]).toBeLessThan(0.5);
});
