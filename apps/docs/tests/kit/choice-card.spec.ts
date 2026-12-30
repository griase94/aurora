/**
 * The card one chooses from, measured: RadioGroup's cards and an OptionGrid
 * draw the same boxes for the same options in both looks, the mark stands in
 * the middle of the card's whole content, and choosing a card moves nothing.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-choice-radiogroup--choice-cards";
const PARTS = ["radio-group", "option-grid"] as const;

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  await page.locator("[data-choice-card]").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Every card of one group; tops and lefts count from the card's own corner. */
const measure = (page: Page, look: string, part: string) =>
  page
    .locator(`[data-look="${look}"] [data-cards="${part}"] [data-choice-card]`)
    .evaluateAll((all) =>
      all.map((card) => {
        const box = card.getBoundingClientRect();
        const at = (selector: string) => {
          const r = card.querySelector(selector)!.getBoundingClientRect();
          return {
            left: r.left - box.left,
            top: r.top - box.top,
            width: r.width,
            height: r.height,
          };
        };
        const label = card.querySelector('[data-choice-part="label"]')!;
        const line = parseFloat(getComputedStyle(label).lineHeight);
        return {
          width: box.width,
          height: box.height,
          mark: at("[data-choice-mark]"),
          text: at('[data-choice-part="text"]'),
          label: at('[data-choice-part="label"]'),
          lines: Math.round(label.getBoundingClientRect().height / line),
          described: !!card.querySelector('[data-choice-part="description"]'),
        };
      }),
    );
type Card = Awaited<ReturnType<typeof measure>>[number];

/** The numbers of a card, for a comparison with a tolerance. */
const numbers = ({ width, height, mark, text, label }: Card) => [
  width,
  height,
  ...[mark, text, label].flatMap((r) => [r.left, r.top, r.width, r.height]),
];
function expectSame(a: Card, b: Card) {
  const other = numbers(b);
  numbers(a).forEach((n, i) =>
    expect(Math.abs(n - other[i]!)).toBeLessThanOrEqual(0.5),
  );
}

for (const width of [320, 390, 1440])
  for (const look of ["dot", "ring"]) {
    test(`${look} at ${width}: the mark stands in the middle of one line, two lines and a description`, async ({
      page,
    }) => {
      await open(page, width);
      for (const part of PARTS) {
        const cards = await measure(page, look, part);
        expect(cards).toHaveLength(3);
        const [one, two, described] = cards as [Card, Card, Card];
        expect([one.lines, one.described]).toEqual([1, false]);
        expect(two.lines).toBeGreaterThan(1);
        expect(described.described).toBe(true);
        for (const { height, mark, text } of cards) {
          const middle = text.top + text.height / 2;
          expect(
            Math.abs(mark.top + mark.height / 2 - middle),
          ).toBeLessThanOrEqual(0.5);
          expect(Math.abs(height / 2 - middle)).toBeLessThanOrEqual(0.5);
          expect(height).toBeGreaterThanOrEqual(44);
        }
        expect(one.height).toBeCloseTo(look === "dot" ? 56 : 44, 0);
      }
    });

    test(`${look} at ${width}: RadioGroup and OptionGrid draw the same boxes`, async ({
      page,
    }) => {
      await open(page, width);
      const [items, options] = await Promise.all(
        PARTS.map((part) => measure(page, look, part)),
      );
      expect(items).toHaveLength(3);
      items!.forEach((card, i) => expectSame(card, options![i]!));
    });

    test(`${look} at ${width}: choosing a card moves nothing in it`, async ({
      page,
    }) => {
      await open(page, width);
      for (const part of PARTS) {
        const before = await measure(page, look, part);
        const group = page.locator(
          `[data-look="${look}"] [data-cards="${part}"]`,
        );
        for (const i of [1, 2, 0]) {
          await group.locator("[data-choice-card]").nth(i).click();
          await expect(group.getByRole("radio").nth(i)).toBeChecked();
          const after = await measure(page, look, part);
          after.forEach((card, n) => expectSame(card, before[n]!));
        }
      }
    });
  }

test("the two looks: the chosen edge and the fill of the mark, alike in both components", async ({
  page,
}) => {
  await open(page, 1440);
  const chosen = (look: string, part: string) =>
    page
      .locator(
        `[data-look="${look}"] [data-cards="${part}"] [data-choice-card]:has(:checked)`,
      )
      .evaluate((card) => {
        const mark = card.querySelector("[data-choice-mark]")!;
        const { boxShadow, backgroundColor, fontSize } = getComputedStyle(card);
        const circle = getComputedStyle(mark);
        const core = getComputedStyle(mark, "::after");
        return {
          boxShadow,
          backgroundColor,
          fontSize,
          fill: circle.backgroundColor,
          edge: circle.borderTopColor,
          core: [core.backgroundColor, core.width, core.opacity],
        };
      });
  for (const look of ["dot", "ring"]) {
    const drawn = await chosen(look, "radio-group");
    expect(await chosen(look, "option-grid")).toEqual(drawn);
    expect(drawn.boxShadow).toContain(
      `0px 0px 0px ${look === "dot" ? 2 : 1}px inset`,
    );
    expect(drawn.fontSize).toBe(look === "dot" ? "15px" : "13px");
    // Filled: mark and edge are one colour. Open: the core has the edge's.
    expect(drawn.fill === drawn.edge).toBe(look === "dot");
    expect(drawn.core[0] === drawn.edge).toBe(look === "ring");
  }
});

test("forced colours: the chosen card has an edge of its own, and it moves nothing", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, 390);
  for (const look of ["dot", "ring"])
    for (const part of PARTS) {
      const card = page
        .locator(`[data-look="${look}"] [data-cards="${part}"]`)
        .locator("[data-choice-card]");
      const edge = (i: number) =>
        card.nth(i).evaluate((el) => getComputedStyle(el).borderTopColor);
      expect(await edge(0)).not.toBe(await edge(1));
      const before = await measure(page, look, part);
      await card.nth(1).click();
      const after = await measure(page, look, part);
      after.forEach((c, i) => expectSame(c, before[i]!));
    }
});
