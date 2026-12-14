/**
 * The robustness sweep: one story, rendered across a sampled matrix of
 * viewport, container, text size, theme and pointer, and measured for what
 * must hold in every cell:
 *
 *  - no horizontal overflow of the page or the story root;
 *  - no clipped text (an ellipsis or line clamp is a choice, a cut is not);
 *  - no overlap of named parts (`[data-fit-part]` or the family's selectors);
 *  - coarse-pointer targets of at least 44 px.
 *
 * A family adds one file, `fit/<family>.spec.ts`, and calls `fitFamily` with
 * its stories. The convention: a family's Handbook page carries a "Widths"
 * story (the specimen in a row of narrow and wide boxes) and a "Containers"
 * story (the same inside container boxes); `pickFitStories` finds them by
 * title, so adding the story adds it to the sweep. Where a family has none
 * yet, list the stories that stand in for them.
 *
 * What the matrix is, and what a spec may cost, is in matrix.ts: a pairwise
 * sample of the 200 cells, at most 300 renders per spec, at most two workers,
 * at most four minutes. Run it like any kit spec:
 *
 *   pnpm kit:build && pnpm kit:test fit/<family>.spec.ts -- --workers=2
 */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyUrl } from "../_helpers/story-url";
import {
  COARSE_TARGET,
  measureClipped,
  measureOverflow,
  measureOverlap,
  measureTargets,
  type FitOptions,
} from "./assert";
import {
  FIT_BUDGET,
  assertFitBudget,
  cellsFor,
  workersWithinBudget,
  type FitCell,
} from "./matrix";

export type { FitOptions } from "./assert";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";

/**
 * The ids of a family's "Widths" and "Containers" stories: every story of the
 * given Handbook titles (sanitized, `components-actions-button`) whose name is
 * one of those two.
 */
export function pickFitStories(titles: string[]): string[] {
  const index = JSON.parse(
    readFileSync(join(STATIC_DIR, "index.json"), "utf8"),
  ) as { entries: Record<string, { id: string; type: string; name: string }> };
  return Object.values(index.entries)
    .filter(
      (e) =>
        e.type === "story" &&
        /^(widths|containers)$/i.test(e.name) &&
        titles.some((t) => e.id.startsWith(`${t}--`)),
    )
    .map((e) => e.id)
    .sort();
}

/** Opens a story in one cell and returns what is wrong there. */
async function measureCell(
  page: Page,
  id: string,
  cell: FitCell,
  options: FitOptions,
): Promise<string[]> {
  await page.setViewportSize({ width: cell.viewport, height: 900 });
  await page.goto(storyUrl(id, cell.theme), { waitUntil: "load" });
  await page.locator("#storybook-root").waitFor();
  await page.addStyleTag({
    content: [
      `html { font-size: ${cell.text}% !important; }`,
      // The specimen's box: the container width, never wider than the screen.
      `#storybook-root { inline-size: ${cell.container}rem; max-inline-size: 100%; container-type: inline-size; }`,
    ].join("\n"),
  });
  await page.evaluate(() => document.fonts.ready);
  const parts = ["[data-fit-part]", ...(options.parts ?? [])];
  const problems = [
    ...(await page.evaluate(measureOverflow)),
    ...(await page.evaluate(measureClipped, {
      allowClip: options.allowClip ?? [],
    })),
    ...(await page.evaluate(measureOverlap, { parts })),
    ...(cell.pointer === "coarse"
      ? await page.evaluate(measureTargets, {
          min: COARSE_TARGET,
          exempt: options.exemptTargets ?? [],
        })
      : []),
  ];
  return problems.map(
    (p) =>
      `${cell.viewport}px, ${cell.container}rem, ${cell.text}% text, ${cell.theme}, ${cell.pointer}: ${p}`,
  );
}

/**
 * Registers the sweep of one family: per story, one test with a fine pointer
 * and one with a coarse one (a touch context, where `pointer: coarse`
 * matches), each walking its share of the sampled matrix.
 */
export function fitFamily(
  family: string,
  stories: string[],
  options: FitOptions = {},
) {
  if (stories.length === 0)
    throw new Error(
      `fit/${family}: no story to sweep; add a "Widths" or "Containers" story, or list stories`,
    );
  assertFitBudget(stories.length);
  const started = Date.now();

  for (const pointer of ["fine", "coarse"] as const) {
    test.describe(`${family} fit, ${pointer} pointer`, () => {
      if (pointer === "coarse")
        test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      for (const id of stories) {
        test(`${id} holds across the matrix`, async ({ page }, info) => {
          expect(
            workersWithinBudget(info.config.workers),
            `fit specs run on at most ${FIT_BUDGET.workers} workers; pass --workers=${FIT_BUDGET.workers}`,
          ).toBe(true);
          test.setTimeout(FIT_BUDGET.seconds * 1000);
          const problems: string[] = [];
          for (const cell of cellsFor(pointer)) {
            if (Date.now() - started > FIT_BUDGET.seconds * 1000) {
              problems.push(`over the ${FIT_BUDGET.seconds} s time budget`);
              break;
            }
            problems.push(...(await measureCell(page, id, cell, options)));
          }
          expect(problems).toEqual([]);
        });
      }
    });
  }
}
