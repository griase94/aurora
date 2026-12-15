/**
 * The list family's fit sweep (fit/sweep.ts): every part of the family, in the
 * stories listed per component folder (fit/list-family/<folder>.ts), across
 * the sampled matrix, and beyond it:
 *
 *  - `matrix`: the sampled matrix, left to right;
 *  - `rtl`: the matrix's light cells with `dir="rtl"` on the story root;
 *  - `narrow`: the family's own containers, 280 and 360 px (17.5 and 22.5 rem
 *    at 100 % text) in a 1440 px window, left to right and right to left.
 *
 * Besides the sweep's assertions (no overflow, no clipped text, no overlap, 44
 * px targets on a coarse pointer) no element with a `container-type` may be
 * under 1 px wide: a container is sized without its children, so a
 * shrink-to-fit one collapses.
 *
 * A story that fails today is a `test.fixme` row in its folder's list, keyed
 * `<variant>:<pointer>:<story id>`, with the reason. The fix removes the row.
 *
 *   pnpm kit:build && pnpm kit:test fit/list-family.spec.ts --workers=2
 */
import { test } from "@playwright/test";
import { sampledMatrix, type FitCell } from "./matrix";
import { LIST_FAMILY } from "./list-family/index";
import { fitCases, runFitCase } from "./sweep";

const narrow: FitCell[] = [17.5, 22.5].map((container) => ({
  viewport: 1440,
  container,
  text: 100,
  theme: "Light",
  pointer: "fine",
}));

const variants = [
  { name: "matrix", options: {} },
  {
    name: "rtl",
    options: {
      dir: "rtl",
      cells: sampledMatrix().filter((c) => c.theme === "Light"),
    },
  },
  {
    name: "narrow",
    options: { cells: narrow },
  },
  {
    name: "narrow rtl",
    options: { cells: narrow, dir: "rtl" },
  },
] as const;

for (const { folder, stories, fixme } of LIST_FAMILY)
  for (const variant of variants)
    for (const c of fitCases(`${folder} ${variant.name}`, stories, {
      collapsedContainers: true,
      ...variant.options,
    }).filter(
      (c) =>
        !c.options.cells ||
        c.options.cells.some((x) => x.pointer === c.pointer),
    )) {
      const why = fixme[`${variant.name}:${c.pointer}:${c.id}`];
      test.describe(c.group, () => {
        test.use(c.use);
        if (why) test.fixme(c.title, () => {});
        else test(c.title, ({ page }, info) => runFitCase(page, info, c));
      });
    }
