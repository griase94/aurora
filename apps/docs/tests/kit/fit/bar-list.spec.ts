/**
 * The robustness sweep for BarList, and what only a layout can show: equal
 * lengths mean equal amounts in every row and at every width, zero stands on
 * one line, and so do the ends of the amounts.
 */
import { expect, test, type Page } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const BARS = "components-data-display-barlist";

const stories = [
  ...new Set([
    `${BARS}--widths`,
    `${BARS}--long-content`,
    ...pickFitStories([BARS]),
  ]),
];

for (const c of fitCases("bar-list", stories)) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

/** Sets the list's width and the text size, and lets the bars arrive. */
async function setRoom(page: Page, width: number, text: number) {
  await page.evaluate(
    ([w, t]) => {
      document.documentElement.style.fontSize = `${t}%`;
      const root = document.querySelector<HTMLElement>("#storybook-root")!;
      root.style.inlineSize = `${w}px`;
      root.style.maxInlineSize = "none";
    },
    [width, text] as const,
  );
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished)),
  );
}

/** The boxes of every row of the page's lists, in order. */
const readRows = (page: Page) =>
  page.locator('[data-slot="bar-list-item"]').evaluateAll((rows) =>
    rows.map((row) => {
      const box = (slot: string) => {
        const r = row
          .querySelector(`[data-slot="bar-list-${slot}"]`)
          ?.getBoundingClientRect();
        return r && { left: r.left, right: r.right, width: r.width };
      };
      return {
        track: box("track")!,
        fill: box("fill"),
        zero: box("zero"),
        value: box("value")!,
      };
    }),
  );

const spread = (values: number[]) => Math.max(...values) - Math.min(...values);

