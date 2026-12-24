/**
 * Disclosure, measured in the browser: the pressed row stands still while the
 * one above it closes, a sum inside ends under the sum in the row, a card in a
 * card draws no second frame, and paper shows what is closed.
 *
 * Not here: that find-in-page opens a closed row. No test can start the
 * browser's own search; that the component follows a row the browser opens is
 * in the unit test.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-data-display-disclosure";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the pressed row stands still (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto(storyUrl(`${STORY}--standing-still`), {
      waitUntil: "load",
    });
    const row = page.getByTestId("still-travel").locator("summary");
    await row.evaluate((el) =>
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY - 400,
        behavior: "instant",
      }),
    );
    // Every frame from the press to the end counts, not only the last one.
    const far = await row.evaluate(
      (el) =>
        new Promise<number>((done) => {
          const start = el.getBoundingClientRect().top;
          const until = performance.now() + 800;
          let most = 0;
          const look = () => {
            most = Math.max(
              most,
              Math.abs(el.getBoundingClientRect().top - start),
            );
            if (performance.now() < until) requestAnimationFrame(look);
            else done(most);
          };
          (el as HTMLElement).click();
          // After the component's own frame callback.
          requestAnimationFrame(() => requestAnimationFrame(look));
        }),
    );
    expect(far).toBeLessThan(2);
    await expect(page.getByTestId("still-rooms")).toHaveAttribute(
      "data-state",
      "closed",
    );
  });
}

for (const width of [320, 1280]) {
  test(`figures inside end under the sum in the row at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl(`${STORY}--with-actions`), { waitUntil: "load" });
    const ends = await page
      .locator('[data-slot="disclosure"][data-state="open"]')
      .evaluate((root) =>
        [...root.querySelectorAll('[data-slot="money"]')].map(
          (el) => el.getBoundingClientRect().right,
        ),
      );
    expect(ends.length).toBeGreaterThan(2);
    for (const end of ends)
      expect(Math.abs(end - ends[0]!)).toBeLessThanOrEqual(1);
  });
}

test("Enter and Space open and close; Tab goes in only while it is open", async ({
  page,
}) => {
  await page.goto(storyUrl(`${STORY}--keyboard`), { waitUntil: "load" });
  const row = page.locator("summary");
  const details = page.locator("details");
  const after = page.getByRole("button", { name: "After" });
  const link = page.getByRole("link", { name: "See the ticket" });
  // The story's own play has run through once.
  await expect(details).not.toHaveAttribute("open");
  await expect(link).toBeHidden();
  await row.focus();
  await page.keyboard.press("Tab");
  await expect(after).toBeFocused();
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open");
  await expect(row).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await row.focus();
  await page.keyboard.press("Space");
  await expect(details).not.toHaveAttribute("open");
  await expect(row).toBeFocused();
});

test("a card inside a card has no frame of its own", async ({ page }) => {
  await page.goto(storyUrl(`${STORY}--variants`), { waitUntil: "load" });
  const cards = page.locator('[data-slot="disclosure"][data-variant="card"]');
  await expect(cards.first()).not.toHaveCSS("box-shadow", "none");
  await expect(cards.last()).toHaveCSS("box-shadow", "none");
});

test("print shows a closed row's content, unless told not to", async ({
  page,
}) => {
  await page.goto(storyUrl(`${STORY}--print`), { waitUntil: "load" });
  const height = (id: string) =>
    page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().height);
  const closed = await height("print-open");
  await page.emulateMedia({ media: "print" });
  expect(await height("print-open")).toBeGreaterThan(closed + 10);
  expect(Math.abs((await height("print-closed")) - closed)).toBeLessThan(6);
});
