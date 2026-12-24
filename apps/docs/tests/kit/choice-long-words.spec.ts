/**
 * Long words stay inside: the options of OptionGrid, the filter chips and
 * DrillLink, on their "Long words" / "Long labels" stories. The words are
 * longer than their columns on purpose; before, they were painted over the
 * neighbour or pushed a chip out of its row.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, id: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(id));
  await page.locator("#storybook-root [lang=de]").first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
}

/** Text that is painted past the edge of `box`, with nothing cutting it. */
const spilled = (page: Page, box: string) =>
  page.evaluate((selector) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const edge = el.getBoundingClientRect();
      const range = document.createRange();
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const parent = node.parentElement!;
        if (getComputedStyle(parent).overflowX !== "visible") continue;
        range.selectNodeContents(node);
        const text = range.getBoundingClientRect();
        if (
          text.width &&
          (text.right > edge.right + 0.5 || text.left < edge.left - 0.5)
        )
          out.push(node.textContent!.trim());
      }
    }
    return out;
  }, box);

for (const width of [320, 1440]) {
  test(`Components/Choice/OptionGrid · a long word breaks inside its option at ${width}`, async ({
    page,
  }) => {
    await open(page, "components-choice-optiongrid--long-words", width);
    expect(await page.locator("fieldset label").count()).toBeGreaterThan(0);
    expect(await spilled(page, "fieldset label")).toEqual([]);
  });

  test(`Components/Choice/FilterChips · chips stay in their row at ${width}`, async ({
    page,
  }) => {
    await open(page, "components-choice-filterchips--long-labels", width);
    const chips =
      "[role=radio], [data-slot=filter-chip-toggle], [data-slot=filter-chip]";
    expect(await spilled(page, chips)).toEqual([]);
    const out = await page.evaluate((selector) => {
      const row = document
        .querySelector("#storybook-root [lang=de]")!
        .getBoundingClientRect();
      return [...document.querySelectorAll(selector)]
        .filter((chip) => chip.getBoundingClientRect().right > row.right + 0.5)
        .map((chip) => chip.textContent!.trim());
    }, chips);
    expect(out).toEqual([]);
    // A chip that fits is not cut, although its label is most of it; a short
    // label stays whole beside a value that does not fit.
    for (const text of ["Zahlungsart", "Suche"]) {
      const label = page
        .locator("[data-slot=filter-chip]", { hasText: text })
        .locator("span")
        .first();
      expect(
        await label.evaluate((el) => el.scrollWidth <= el.clientWidth),
        text,
      ).toBe(true);
    }
  });

  test(`Components/Actions/DrillLink · a long word breaks inside the label at ${width}`, async ({
    page,
  }) => {
    await open(page, "components-actions-drilllink--long-words", width);
    expect(
      await spilled(
        page,
        "[data-slot=drill-link], #storybook-root [lang=de] > *",
      ),
    ).toEqual([]);
    const over = await page.evaluate(() => {
      const column = document
        .querySelector("#storybook-root [lang=de]")!
        .getBoundingClientRect();
      // The link's own air for its focus ring reaches 4 px past the column.
      return [
        ...document.querySelectorAll("#storybook-root [lang=de] > *"),
      ].filter((el) => el.getBoundingClientRect().right > column.right + 4.5)
        .length;
    });
    expect(over).toBe(0);
  });
}

test("Components/Choice/OptionGrid · the pair answers to the grid's own width, not the window's", async ({
  page,
}) => {
  await open(page, "components-choice-optiongrid--long-words", 1440);
  const columns = await page.locator("fieldset").evaluateAll((grids) =>
    grids.map((grid) => {
      const lefts = [...grid.querySelectorAll("label")].map((l) =>
        Math.round(l.getBoundingClientRect().left),
      );
      return new Set(lefts).size;
    }),
  );
  // 28rem, 20rem and 13rem in one window.
  expect(columns).toEqual([2, 1, 1]);
});

test("Components/Status & identity/ConnectionStatus · the pill keeps its word beside a long title", async ({
  page,
}) => {
  await open(
    page,
    "components-status-identity-connectionstatus--long-content",
    390,
  );
  const word = page
    .getByTestId("header")
    .locator('[data-slot="connection-status"] button > span');
  await word.waitFor();
  expect(await word.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});
