/**
 * A tab strip that bleeds to the screen edge never widens the page
 * (29.10.2026).
 *
 * Every hidden edge of a strip has a scroll chevron, whose 44px touch hull
 * (`hit-area`) is wider than the glyph's gap to the strip's edge. The
 * Jahresabschluss workspace tabs bleed to the screen edge on a phone
 * (`-mx-4 px-4`): the hull stuck 8px out past 390, the document became 398px
 * wide and the phone zoomed the whole page out (the visual suite's
 * jahresabschluss-2025 shot never settled). Tabs clips both wrappers on x.
 *
 * The specimen is the Overflow story's strips, each moved to touch both
 * edges of the frame, which is the caller's bleed without a second story.
 * Measured on a coarse-pointer phone, where the hull exists.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test("a tab strip bled to both screen edges keeps the page 390 wide", async ({
  page,
}) => {
  await page.goto(storyUrl("components-choice-tabs--overflow"), {
    waitUntil: "load",
  });
  await page
    .locator('[data-slot="tabs-scroll"]:not([hidden])')
    .first()
    .waitFor();
  await page.evaluate(() => document.fonts.ready);

  const measured = await page.evaluate(async () => {
    const vw = document.documentElement.clientWidth;
    const wrappers = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="tabs-underline"], [data-slot="tabs-track"]',
      ),
    ];
    for (const w of wrappers) w.parentElement!.style.maxWidth = "none";
    for (const w of wrappers) {
      // Each strip spans the frame from edge to edge, as `-mx-4` makes it
      // span the phone's width under a padded page column.
      const column = w.parentElement!.getBoundingClientRect();
      w.style.marginInlineStart = `${-column.left}px`;
      w.style.marginInlineEnd = `${-(vw - column.right)}px`;
      // The workspace strip's own `px-4` keeps its first label on the
      // page column's edge.
      if (w.dataset["slot"] === "tabs-underline")
        w.style.paddingInline = "16px";
    }
    // Let the strips' ResizeObserver re-place the chevrons.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const shown = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="tabs-scroll"]:not([hidden])',
      ),
    ];
    return {
      vw,
      sw: document.documentElement.scrollWidth,
      strips: wrappers.length,
      edges: wrappers.map((w) => {
        const r = w.getBoundingClientRect();
        return [Math.round(r.left), Math.round(r.right)];
      }),
      // The hull is there to clip: a coarse pointer gives the chevron a
      // ::after wider than its 24px box.
      hull: shown.map((b) => getComputedStyle(b, "::after").width),
    };
  });

  expect(measured.strips).toBeGreaterThanOrEqual(2);
  for (const [left, right] of measured.edges) {
    expect(left).toBe(0);
    expect(right).toBe(measured.vw);
  }
  expect(measured.hull.length).toBeGreaterThan(0);
  expect(measured.hull).toContain("44px");
  expect(measured.sw).toBeLessThanOrEqual(measured.vw);
});
