/**
 * Row 1 of the list head between a tablet and a small desktop: the view switch
 * shows its glyphs, the search field stays wide enough to read, and the tools
 * stand on the line of the lens. In a page column narrower than the controls the
 * search fills its line, however wide the window is.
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

test("components-data-display-listhead--view-switch: in a 1136 px column the search fills its line at 3440", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 900 });
  await page.goto(storyUrl("components-data-display-listhead--view-switch"), {
    waitUntil: "load",
  });
  await page.addStyleTag({
    content:
      "#storybook-root { box-sizing: content-box; width: 1136px; padding: 0 }",
  });
  const row = page.getByTestId("toolbar-row").first();
  await row.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const m = await row.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const search = el
      .querySelector('input[type="search"]')!
      .getBoundingClientRect();
    // The chips, not their group: its box has room for the glow around them.
    const lens = el
      .querySelector('[aria-label="Beitragsstatus"] [role="radio"]')!
      .getBoundingClientRect();
    return {
      width: box.width,
      lensBelow: lens.top >= search.bottom,
      free: box.right - search.right,
    };
  });
  expect(m.width).toBeCloseTo(1136, 0);
  expect(m.lensBelow).toBe(true);
  expect(Math.abs(m.free)).toBeLessThanOrEqual(1);
});