for (const text of [100, 200])
  test(`one scale, one zero and one edge from 160 to 1920 px at ${text} % text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 2000, height: 1200 });
    await openStory(page, `${BARS}--scale`);
    for (const width of [160, 256, 320, 390, 480, 640, 960, 1920]) {
      await setRoom(page, width, text);
      const at = `${width} px, ${text} %`;
      const rows = await readRows(page);
      // The story: 1000, 2000, -1000, 1 and -1.
      expect(rows, at).toHaveLength(5);
      const [once, twice, below, little, less] = rows;
      const length = (row: (typeof rows)[number] | undefined) =>
        row!.fill!.width;
      expect(Math.abs(length(twice) - 2 * length(once)), at).toBeLessThan(1);
      expect(Math.abs(length(below) - length(once)), at).toBeLessThan(1);
      const zero = once!.zero!.left;
      expect(spread(rows.map((r) => r.zero!.left)), at).toBeLessThan(0.5);
      expect(spread(rows.map((r) => r.track.left)), at).toBeLessThan(0.5);
      expect(spread(rows.map((r) => r.track.right)), at).toBeLessThan(0.5);
      expect(spread(rows.map((r) => r.value.right)), at).toBeLessThan(0.5);
      // Hardly anything is still seen, and on its side of zero.
      expect(length(little), at).toBeGreaterThanOrEqual(2.99);
      expect(length(less), at).toBeGreaterThanOrEqual(2.99);
      expect(little!.fill!.left, at).toBeGreaterThanOrEqual(zero - 0.1);
      expect(less!.fill!.right, at).toBeLessThanOrEqual(zero + 1.1);
      for (const row of rows) {
        expect(row.fill!.left, at).toBeGreaterThanOrEqual(row.track.left - 0.5);
        expect(row.fill!.right, at).toBeLessThanOrEqual(row.track.right + 0.5);
      }
      const list = await page
        .locator('[data-slot="bar-list"]')
        .evaluate((el) => [el.scrollWidth, el.clientWidth]);
      expect(list[0], at).toBeLessThanOrEqual(list[1]! + 1);
    }
  });

test("a little below zero is seen where zero is at the start", async ({
  page,
}) => {
  await openStory(page, `${BARS}--edges`);
  const list = page.getByRole("list", { name: "Hardly anything below zero" });
  const track = (await list
    .locator('[data-slot="bar-list-track"]')
    .last()
    .boundingBox())!;
  const fill = (await list
    .locator('[data-slot="bar-list-fill"]')
    .last()
    .boundingBox())!;
  expect(fill.width).toBeGreaterThanOrEqual(2.99);
  expect(fill.x).toBeGreaterThanOrEqual(track.x - 0.1);
  expect(fill.x + fill.width).toBeLessThan(track.x + 4);
});

for (const text of [100, 200])
  test(`a bar too short to be true is lower than one that is, at ${text} % text`, async ({
    page,
  }) => {
    await openStory(page, `${BARS}--edges`);
    const rows = page
      .getByRole("list", { name: "Short, and too small to draw" })
      .locator('[data-slot="bar-list-item"]');
    let partSeen = false;
    for (const width of [256, 390, 480, 700]) {
      await setRoom(page, width, text);
      const [rent, short, between, tiny] = await rows.evaluateAll((els) =>
        els.map((el) => {
          const track = el
            .querySelector('[data-slot="bar-list-track"]')!
            .getBoundingClientRect();
          const fill = el
            .querySelector('[data-slot="bar-list-fill"]')!
            .getBoundingClientRect();
          const share = parseFloat(
            (el as HTMLElement).style.getPropertyValue("--_length"),
          );
          return {
            // How long the bar would be without a least length.
            real: share * el.querySelector(".scale")!.clientWidth,
            height: fill.height,
            width: fill.width,
            full: track.height,
            off: fill.top + fill.height / 2 - (track.top + track.height / 2),
          };
        }),
      );
      const at = `${width} px`;
      expect(rent!.height, at).toBeCloseTo(rent!.full, 1);
      for (const row of [short!, between!, tiny!]) {
        const want = Math.max(3, Math.min(1, row.real / 3) * row.full);
        expect(Math.abs(row.height - want), at).toBeLessThan(0.6);
        expect(row.width, at).toBeGreaterThanOrEqual(2.99);
        expect(Math.abs(row.off), at).toBeLessThan(0.6);
      }
      expect(tiny!.height, at).toBeLessThanOrEqual(3.1);
      expect(short!.height, at).toBeGreaterThan(tiny!.height + 1);
      // Neither a dot nor full: the height says how little it is.
      if (between!.real > 1.3 && between!.real < 2.7) {
        expect(between!.height, at).toBeGreaterThan(tiny!.height + 0.2);
        expect(between!.height, at).toBeLessThan(short!.height - 0.2);
        partSeen = true;
      }
    }
    expect(partSeen).toBe(true);
  });

test("the result's amount ends on the line of the others", async ({ page }) => {
  await openStory(page, `${BARS}--two-amounts`);
  for (const width of [160, 320, 640]) {
    await setRoom(page, width, 100);
    const ends = await page
      .locator(
        '[data-slot="bar-list-value"], [data-slot="bar-list-result-value"]',
      )
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right));
    expect(ends).toHaveLength(3);
    expect(spread(ends), `${width} px`).toBeLessThan(0.5);
  }
});

test("under the bar, every detail stands at the start, wrapped or not", async ({
  page,
}) => {
  await openStory(page, `${BARS}--detail`);
  await setRoom(page, 160, 100);
  const lists = await page
    .locator('[data-slot="bar-list"]')
    .evaluateAll((els) =>
      els.map((el) =>
        [...el.querySelectorAll('[data-slot="bar-list-detail"]')].map(
          (d) =>
            d.getBoundingClientRect().left - el.getBoundingClientRect().left,
        ),
      ),
    );
  expect(lists.flat().length).toBeGreaterThan(4);
  for (const left of lists.flat()) expect(Math.abs(left)).toBeLessThan(0.5);
});

test("a wider list never has a shorter bar beside long figures", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 1200 });
  // The same long figures twice: in 20rem, and in 36rem.
  await openStory(page, `${BARS}--long-content`);
  const lists = await page
    .locator('[data-slot="bar-list"]')
    .evaluateAll((els) =>
      els.map(
        (el) =>
          el
            .querySelector('[data-slot="bar-list-track"]')!
            .getBoundingClientRect().width,
      ),
    );
  expect(lists).toHaveLength(2);
  expect(lists[1]!).toBeGreaterThanOrEqual(lists[0]!);
});

test("a parent that fits its content gives the list a width", async ({
  page,
}) => {
  await openStory(page, `${BARS}--scale`);
  const list = page.locator('[data-slot="bar-list"]');
  await list.evaluate((el) => {
    el.parentElement!.style.inlineSize = "fit-content";
  });
  expect((await list.boundingBox())!.width).toBeGreaterThan(200);
});

test("loading has the rows' height where the last figures are known", async ({
  page,
}) => {
  await openStory(page, `${BARS}--loading`);
  for (const width of [256, 320, 640]) {
    await setRoom(page, width, 100);
    const heights = await page
      .locator('[data-slot="bar-list"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(heights).toHaveLength(4);
    expect(Math.abs(heights[0]! - heights[1]!), `${width} px`).toBeLessThan(1);
    expect(Math.abs(heights[2]! - heights[3]!), `${width} px`).toBeLessThan(1);
  }
});

test("right to left: below zero lies to the right, amounts end at the left", async ({
  page,
}) => {
  await openStory(page, `${BARS}--rtl`);
  const [above, below] = await readRows(page);
  expect(above!.fill!.right).toBeLessThanOrEqual(above!.zero!.right + 0.5);
  expect(below!.fill!.left).toBeGreaterThanOrEqual(below!.zero!.left - 0.5);
  expect(Math.abs(above!.value.left - below!.value.left)).toBeLessThan(0.5);
});

test("it stops at 40rem and stands at the start", async ({ page }) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await openStory(page, `${BARS}--scale`);
  const box = (await page.locator('[data-slot="bar-list"]').boundingBox())!;
  expect(Math.abs(box.width - 640)).toBeLessThan(0.5);
  const start = await page
    .locator('[data-slot="bar-list"]')
    .evaluate((el) => el.parentElement!.getBoundingClientRect().left);
  expect(Math.abs(box.x - start)).toBeLessThan(0.5);
});

test("the upgrade note's recipe keeps every bar as high as its track", async ({
  page,
}) => {
  await openStory(page, `${BARS}--edges`);
  const heights = () =>
    page
      .getByRole("list", { name: "Short, and too small to draw" })
      .locator('[data-slot="bar-list-fill"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(Math.min(...(await heights()))).toBeLessThan(4);
  // As the note has it, where the upgrade command puts it.
  await page.addStyleTag({
    content: `@layer aurora.components {
      [data-slot="bar-list"] [data-slot="bar-list-fill"][data-side] { block-size: auto; }
    }`,
  });
  for (const height of await heights()) expect(height).toBeCloseTo(8, 1);
});
