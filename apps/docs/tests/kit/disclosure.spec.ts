/**
 * Disclosure, measured in the browser: the pressed row stands still while the
 * one above it closes, a sum inside ends under the sum in the row, all of a row
 * is centred on its title's first line, a card in a card draws no second frame,
 * and paper shows what is closed.
 *
 * Not here: that find-in-page opens a closed row. No test can start the
 * browser's own search; that the component follows a row the browser opens is
 * in the unit test.
 */
import { expect, test } from "@playwright/test";
import { letLinksWork, openStory } from "./_helpers/open-story";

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
      await openStory(page, `${STORY}--standing-still`);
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
    await letLinksWork(page);
    await openStory(page, `${STORY}--jump-inside`);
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
  await openStory(page, `${STORY}--with-actions`);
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
    await openStory(page, `${STORY}--with-actions`);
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

for (const story of ["with-actions", "leading-trailing", "long-german"])
  test(`chevron, trailing part and actions are centred on the title's first line (${story})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await openStory(page, `${STORY}--${story}`);
    const offs = await page
      .locator('[data-slot="disclosure"]')
      .evaluateAll((rows) =>
        rows.flatMap((row) => {
          const middle = (el: Element) => {
            const box = el.getBoundingClientRect();
            return box.top + box.height / 2;
          };
          const title = row.querySelector('[data-slot="disclosure-title"]')!;
          const top = title.getBoundingClientRect().top;
          const line = parseFloat(getComputedStyle(title).lineHeight);
          const trailing = row.querySelector(
            '[data-slot="disclosure-trailing"]',
          );
          return [
            row.querySelector('[data-slot="disclosure-chevron"]')!,
            // Where it went under the title, it has a line of its own.
            ...(trailing && trailing.getBoundingClientRect().top < top + line
              ? [trailing, ...trailing.children]
              : []),
            ...row.querySelectorAll('[data-slot="disclosure-actions"] button'),
          ].map((el) => Math.abs(middle(el) - (top + line / 2)));
        }),
      );
    expect(offs.length).toBeGreaterThan(1);
    for (const off of offs) expect(off).toBeLessThanOrEqual(1);
  });

test("a sum goes under the title only when that would keep less than 11rem", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  /** How far the sum stands below the title's top, per row. */
  const drops = (part: string) =>
    page.locator(`${part} [data-slot="disclosure-line"]`).evaluateAll((lines) =>
      lines.map((line) => {
        const top = (slot: string) =>
          line
            .querySelector(`[data-slot="disclosure-${slot}"]`)!
            .getBoundingClientRect().top;
        return top("trailing") - top("title");
      }),
    );
  await openStory(page, `${STORY}--containers`);
  for (const drop of await drops('[data-fit-part="container-288"]'))
    expect(Math.abs(drop)).toBeLessThanOrEqual(1);
  await openStory(page, `${STORY}--long-german`);
  const [long, short] = await drops('[data-slot="disclosure-group"]');
  expect(long).toBeGreaterThan(20);
  expect(Math.abs(short!)).toBeLessThanOrEqual(1);
});

test("one gap from the words to the content, in a row and in a card", async ({
  page,
}) => {
  await openStory(page, `${STORY}--variants`);
  for (const variant of ["row", "card"]) {
    const gap = await page
      .locator(`[data-slot="disclosure"][data-variant="${variant}"]`)
      .first()
      .evaluate((row) => {
        const title = row.querySelector('[data-slot="disclosure-title"]')!;
        const content = row.querySelector('[data-slot="disclosure-content"]')!;
        return (
          content.getBoundingClientRect().top +
          parseFloat(getComputedStyle(content).paddingTop) -
          title.getBoundingClientRect().bottom
        );
      });
    expect(Math.abs(gap - 16)).toBeLessThanOrEqual(1);
  }
});

test("rows at a card's edge keep its inset above and below", async ({
  page,
}) => {
  await openStory(page, `${STORY}--with-actions`);
  const inset = () =>
    page.locator('[data-slot="disclosure-group"]').evaluate((group) => {
      const card = group.parentElement!;
      const box = card.getBoundingClientRect();
      const titles = group.querySelectorAll('[data-slot="disclosure-title"]');
      const last = group.querySelector(
        ':scope > [data-slot="disclosure"]:last-child',
      )!;
      const content = last.querySelector('[data-slot="disclosure-content"]')!;
      const words = last.querySelector("details")!.open
        ? content
        : last.querySelector('[data-slot="disclosure-description"]')!;
      return {
        pad: parseFloat(getComputedStyle(card).paddingTop),
        above: titles[0]!.getBoundingClientRect().top - box.top,
        below: box.bottom - words.getBoundingClientRect().bottom,
      };
    });
  const closed = await inset();
  expect(Math.abs(closed.above - closed.pad)).toBeLessThanOrEqual(1);
  expect(Math.abs(closed.below - closed.pad)).toBeLessThanOrEqual(1);
  await page.locator("summary").last().click();
  await expect
    .poll(async () => {
      const open = await inset();
      return Math.abs(open.below - open.pad);
    })
    .toBeLessThanOrEqual(1);
});

test("right to left, the digits of a group's amounts end together", async ({
  page,
}) => {
  await openStory(page, `${STORY}--rtl`);
  const groups = await page
    .locator('[data-slot="disclosure-group"]')
    .evaluateAll((all) =>
      all.map((group) =>
        [...group.querySelectorAll("details[open] [data-slot='money']")].map(
          (el) => {
            const text = document.createRange();
            text.selectNodeContents(el);
            return text.getBoundingClientRect().right;
          },
        ),
      ),
    );
  for (const ends of groups) {
    expect(ends.length).toBeGreaterThan(2);
    for (const end of ends)
      expect(Math.abs(end - ends[0]!)).toBeLessThanOrEqual(1);
  }
});

test("Enter and Space open and close; Tab goes in only while it is open", async ({
  page,
}) => {
  await openStory(page, `${STORY}--keyboard`);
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
  // A Tab in the same frame as the Enter comes before the content is drawn.
  await expect(link).toBeVisible();
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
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
  await openStory(page, `${STORY}--keyboard`);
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
  await openStory(page, `${STORY}--variants`);
  const cards = page.locator('[data-slot="disclosure"][data-variant="card"]');
  await expect(cards.first()).not.toHaveCSS("box-shadow", "none");
  // The frame of a quiet surface: every layer is drawn in a colour without any alpha while it has none.
  const layers = await cards
    .last()
    .evaluate((el) =>
      getComputedStyle(el).boxShadow.match(
        /(rgba?|oklab|oklch|color)\([^)]*\)/g,
      ),
    );
  expect(
    (layers ?? []).filter((c) => !/(\/ 0|^rgba\(.*, 0)\)$/.test(c)),
  ).toEqual([]);
});

test("print shows a closed row's content, unless told not to", async ({
  page,
}) => {
  await openStory(page, `${STORY}--print`);
  const height = (id: string) =>
    page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().height);
  const closed = await height("print-open");
  await page.emulateMedia({ media: "print" });
  expect(await height("print-open")).toBeGreaterThan(closed + 10);
  expect(Math.abs((await height("print-closed")) - closed)).toBeLessThan(6);
});
