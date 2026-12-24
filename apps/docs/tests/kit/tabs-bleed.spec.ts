/**
 * A tab strip that bleeds to the screen edge never widens the page.
 *
 * Every hidden edge of a strip has a scroll chevron. A touch hull wider than
 * its gap to the strip's edge would stick out past the screen, and the phone
 * would zoom the whole page out. The chevron has no hull: its own box is the
 * target, and it lies inside the strip.
 *
 * The specimen is the Overflow story's strips, each moved to touch both
 * edges of the frame, which is the caller's bleed without a second story.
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
        '[data-slot="tabs"]:is([data-variant="underline"], [data-variant="segmented"])',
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
      if (w.dataset["variant"] === "underline") w.style.paddingInline = "16px";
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
      chevrons: shown.map((b) => {
        const r = b.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          hull: getComputedStyle(b, "::after").content,
        };
      }),
    };
  });

  expect(measured.strips).toBeGreaterThanOrEqual(2);
  for (const [left, right] of measured.edges) {
    expect(left).toBe(0);
    expect(right).toBe(measured.vw);
  }
  expect(measured.chevrons.length).toBeGreaterThan(0);
  for (const c of measured.chevrons) {
    expect(c.hull).toBe("none");
    expect(c.left).toBeGreaterThanOrEqual(0);
    expect(c.right).toBeLessThanOrEqual(measured.vw);
  }
  expect(measured.sw).toBeLessThanOrEqual(measured.vw);
});
