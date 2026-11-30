/**
 * Every docs page of the built Handbuch fits a 390 phone, no Canvas
 * cuts its own last line, and no open overlay covers the page:
 * a dialog or sheet specimen opens inside an OverlayFrame, and its
 * scrim and surface stay inside that frame.
 *
 * `document.documentElement.scrollWidth <= 390`, in Light and Dark and in
 * forced colours: a wide
 * table, Stage, code block or path scrolls inside its own region, never the
 * page. The measurement runs on the docs iframe the manager embeds, which is
 * exactly what a phone reader sees below Storybook's own header.
 *
 * Runs in the `chromium-390` project only (apps/docs/playwright.kit.config.ts).
 */
import { expect, test } from "@playwright/test";
import {
  docs390Problems,
  measureDocs390,
  openDocsPage,
  recordDocs390,
} from "./_helpers/docs-checks";
import { DOCS } from "./_helpers/docs-links";
import { KIT_MECHANICS } from "./_helpers/mechanics";
import { storyUrl } from "./_helpers/story-url";

test.describe("Handbuch docs pages at 390", () => {
  // Three full docs-page loads per test (Light, Dark, forced colours). On
  // a two-core CI runner a page took 21 to 30 s and one ran into the 30 s
  // default (MemberMatrixRows at 38.7 s, PR app#473); the same
  // budget as docs-axe, 90 s, gave each pass the default. The smart-field
  // pages render dozens of live fields: DateField took 72 s and the EmailField
  // and IbanField pages missed a 15 s first paint (PR app#539, 31.10), so each
  // pass may wait 40 s for it and the test has 150 s.
  test.describe.configure({ timeout: 150_000 });
  test("the index has docs pages, the Start pages among them", () => {
    expect(DOCS.length).toBeGreaterThan(40);
    const ids = DOCS.map((d) => d.id);
    expect(ids).toContain("start-welcome--docs");
    expect(ids).toContain("start-choose-a-component--docs");
  });

  // Under KIT_MECHANICS docs-pages.spec.ts runs these passes on the loads it
  // shares with the 390 axe pass.
  if (KIT_MECHANICS) return;
  // One test per docs page of the built index.json (DOCS): the kit selection
  // (scripts/ci-select/suites/kit.ts, kitSpecShape) reads "index.json" here
  // as an index-driven spec and keeps only the selected pages' tests.
  for (const doc of DOCS) {
    test(`${doc.title} fits 390`, async ({ page }) => {
      const project = test.info().project.name;
      const wide: string[] = [];
      // The third pass is forced colours (Windows High Contrast): Storybook's
      // ArgTypes table lost its clip there and pushed 48 pages to 624px,
      // which the two theme passes never saw.
      for (const [theme, forced] of [
        ["Light", false],
        ["Dark", false],
        ["Light", true],
      ] as const) {
        const pass = forced ? `${theme}, forced colours` : theme;
        await openDocsPage(page, doc.id, theme, forced);
        const problems = docs390Problems(pass, await measureDocs390(page));
        recordDocs390(doc.id, project, pass, problems);
        wide.push(...problems);
      }
      expect(
        wide,
        `${doc.id} is wider than the phone, cuts text, lets an overlay cover it or has a runaway argstable row`,
      ).toEqual([]);
    });
  }
});

// Inline code has one face: Storybook's prose rule for
// every `span` set the break spans of remark-code-breaks.ts to Inter 16px,
// so MDX inline code read as prose while Svelte blocks showed mono.
test.describe("Handbuch inline code", () => {
  for (const id of ["start-welcome--docs", "components-actions-button--docs"]) {
    test(`${id}: inline code renders in the mono face`, async ({ page }) => {
      await page.goto(`/iframe.html?viewMode=docs&id=${id}`, {
        waitUntil: "load",
      });
      await page.waitForSelector("#storybook-docs .sbdocs-content code", {
        timeout: 15_000,
      });
      const prose = await page.evaluate(() =>
        [...document.querySelectorAll(".sbdocs :not(pre) > code")]
          .flatMap((c) => [c, ...c.querySelectorAll("*")])
          .filter((el) => /Inter/.test(getComputedStyle(el).fontFamily))
          .map((el) => el.textContent?.slice(0, 40) ?? ""),
      );
      expect(prose, `${id}: inline code in the prose face`).toEqual([]);
    });
  }
});

// Text at 200 % (WCAG 1.4.4 with 1.4.10): the Form pattern's long form held
// a 12rem minimum on its Ort cell, 384px at 200 % in a 358px column, so the
// page scrolled sideways at 390 and the CTA ran past 320.
test.describe("Form pattern at 200 % text", () => {
  for (const width of [390, 320]) {
    test(`patterns-form--long-form reflows at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(storyUrl("patterns-form--long-form"), {
        waitUntil: "load",
      });
      await page.waitForSelector("#storybook-root form", { timeout: 15_000 });
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const sw = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(
        sw,
        `the long form scrolls sideways at ${width}`,
      ).toBeLessThanOrEqual(width);
    });
  }
});
