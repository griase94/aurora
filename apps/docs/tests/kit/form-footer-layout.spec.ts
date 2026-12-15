/**
 * FormFooter's secondary action: where the buttons sit per `layout` and width.
 *
 * Below @md `layout` decides the order (stack: submit above secondary,
 * stack-reverse: secondary above submit, inline: side by side); from @md all
 * three are one row, secondary first. With nothing missing the (still
 * mounted) reason must leave no gap above the buttons.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const LAYOUTS = ["stack", "stack-reverse", "inline"] as const;

async function measure(page: Page, width: number, empty: boolean) {
  return page.evaluate(
    ({ width, empty }) => {
      const frame = [...document.querySelectorAll("figure")].find(
        (f) => (f as HTMLElement).style.width === `${width}px`,
      )!;
      if (empty)
        frame
          .querySelectorAll('[data-testid="form-footer-missing"]')
          .forEach((n) => n.remove());
      const actions = frame.querySelector<HTMLElement>(
        '[data-testid="form-footer-actions"]',
      )!;
      const secondary = frame
        .querySelector('[data-slot="form-footer-secondary"]')!
        .getBoundingClientRect();
      const submit = [...actions.querySelectorAll("button")]
        .find((b) => !b.closest('[data-slot="form-footer-secondary"]'))!
        .getBoundingClientRect();
      const a = actions.getBoundingClientRect();
      return {
        gapTop: Math.min(secondary.top, submit.top) - a.top,
        gapBottom: a.bottom - Math.max(secondary.bottom, submit.bottom),
        submitAbove: submit.top < secondary.top - 1,
        sameRow: Math.abs(submit.top - secondary.top) < 2,
      };
    },
    { width, empty },
  );
}

for (const layout of LAYOUTS) {
  test(`FormFooter ${layout}: order per width, no gap when nothing is missing`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(
      `${storyUrl("components-page-frames-formfooter--widths")}&args=layout:${layout}`,
      { waitUntil: "load" },
    );
    await page.waitForSelector('[data-testid="form-footer-actions"]');
    const narrow = await measure(page, 320, true);
    const wide = await measure(page, 768, true);

    // From @md one row for every layout.
    expect(wide.sameRow).toBe(true);
    // Narrow: the order the layout names.
    // inline keeps secondary first; a long label may wrap the submit below it.
    if (layout === "inline") expect(narrow.submitAbove).toBe(false);
    if (layout === "stack") expect(narrow.submitAbove).toBe(true);
    if (layout === "stack-reverse") expect(narrow.submitAbove).toBe(false);
    if (layout !== "inline") expect(narrow.sameRow).toBe(false);
    // The empty reason takes no room above or below the buttons.
    for (const m of [narrow, wide]) {
      expect(Math.abs(m.gapTop)).toBeLessThan(0.5);
      expect(Math.abs(m.gapBottom)).toBeLessThan(0.5);
    }
  });
}
