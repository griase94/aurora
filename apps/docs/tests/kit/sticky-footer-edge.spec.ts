/**
 * Where a sticky FormFooter comes to rest in a padded scroller (`stickyFooter`,
 * edges.ts restOverhang).
 *
 * A sticky box stops at its scroller's padding edge, so the page would scroll
 * through the padding strip below the footer. Without a fixed bar at the
 * scroller's bottom edge the stuck footer moves down over that strip and
 * sits flush on the scroller's edge at its own height: no empty band of
 * footer background under its buttons, nothing scrolling below it. With a
 * fixed bar it comes down onto the bar and grows by the padding the bar does
 * not cover. At the end of the content it rests in the flow, above the
 * padding.
 *
 * The specimen is FormFooter's "Sticky" story: two frames whose scrollers
 * pad their bottom, one 24px with no bar, one 80px over a 56px fixed bar.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ viewport: { width: 1024, height: 800 } });

const FOOTER_PAD = 16; // max(env(safe-area-inset-bottom), 1rem) on a desktop browser

async function measure(page: Page, frame: string, at: "mid" | "end") {
  return page.evaluate(
    async ({ frame, at }) => {
      const root = document.querySelector<HTMLElement>(
        `[data-testid="${frame}"]`,
      )!;
      const scroller = root.querySelector<HTMLElement>(
        '[data-testid="sticky-scroller"]',
      )!;
      const footer = root.querySelector<HTMLElement>(
        '[data-testid="form-footer"]',
      )!;
      const bar = root.querySelector<HTMLElement>(
        '[data-testid="sticky-tab-bar"]',
      );
      const max = scroller.scrollHeight - scroller.clientHeight;
      scroller.scrollTop = at === "mid" ? Math.round(max / 2) : max;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const s = scroller.getBoundingClientRect();
      const f = footer.getBoundingClientRect();
      return {
        scrollable: max,
        pad: parseFloat(getComputedStyle(scroller).paddingBottom),
        scrollerBottom: s.top + scroller.clientTop + scroller.clientHeight,
        footerBottom: f.bottom,
        footerHeight: f.height,
        footerPad: parseFloat(getComputedStyle(footer).paddingBottom),
        barTop: bar ? bar.getBoundingClientRect().top : null,
      };
    },
    { frame, at },
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto(storyUrl("components-page-frames-formfooter--sticky"), {
    waitUntil: "load",
  });
  await page
    .locator('[data-testid="sticky-frame-bar"] [data-testid="form-footer"]')
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
});

test("without a bar the stuck footer sits flush on the scroller's edge at its own height", async ({
  page,
}) => {
  const mid = await measure(page, "sticky-frame", "mid");
  expect(mid.scrollable).toBeGreaterThan(100);
  expect(mid.pad).toBe(24);
  expect(Math.abs(mid.footerBottom - mid.scrollerBottom)).toBeLessThanOrEqual(
    1,
  );
  expect(mid.footerPad).toBe(FOOTER_PAD);

  const end = await measure(page, "sticky-frame", "end");
  // At the end it rests in the flow, above the scroller's own spacing.
  expect(
    Math.abs(end.footerBottom - (end.scrollerBottom - end.pad)),
  ).toBeLessThanOrEqual(1);
  expect(end.footerHeight).toBeCloseTo(mid.footerHeight, 0);
});

test("over a fixed bar the stuck footer comes down onto the bar and closes the gap", async ({
  page,
}) => {
  const mid = await measure(page, "sticky-frame-bar", "mid");
  expect(mid.scrollable).toBeGreaterThan(100);
  expect(mid.pad).toBe(80);
  expect(mid.barTop).not.toBeNull();
  expect(Math.abs(mid.footerBottom - mid.barTop!)).toBeLessThanOrEqual(1);
  // The 24px of padding the 56px bar does not cover joins the footer's own.
  expect(mid.footerPad).toBe(FOOTER_PAD + 24);
});
