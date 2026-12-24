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
 * A family adds one file, `fit/<family>.spec.ts`, that registers the
 * `fitCases` of its stories (the spec file calls `test()` itself, see
 * `fitCases`). The convention: a family's Handbook page carries a "Widths"
 * story (the specimen in a row of narrow and wide boxes) and a "Containers"
 * story (the same inside container boxes); `pickFitStories` finds them by
 * title, so adding the story adds it to the sweep. Where a family has none
 * yet, list the stories that stand in for them.
 *
 * A story with problems today has them recorded (`runKnownFitCase`). The
 * records are the truth of the Linux CI container: its fonts and text metrics
 * differ from a Mac's by a pixel or two, which moves a width past a limit. On
 * Linux (or with `FIT_STRICT=1`) a case fails on a problem that is not
 * recorded and on a recorded one that no longer occurs. Elsewhere every check
 * runs and a mismatch is an annotation and a console line
 * ("fit record differs on <platform>"), not a failure. One problem is hard
 * everywhere: `webfont not loaded`, so a measurement never stands on the
 * fallback face.
 *
 * What the matrix is, and what a spec may cost, is in matrix.ts: a pairwise
 * sample of the 200 cells, at most 300 renders per spec, at most two workers,
 * at most four minutes. Run it like any kit spec:
 *
 *   pnpm kit:build && pnpm kit:test fit/<family>.spec.ts --workers=2
 */
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { storyUrl } from "../_helpers/story-url";
import {
  COARSE_TARGET,
  measureClipped,
  measureCollapsedContainers,
  measureOverflow,
  measureOverlap,
  measureTargets,
  type FitOptions,
} from "./assert";
import {
  FIT_BUDGET,
  assertFitBudget,
  cellsFor,
  sampledMatrix,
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
  // No build: nothing to pick (the stories' own skip says why, `storyUrl`).
  if (!existsSync(join(STATIC_DIR, "index.json"))) return [];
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

/**
 * Waits until the web fonts have loaded and the story's markup stands still
 * across two frames, as the switched-story check does (a fresh load reaches
 * `load` while Inter is still loading, and `fonts.ready` covers only the faces
 * requested so far). Without it a text-width problem depends on which face the
 * runner had by then. Returns false when 60 passes did not settle it. Markup
 * that stands still (innerHTML) is not layout that stands still: a size set by
 * a ResizeObserver or a transition can still move.
 */
async function settleFonts(page: Page): Promise<boolean> {
  return (await page.evaluate(`(async () => {
    const read = () => document.querySelector("#storybook-root").innerHTML;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    for (let pass = 0; pass < 60; pass += 1) {
      await document.fonts.ready;
      const before = read();
      await frame();
      await frame();
      if (read() === before && document.fonts.status === "loaded") return true;
    }
    return false;
  })()`)) as boolean;
}

/** The kit's web font family (tokens' tailwind.css). */
const WEB_FONT = "Inter Variable";

/** Whether the web font is on the page, and not only asked for. */
const webFontLoaded = (family: string): boolean =>
  document.fonts.check(`16px "${family}"`) &&
  [...document.fonts].some(
    (f) => f.family.replace(/["']/g, "") === family && f.status === "loaded",
  );

/** Opens a story in one cell and returns what is wrong there. */
async function measureCell(
  page: Page,
  id: string,
  cell: FitCell,
  options: FitOptions,
  onUnsettled: () => void,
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
  if (!(await settleFonts(page))) onUnsettled();
  const parts = ["[data-fit-part]", ...(options.parts ?? [])];
  const problems = [
    ...((await page.evaluate(webFontLoaded, WEB_FONT))
      ? []
      : ["webfont not loaded"]),
    ...(options.dir &&
    (await page.evaluate(() => document.documentElement.dir)) !== options.dir
      ? [`the page lost dir="${options.dir}"`]
      : []),
    ...(await page.evaluate(measureOverflow)),
    ...(await page.evaluate(measureClipped, {
      allowClip: options.allowClip ?? [],
    })),
    ...(await page.evaluate(measureOverlap, { parts })),
    ...(options.collapsedContainers
      ? await page.evaluate(measureCollapsedContainers)
      : []),
    ...(cell.pointer === "coarse"
      ? await page.evaluate(measureTargets, {
          min: COARSE_TARGET,
          exempt: options.exemptTargets ?? [],
          frames: options.targetFrames ?? [],
        })
      : []),
  ];
  return problems.map(
    (p) =>
      `${cell.viewport}px, ${cell.container}rem, ${cell.text}% text, ${cell.theme}, ${cell.pointer}${options.dir ? ", " + options.dir : ""}: ${p}`,
  );
}

/** One test of a family's sweep: a story, walked at the cells of one pointer kind. */
export type FitCase = {
  family: string;
  id: string;
  pointer: FitCell["pointer"];
  options: FitOptions;
  /** The `describe` title. */
  group: string;
  /** The test title. */
  title: string;
  /** What the spec hands to `test.use`: a touch context for a coarse pointer. */
  use: Parameters<typeof test.use>[0];
  /** When the family's sweep began, for the time budget. */
  started: number;
};

/**
 * The cases of one family: per story, one with a fine pointer and one with a
 * coarse one (a touch context, where `pointer: coarse` matches). The spec file
 * registers them itself, because Playwright, `--test-list` and the shard
 * dealer all name a test by the file that calls `test()`:
 *
 *   for (const c of fitCases("button", stories)) {
 *     test.describe(c.group, () => {
 *       test.use(c.use);
 *       test(c.title, ({ page }, info) => runFitCase(page, info, c));
 *     });
 *   }
 *
 * Throws when the family has no story or would render over the budget.
 */
export function fitCases(
  family: string,
  stories: string[],
  options: FitOptions = {},
): FitCase[] {
  if (stories.length === 0)
    throw new Error(
      `fit/${family}: no story to sweep; add a "Widths" or "Containers" story, or list stories`,
    );
  assertFitBudget(
    stories.length,
    options.cells?.length ?? sampledMatrix().length,
  );
  const started = Date.now();
  return (["fine", "coarse"] as const).flatMap((pointer) =>
    stories.map((id) => ({
      family,
      id,
      pointer,
      options,
      group: `${family} fit, ${pointer} pointer`,
      title: `${id} holds across the matrix`,
      use:
        pointer === "coarse"
          ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
          : {},
      started,
    })),
  );
}

/** Sets `dir` on `<html>` before any script of the story runs. */
export async function setDirBeforeLoad(page: Page, dir: string): Promise<void> {
  await page.addInitScript((value) => {
    const set = () => document.documentElement.setAttribute("dir", value);
    if (document.documentElement) set();
    else
      new MutationObserver((_, observer) => {
        if (!document.documentElement) return;
        set();
        observer.disconnect();
      }).observe(document, { childList: true });
  }, dir);
}

/** Walks the cells of a case and returns every problem, each with its cell. */
async function collectFitProblems(
  page: Page,
  info: TestInfo,
  c: FitCase,
): Promise<string[]> {
  expect(
    workersWithinBudget(info.config.workers),
    `fit specs run on at most ${FIT_BUDGET.workers} workers; pass --workers=${FIT_BUDGET.workers}`,
  ).toBe(true);
  test.setTimeout(FIT_BUDGET.seconds * 1000);
  if (c.options.dir) await setDirBeforeLoad(page, c.options.dir);
  const problems: string[] = [];
  const cells = c.options.cells
    ? c.options.cells.filter((cell) => cell.pointer === c.pointer)
    : cellsFor(c.pointer);
  for (const cell of cells) {
    if (Date.now() - c.started > FIT_BUDGET.seconds * 1000) {
      problems.push(`over the ${FIT_BUDGET.seconds} s time budget`);
      break;
    }
    problems.push(
      ...(await measureCell(page, c.id, cell, c.options, () => {
        if (!info.annotations.some((a) => a.type === "fit"))
          info.annotations.push({
            type: "fit",
            description: "measured while still changing",
          });
      })),
    );
  }
  return problems;
}

/** The body of one case's test: walks the cells and fails with every problem. */
export async function runFitCase(
  page: Page,
  info: TestInfo,
  c: FitCase,
): Promise<void> {
  expect(await collectFitProblems(page, info, c)).toEqual([]);
}

/**
 * A problem without its cell, numbers as `N`: what a known problem is recorded
 * as (`story root overflows: N > N`), so a width that moves with the cell or
 * the font does not change it.
 */
export function problemSignature(problem: string): string {
  return problem.replace(/^[^:]*:\s/, "").replace(/\d+(?:\.\d+)?/g, "N");
}

/** Whether a case's record is held to strictly: on Linux, where it was made, or by `FIT_STRICT=1`. */
const STRICT =
  process.platform === "linux" || process.env["FIT_STRICT"] === "1";

/**
 * Like `runFitCase` for a story with problems that stand today: `known` is the
 * set of problem signatures recorded for it (made on CI's Linux container). In
 * strict mode it fails on a problem that is not recorded, and on a recorded one
 * that no longer occurs, so a regression in a known story is seen and a fixed
 * row asks to be removed. Elsewhere a mismatch is an annotation and a console
 * line. `webfont not loaded` fails everywhere.
 */
export async function runKnownFitCase(
  page: Page,
  info: TestInfo,
  c: FitCase,
  known: readonly string[],
  record: string,
  /**
   * Problems this one case may or may not show from run to run, each with the
   * issue that tracks its cause. They are left out of the comparison and
   * annotated when they occur; every other problem is still held to `known`.
   */
  unstable: readonly { problem: string; issue: string }[] = [],
): Promise<void> {
  const measured = await collectFitProblems(page, info, c);
  const loose = new Set(unstable.map((u) => u.problem));
  for (const u of unstable) {
    if (measured.some((q) => problemSignature(q) === u.problem))
      info.annotations.push({
        type: "fit unstable",
        description: `${u.problem} (${u.issue})`,
      });
  }
  const problems = measured.filter((q) => !loose.has(problemSignature(q)));
  expect(
    problems.filter((p) => problemSignature(p) === "webfont not loaded"),
    "the web font must be loaded before a cell is measured",
  ).toEqual([]);
  const found = new Set(problems.map(problemSignature));
  const expected = new Set(known);
  const report = [
    ...[...found]
      .filter((p) => !expected.has(p))
      .map(
        (p) =>
          `new: ${p} (first at ${problems.find((q) => problemSignature(q) === p)})`,
      ),
    ...[...expected]
      .filter((p) => !found.has(p))
      .map((p) => `now passes: remove it from ${record}: ${p}`),
  ];
  if (!STRICT && report.length > 0) {
    const note = `fit record differs on ${process.platform}: ${report.join("; ")}`;
    console.warn(`${c.id}: ${note}`);
    info.annotations.push({ type: "fit record", description: note });
    return;
  }
  expect(report, `${c.id}: known problems (${record})`).toEqual([]);
}
