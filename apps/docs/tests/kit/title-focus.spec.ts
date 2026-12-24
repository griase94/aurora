/**
 * Under a finger a Dialog and a Sheet put the first focus on their title, so
 * the on-screen keyboard stays down. The title is no control and no tab stop:
 * it draws no ring when the surface was opened without a tap (a key, or a
 * page that loads with it open), and a control beside it still does.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

for (const [name, story, opener] of [
  ["dialog", "components-overlays-dialog--playground", "Create customer"],
  ["sheet", "components-overlays-sheet--playground", "Filter"],
] as const) {
  test(`${name}: opened with a key, the title has the focus and no ring`, async ({
    page,
  }) => {
    await page.goto(storyUrl(story), { waitUntil: "load" });
    await page.getByRole("button", { name: opener, exact: true }).focus();
    await page.keyboard.press("Enter");
    const title = page.locator(`[data-slot="${name}-title"]`);
    await expect(title).toBeFocused();
    // The browser would mark it: the last input was a key.
    expect(await title.evaluate((el) => el.matches(":focus-visible"))).toBe(
      true,
    );
    await expect(title).toHaveCSS("outline-style", "none");

    // A real stop is marked: the close button stands right before the title.
    await page.keyboard.press("Shift+Tab");
    const close = page.locator(`[data-slot="${name}-close-anchor"] button`);
    await expect(close).toBeFocused();
    await expect(close).toHaveCSS("outline-style", "solid");
  });
}
