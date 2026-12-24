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

// With the browser's scroll anchoring and without. Where it is off, nothing but
// the component's own hold can keep the row: 320px of content close above it, so
// without the hold it moves up by that much. The end of the page is no way out,
// there is room to scroll on both sides. With anchoring on, the two must not add up.
for (const reducedMotion of ["no-preference", "reduce"] as const)
  for (const anchoring of ["none", "auto"] as const) {
    test(`the pressed row stands still (motion ${reducedMotion}, anchoring ${anchoring})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await page.setViewportSize({ width: 1024, height: 800 });
      await page.goto(storyUrl(`${STORY}--standing-still`), {
        waitUntil: "load",
      });
      const row = page.getByTestId("still-travel").locator("summary");
      await row.evaluate((el, anchor) => {
        document.documentElement.style.setProperty("overflow-anchor", anchor);
        window.scrollTo({
          top: el.getBoundingClientRect().top + window.scrollY - 400,
          behavior: "instant",
        });
      }, anchoring);
      // Every frame from the first one after the press counts. The component
      // asked for its frame during the click, before this does, so in each
      // frame this looks after it, at what is about to be painted.
      const { far, scrolled } = await row.evaluate(
        (el) =>
          new Promise<{ far: number; scrolled: number }>((done) => {
            const start = el.getBoundingClientRect().top;
            const from = window.scrollY;
            const until = performance.now() + 800;
            let most = 0;
            const look = () => {
              const off = el.getBoundingClientRect().top - start;
              most = Math.max(most, Math.abs(off));
              if (performance.now() < until) requestAnimationFrame(look);
              else done({ far: most, scrolled: from - window.scrollY });
            };
            (el as HTMLElement).click();
            requestAnimationFrame(look);
          }),
      );
      expect(far).toBeLessThan(2);
      // The page gave way by the closed content: the row was held, not lucky.
      expect(scrolled).toBeGreaterThan(300);
      await expect(page.getByTestId("still-rooms")).toHaveAttribute(
        "data-state",
        "closed",
      );
    });
  }

for (const [way, button] of [
  ["a link of the ErrorSummary", "link"],
  ["the browser's own check", "button"],
] as const)
  test(`${way} lands on a field in a closed row, and stays there`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto(storyUrl(`${STORY}--jump-inside`), { waitUntil: "load" });
    await page
      .locator("form")
      .getByRole(button, { name: button === "link" ? /Deposit/ : "Save" })
      .click();
    const field = page.getByTestId("jump-to").locator("input");
    await expect(field).toBeFocused();
    await expect(page.getByTestId("jump-from")).toHaveAttribute(
      "data-state",
      "closed",
    );
    // Until the page has not scrolled for a while.
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          let last = window.scrollY;
          let still = 0;
          const look = () => {
            still = window.scrollY === last ? still + 1 : 0;
            last = window.scrollY;
            if (still < 30) requestAnimationFrame(look);
            else done();
          };
          requestAnimationFrame(look);
        }),
    );
    await expect(field).toBeInViewport({ ratio: 1 });
    if (button === "link") {
      // In the middle, although the row is the last thing on the page: it had
      // its whole height when the scroll began.
      const middle = await field.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return box.top + box.height / 2;
      });
      expect(Math.abs(middle - 400)).toBeLessThan(40);
    }
    await expect(page.locator("html")).not.toHaveAttribute("data-au-jump");
  });

test("before the script the chevron follows the native row", async ({
  page,
}) => {
  await page.goto(storyUrl(`${STORY}--with-actions`), { waitUntil: "load" });
  // Copies without the script stand in for the server's markup, which has no
  // utility on the chevron (the server test holds that).
  const turned = await page
    .locator('[data-slot="disclosure"][data-state="open"]')
    .evaluate((root) =>
      [true, false].map((open) => {
        const copy = root.cloneNode(true) as HTMLElement;
        copy.querySelector("details")!.open = open;
        const mark = copy.querySelector('[data-slot="chevron-slide"]')!;
        mark.classList.remove("rotate-180");
        root.after(copy);
        const { rotate } = getComputedStyle(mark);
        copy.remove();
        return rotate;
      }),
    );
  expect(turned).toEqual(["180deg", "none"]);
});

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

test("a real press opens and closes, and toggles once each", async ({
  page,
}) => {
  await page.goto(storyUrl(`${STORY}--keyboard`), { waitUntil: "load" });
  const row = page.locator("summary");
  const details = page.locator("details");
  await expect(details).not.toHaveAttribute("open");
  await details.evaluate((el) => {
    el.addEventListener("toggle", () => {
      el.dataset.toggles = String(Number(el.dataset.toggles ?? 0) + 1);
    });
  });
  await row.click();
  await expect(details).toHaveAttribute("data-toggles", "1");
  await expect(details).toHaveAttribute("open");
  await row.click();
  await expect(details).toHaveAttribute("data-toggles", "2");
  await expect(details).not.toHaveAttribute("open");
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
