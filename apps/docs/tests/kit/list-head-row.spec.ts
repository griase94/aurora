/**
 * Row 1 of the list head between a tablet and a small desktop: the view switch
 * shows its glyphs, the search field stays wide enough to read, and the tools
 * stand on the line of the lens, never on one of their own.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

for (const width of [768, 1024, 1280, 1440]) {
  test(`components-data-display-listhead--view-switch: switch, search and tools are whole at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl("components-data-display-listhead--view-switch"), {
      waitUntil: "load",
    });
    const row = page.getByTestId("toolbar-row").first();
    await row.waitFor();
    await page.evaluate(() => document.fonts.ready);

    const glyphs = row.getByRole("radio").locator("svg");
    await expect(glyphs).toHaveCount(2);
    await expect(glyphs.first()).toBeVisible();

    const m = await row.evaluate((el) => {
      const middle = (node: Element) => {
        const r = node.getBoundingClientRect();
        return r.top + r.height / 2;
      };
      const shown = (node: Element) => node.getBoundingClientRect().width > 0;
      const search = el.querySelector('input[type="search"]')!;
      const lens = el.querySelector('[aria-label="Beitragsstatus"]')!;
      const buttons = [...el.querySelectorAll("button")].filter(shown);
      const last = buttons.at(-1)!;
      return {
        search: search.getBoundingClientRect().width,
        toolsOffLens: Math.abs(middle(last) - middle(lens)),
        past:
          Math.max(...buttons.map((b) => b.getBoundingClientRect().right)) -
          el.getBoundingClientRect().right,
      };
    });
    expect(m.search).toBeGreaterThanOrEqual(199);
    expect(m.toolsOffLens).toBeLessThanOrEqual(2);
    expect(m.past).toBeLessThanOrEqual(0.5);
  });
}
