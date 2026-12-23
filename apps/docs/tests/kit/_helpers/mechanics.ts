/**
 * The kit mechanics (app#742): three cheaper ways to measure the same things.
 *
 * On by default, in CI, in the nightly and locally alike: the two ways make
 * differently named tests, and a test that is red in CI has to run locally by
 * its name. `KIT_MECHANICS=0` measures the older way, one page load at a time:
 *
 *  2.1  axe-stories.spec.ts makes one test per stories file and opens its
 *       stories in one preview document per theme, switching over Storybook's
 *       channel instead of booting the preview for every story and theme
 *       (`preview.ts`).
 *  2.2  docs-pages.spec.ts checks a docs page in five loads instead of eight:
 *       desktop Light (axe and links), desktop Dark (axe), 390 Light and Dark
 *       (axe and width), 390 forced colours (width). docs-axe, docs-390 and the
 *       per-page links test step aside for it.
 *  2.3  A story is settled only when something can still move (a play
 *       function, a running finite animation, a smart field's line, a timer due
 *       soon, a request under way), and the
 *       stale-exemption verdict comes from the scans the per-file test already
 *       made instead of a second scan of every story.
 *
 * Both ways must reach identical verdicts: `ab-ledger.ts` records every
 * finding of either and compares the two. Compare again after a change to
 * `preview.ts` or `settle.ts` and after a Storybook upgrade, on the clean build
 * and on one with a planted fault (a build without findings only shows that
 * both find nothing).
 */
export const KIT_MECHANICS = process.env["KIT_MECHANICS"] !== "0";
