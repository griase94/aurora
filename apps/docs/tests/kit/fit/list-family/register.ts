/**
 * Registers one component folder of the list family on the fit sweep
 * (fit/sweep.ts). Each folder has its own spec file
 * (`fit/list-family/<folder>.spec.ts`) so that each stays within the sweep's
 * render budget.
 *
 * Per story, four variants:
 *
 *  - `matrix`: the sampled matrix, left to right;
 *  - `rtl`: the matrix's light cells, with `dir="rtl"` on `<html>` from the
 *    first script of the page;
 *  - `narrow`: the family's own containers, 280 and 360 px (17.5 and 22.5 rem
 *    at 100 % text) in a 1440 px window;
 *  - `narrow rtl`: the same right to left.
 *
 * Besides the sweep's assertions (no overflow, no clipped text, no overlap, 44
 * px targets on a coarse pointer) no element with a `container-type` may be
 * under 1 px wide: a container is sized without its children, so a
 * shrink-to-fit one collapses.
 *
 * The stories are the folder's list plus the "Widths" and "Containers"
 * stories of the same Handbook pages (`pickFitStories`), so a story added to
 * a page is swept. A story that fails today has its problems in the folder's
 * `known` record; the fix removes them. The records are made on CI, in the
 * Linux container: on Linux (or with `FIT_STRICT=1`) a mismatch fails, on
 * another platform it is an annotation and a console line (see sweep.ts).
 */
import type { Page, TestInfo } from "@playwright/test";
import {
  FIT_BUDGET,
  assertFitBudget,
  sampledMatrix,
  type FitCell,
} from "../matrix";
import { fitCases, pickFitStories, runKnownFitCase } from "../sweep";
import type { FamilyStories } from "./types";

const narrow: FitCell[] = [17.5, 22.5].map((container) => ({
  viewport: 1440,
  container,
  text: 100,
  theme: "Light",
  pointer: "fine",
}));

const light = sampledMatrix().filter((c) => c.theme === "Light");

const variants = [
  { name: "matrix", options: {}, cells: sampledMatrix().length },
  { name: "rtl", options: { dir: "rtl", cells: light }, cells: light.length },
  { name: "narrow", options: { cells: narrow }, cells: narrow.length },
  {
    name: "narrow rtl",
    options: { cells: narrow, dir: "rtl" },
    cells: narrow.length,
  },
] as const;

/** The renders one story makes in every variant of the folder's spec. */
export const RENDERS_PER_STORY = variants.reduce((n, v) => n + v.cells, 0);

/** A case of the folder's spec, and the body of its test. */
export type FolderCase = {
  c: FitCase;
  run: (args: { page: Page }, info: TestInfo) => Promise<void>;
};

/**
 * The cases of one folder. The spec file registers them itself, as the sweep
 * asks (Playwright, `--test-list` and the shard dealer name a test by the file
 * that calls `test()`):
 *
 *   for (const { c, run } of folderCases(pagination))
 *     test.describe(c.group, () => {
 *       test.use(c.use);
 *       test(c.title, run);
 *     });
 */
export function folderCases({
  folder,
  stories: listed,
  known,
  unstable = {},
}: FamilyStories): FolderCase[] {
  const pages = [...new Set(listed.map((id) => id.split("--")[0]!))];
  const stories = [...new Set([...listed, ...pickFitStories(pages)])];
  // The whole file, not one variant: the sweep's 300 renders per spec.
  assertFitBudget(stories.length, RENDERS_PER_STORY, FIT_BUDGET);
  return variants.flatMap((variant) =>
    fitCases(`${folder} ${variant.name}`, stories, {
      collapsedContainers: true,
      ...variant.options,
    })
      .filter(
        (c) =>
          !c.options.cells ||
          c.options.cells.some((x) => x.pointer === c.pointer),
      )
      .map((c) => {
        const key = `${variant.name}:${c.pointer}:${c.id}`;
        return {
          c,
          run: ({ page }, info) =>
            runKnownFitCase(
              page,
              info,
              c,
              known[key] ?? [],
              `${folder}.ts ${key}`,
              unstable[key] ?? [],
            ),
        };
      }),
  );
}
