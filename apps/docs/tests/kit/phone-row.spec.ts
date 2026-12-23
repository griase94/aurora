/**
 * EntityRow's phone layouts, measured (styles/row-phone.css): `compact` stands
 * status and amount at the end of the name's line, `regular` gives them a line
 * of their own. Whatever the width or the text size, nothing in a row overlaps
 * and every amount ends on one edge.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

interface Row {
  title: string;
  height: number;
  /** The amount is centred on the name's first line. */
  amountOnName: boolean;
  amountRight: number;
  overlaps: string[];
}

async function measure(page: Page, layout: string): Promise<Row[]> {
  return page.getByTestId(`phone-${layout}`).evaluate((list) =>
    [...list.querySelectorAll<HTMLElement>('[data-slot="entity-row"]')].map(
      (row) => {
        const slot = (s: string) =>
          row.querySelector<HTMLElement>(`[data-slot="entity-row-${s}"]`);
        const name = slot("title")!.firstElementChild!;
        const parts = [...slot("trail")!.children];
        const texts: [string, DOMRect[]][] = [
          ["name", [...name.getClientRects()]],
          ...[...(slot("meta")?.children ?? [])].map(
            (el, i): [string, DOMRect[]] => {
              const range = document.createRange();
              range.selectNodeContents(el);
              return [`fact ${i}`, [...range.getClientRects()]];
            },
          ),
          ...parts.map((el, i): [string, DOMRect[]] => [
            `part ${i}`,
            [el.getBoundingClientRect()],
          ]),
        ];
        const overlaps: string[] = [];
        texts.forEach(([a, as], i) => {
          for (const [b, bs] of texts.slice(i + 1)) {
            const hit = as.some((r) =>
              bs.some(
                (q) =>
                  Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 &&
                  // A pill is taller than its text line: 3px is its edge.
                  Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 3,
              ),
            );
            if (hit) overlaps.push(`${a} / ${b}`);
          }
        });
        const amount = parts.at(-1)!.getBoundingClientRect();
        // The name's own lines: its box is one block, however often it wraps.
        const lines = document.createRange();
        lines.selectNodeContents(name);
        const line = lines.getClientRects()[0]!;
        return {
          title: name.textContent!.trim(),
          height: row.getBoundingClientRect().height,
          amountOnName:
            Math.abs(
              (amount.top + amount.bottom) / 2 - (line.top + line.bottom) / 2,
            ) < 3,
          amountRight: amount.right,
          overlaps,
        };
      },
    ),
  );
}

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl("components-data-display-entityrow--phone-layout"), {
    waitUntil: "load",
  });
  await page.getByTestId("phone-compact").waitFor();
  await page.evaluate(() => document.fonts.ready);
}

test("a compact row carries its amount on the name's line and is shorter", async ({
  page,
}) => {
  await open(page, 390);
  const compact = await measure(page, "compact");
  const regular = await measure(page, "regular");
  for (const [i, r] of compact.entries())
    console.log(`${r.title}: ${regular[i]!.height} -> ${r.height}`);
  expect(compact.every((r) => r.amountOnName)).toBe(true);
  expect(regular.some((r) => r.amountOnName)).toBe(false);
  // Name and one meta line: about a line shorter than the regular row.
  expect(compact[0]!.height).toBeLessThan(regular[0]!.height - 15);
  // The third row is the worst case, three facts beside a status of three
  // words: there the facts wrap once more and the pill takes two lines.
  for (const i of [0, 1, 3, 4])
    expect(compact[i]!.height).toBeLessThan(regular[i]!.height);
  expect(compact[2]!.height).toBeLessThan(regular[2]!.height + 10);
});

test("a row under 20rem keeps the regular layout", async ({ page }) => {
  await open(page, 320);
  const heights = async (layout: string) =>
    (await measure(page, layout)).map((r) => r.height);
  expect(await heights("compact")).toEqual(await heights("regular"));
});

for (const { width, text } of [
  { width: 320, text: 100 },
  { width: 360, text: 100 },
  { width: 390, text: 100 },
  { width: 390, text: 110 },
  { width: 390, text: 200 },
]) {
  test(`nothing overlaps and the amounts share an edge at ${width}, text ${text} %`, async ({
    page,
  }) => {
    await open(page, width);
    await page.evaluate((t) => {
      document.documentElement.style.fontSize = `${t}%`;
    }, text);
    for (const layout of ["compact", "regular"]) {
      const rows = await measure(page, layout);
      expect(rows.flatMap((r) => r.overlaps)).toEqual([]);
      const edges = rows.map((r) => r.amountRight);
      expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(1);
    }
  });
}

test("the columns a list lines up from 30rem cost a phone row no line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    storyUrl("components-data-display-entitylist--all-variants"),
    {
      waitUntil: "load",
    },
  );
  // Its pills and amounts carry a `min-w-*`; name and facts are one line each.
  const row = page
    .locator('[data-variant="ledger"] [data-slot="entity-row"]')
    .first();
  await row.waitFor();
  await page.evaluate(() => document.fonts.ready);
  expect((await row.boundingBox())!.height).toBeLessThan(80);
});
