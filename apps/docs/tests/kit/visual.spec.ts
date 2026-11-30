/**
 * Screenshot baselines for the stories tagged `visual`, so a later kit PR
 * shows its visual change as a diff instead of a sentence.
 *
 * SELECTION is by tag, read from the build's own `index.json`: a story opts in
 * with `tags={["visual"]}` in its stories file. The seed is the primitives'
 * AllVariants and States stories; nothing else is snapshotted until someone
 * decides it should be.
 *
 * MATRIX: theme (Light, Dark) x viewport (390 x 844, 1440 x 900) per story —
 * the two widths the Handbuch's Stage shows, because `md:` reads the viewport.
 *
 * NON-BLOCKING at first: CI runs this in its own step with
 * `continue-on-error`, and `ci-ok` does not read it. It becomes required only
 * after the baselines have held over several PRs.
 *
 * WHERE BASELINES COME FROM: only ever from `apps/docs/tests/kit/run-visual.sh`, which
 * runs Playwright inside mcr.microsoft.com/playwright:v1.60.0-noble (the
 * version pinned in package.json) on linux/amd64 — the same image CI runs it
 * in. A baseline written on macOS would differ from CI in font rasterisation
 * alone and turn every comparison red.
 */
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { storyUrl } from "./_helpers/story-url";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";

type Entry = { id: string; type: string; tags?: string[] };

const entries = Object.values(
  (
    JSON.parse(readFileSync(resolve(STATIC_DIR, "index.json"), "utf8")) as {
      entries: Record<string, Entry>;
    }
  ).entries,
);
const visual = entries
  .filter((e) => e.type === "story" && (e.tags ?? []).includes("visual"))
  .map((e) => e.id)
  .sort();

const THEMES = ["Light", "Dark"] as const;
const VIEWPORTS = [
  { w: 390, h: 844 },
  { w: 1440, h: 900 },
] as const;

test.describe("Kit-Handbuch — visual baselines", { tag: "@visual" }, () => {
  test("the build has stories tagged visual", () => {
    // Zero selected would be a green run that compared nothing.
    expect(visual.length).toBeGreaterThan(0);
  });

  for (const id of visual) {
    for (const theme of THEMES) {
      for (const vp of VIEWPORTS) {
        test(`${id} — ${theme} — ${vp.w}`, async ({ page }) => {
          await page.setViewportSize({ width: vp.w, height: vp.h });
          await page.goto(storyUrl(id, theme));
          await page.locator("#storybook-root").waitFor();
          // The theme decorator stamps `.dark` on <html>; wait for it so the
          // Dark shot can never be a Light shot taken early.
          await expect(page.locator("html")).toHaveClass(
            theme === "Dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/,
          );
          await page.evaluate("document.fonts.ready");
          await expect(page).toHaveScreenshot(`${id}-${theme}-${vp.w}.png`, {
            animations: "disabled",
            fullPage: true,
          });
        });
      }
    }
  }
});
