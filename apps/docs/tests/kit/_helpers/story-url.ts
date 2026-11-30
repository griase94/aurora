/**
 * The one way a kit spec opens a story of the built Handbuch.
 *
 * WHY A HELPER: `@storybook/addon-a11y` runs a full-document axe scan after
 * every story render in story mode (its `afterEach`), colour contrast
 * included, on the page's main thread. No spec reads that result: it goes to
 * the manager's a11y panel, and a spec has no manager. On a 2-vCPU CI runner
 * that scan cost seconds per story load, competed with the spec's own steps
 * and was the load behind the kit-build flakes in app#586 (the list-query retry
 * button "not found within 5 s", story axe checks past their timeout).
 *
 * `a11y.manual:!true` switches the addon to manual mode for that load. The
 * `!true` form matters: Storybook's URL parser reads `!true` as the boolean
 * and a bare `true` as the string "true", which the addon ignores. Stage
 * frames inside a story carry the same global (apps/docs/src/lib/kit/handbuch/frame.ts).
 *
 * tests/unit/kit-spec-story-urls.test.ts fails a spec that builds a story URL
 * by hand, so a new spec cannot bring the scan back.
 */

import { test } from "@playwright/test";
import { notServedReason, servedHere } from "./served";

/** Storybook's URL form of the addon's manual-mode global. */
export const A11Y_MANUAL = "a11y.manual:!true";

/** The theme global's values (`addon-themes` in apps/docs/.storybook/preview.ts). */
export type KitThemeGlobal = "Light" | "Dark";

/**
 * `/iframe.html` for one story in story mode, with the addon's own scan off.
 * `theme` presets the theme global; without it the story opens in the
 * preview's default theme, as a URL without `globals` did.
 */
export function storyUrl(id: string, theme?: KitThemeGlobal): string {
  skipUnlessServed(id);
  const globals = [theme === undefined ? null : `theme:${theme}`, A11Y_MANUAL]
    .filter((part): part is string => part !== null)
    .join(";");
  return `/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=${globals}`;
}

/**
 * Inside a test, skip it when this run's Storybook does not hold the story
 * (the Handbuch or the product workshop, `served.ts`). Outside a test (a URL
 * built at module scope) it does nothing: the test that opens it decides.
 */
export function skipUnlessServed(id: string): void {
  if (servedHere(id)) return;
  try {
    test.info();
  } catch {
    return;
  }
  test.skip(true, notServedReason(id));
}
