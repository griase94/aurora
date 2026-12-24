/**
 * The page bar under a list on a phone: the range ("151–200 of 1,482") and the
 * page size share a line where both fit, and never print over each other.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

for (const width of [320, 360, 390]) {
  test(`components-data-display-list-query-listcontinuation--forms: range and page size stand clear of each other at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      storyUrl("components-data-display-list-query-listcontinuation--forms"),
      { waitUntil: "load" },
    );
    await page.locator('[data-slot="list-page-bar"]').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const bars = await page
      .locator('[data-slot="list-page-bar"]')
      .evaluateAll((els) =>
        els.flatMap((bar) => {
          const size = bar.querySelector('[data-slot="list-page-size"]');
          if (!size) return [];
          const range = bar.querySelector('[data-testid="list-query-range"]')!;
          const text = document.createRange();
          text.selectNodeContents(range);
          const a = text.getBoundingClientRect();
          const b = size.getBoundingClientRect();
          const box = bar.getBoundingClientRect();
          return [
            {
              range: range.textContent!.trim(),
              // Beside each other with a visible gap, or on two lines.
              clear: b.left - a.right >= 8 || b.top >= a.bottom,
              inside: a.right <= box.right + 0.5 && b.right <= box.right + 0.5,
            },
          ];
        }),
      );
    expect(bars.length).toBeGreaterThan(1);
    for (const bar of bars)
      expect(bar).toEqual({ range: bar.range, clear: true, inside: true });
  });
}
