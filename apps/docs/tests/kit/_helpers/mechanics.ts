/**
 * The kit-mechanics flag (app#742): three cheaper ways to measure the same things.
 *
 * `KIT_MECHANICS=1` switches the kit specs to the cheaper way of measuring
 * the same things; unset (the default) they run exactly as before:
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
 *       function, a running finite animation, a smart field's line), and the
 *       stale-exemption verdict comes from the scans the per-file test already
 *       made instead of a second scan of every story.
 *
 * Both arms must reach identical verdicts: `ab-ledger.ts` records every
 * finding of either arm and compares the two. The flag goes on in CI once
 * that comparison holds on a full run.
 */
export const KIT_MECHANICS = process.env["KIT_MECHANICS"] === "1";
