/**
 * Under a finger a Dialog and a Sheet put the first focus on their title, so
 * the on-screen keyboard stays down. The title is no control and no tab stop:
 * it draws no ring when the surface was opened without a tap (a key, or a
 * page that loads with it open), and a control beside it still does.
 */
import { expect, test, type Page } from "@playwright/test";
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

/** A page's own heading, focused by a script after a key: a route change, a cleared list. */
async function focusHeading(page: Page, className = "") {
  await page.goto(storyUrl("components-overlays-dialog--playground"), {
    waitUntil: "load",
  });
  // Once the story stands: a focus set before that is lost as it mounts.
  await page
    .getByRole("button", { name: "Create customer", exact: true })
    .waitFor();
  await page.keyboard.press("Tab");
  await page.evaluate((classes) => {
    const heading = document.createElement("h2");
    heading.className = classes;
    heading.tabIndex = -1;
    heading.id = "moved-to";
    heading.textContent = "Customers";
    document.body.append(heading);
    heading.focus();
  }, className);
  const heading = page.locator("#moved-to");
  await expect(heading).toBeFocused();
  expect(await heading.evaluate((el) => el.matches(":focus-visible"))).toBe(
    true,
  );
  return heading;
}

test("a heading a script moves the focus to draws no ring", async ({
  page,
}) => {
  await expect(await focusHeading(page)).toHaveCSS("outline-style", "none");
});

test("a heading with `focus-ring` keeps its ring", async ({ page }) => {
  await expect(await focusHeading(page, "focus-ring")).toHaveCSS(
    "outline-style",
    "solid",
  );
});

test("in forced colours that heading keeps the system's outline", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await expect(await focusHeading(page)).toHaveCSS("outline-style", "solid");
});
