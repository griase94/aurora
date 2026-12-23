/**
 * EntityRow's phone layouts, measured: `compact` puts status and amount
 * beside the name and the meta where they fit, `regular` keeps a line for
 * them. Whatever the width or the text size, nothing in a row overlaps and
 * every amount ends on one edge.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

interface Row {
  title: string;
  place: string | null;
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
        const line = name.getClientRects()[0]!;
        return {
          title: name.textContent!.trim(),
          place: slot("grid")!.getAttribute("data-phone-trail"),
          height: row.getBoundingClientRect().height,
          amountOnName:
            Math.abs(
              (amount.top + amount.bottom) / 2 - (line.top + line.bottom) / 2,
            ) < 3,
          amountRight: Math.round(amount.right),
          overlaps,
        };
      },
    ),
  );
}

async function open(page: Page, width: number, id = "phone-layout") {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(`components-data-display-entityrow--${id}`), {
    waitUntil: "load",
  });
  await page.getByTestId("phone-compact").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await expect(
    page.locator('[data-testid="phone-compact"] [data-phone-trail]').first(),
  ).toBeVisible();
}

test("each compact row takes the first place that has room", async ({
  page,
}, info) => {
  await open(page, 420);
  const compact = await measure(page, "compact");
  const regular = await measure(page, "regular");
  const heights = compact.map(
    (r, i) => `${r.title}: ${regular[i]!.height} -> ${r.height} (${r.place})`,
  );
  info.annotations.push({ type: "heights", description: heights.join("; ") });
  console.log(heights.join("\n"));
  expect(compact.map((r) => r.place)).toEqual([
    "split",
    "meta",
    "split",
    "title",
    "title",
  ]);
  expect(compact.map((r) => r.amountOnName)).toEqual([
    true,
    false,
    true,
    true,
    true,
  ]);
  expect(regular.every((r) => r.place === null && !r.amountOnName)).toBe(true);
  // Name and one meta line: a line shorter than the regular row.
  expect(compact[0]!.height).toBeLessThan(regular[0]!.height - 15);
  compact.forEach((r, i) =>
    expect(r.height).toBeLessThanOrEqual(regular[i]!.height),
  );
});

for (const { width, text } of [
  { width: 320, text: 100 },
  { width: 390, text: 100 },
  { width: 390, text: 200 },
]) {
  test(`nothing overlaps and the amounts share an edge at ${width}, text ${text} %`, async ({
    page,
  }) => {
    await open(page, width);
    // After the first measure: the rows have to follow the new text size.
    await page.evaluate((t) => {
      document.documentElement.style.fontSize = `${t}%`;
    }, text);
    await expect(async () => {
      for (const layout of ["compact", "regular"]) {
        const rows = await measure(page, layout);
        expect(rows.flatMap((r) => r.overlaps)).toEqual([]);
        expect(new Set(rows.map((r) => r.amountRight)).size).toBe(1);
      }
    }).toPass({ timeout: 5_000 });
  });
}

test("a row follows its content and its width", async ({ page }) => {
  await open(page, 420);
  const grid = page
    .getByTestId("phone-compact")
    .locator('[data-slot="entity-row-grid"]')
    .first();
  const name = grid.locator('[data-slot="entity-row-title"] > span');
  await expect(grid).toHaveAttribute("data-phone-trail", "split");
  await name.evaluate((el) => {
    el.textContent = "Garden tools and everything else for the spring";
  });
  await expect(grid).toHaveAttribute("data-phone-trail", "meta");
  await name.evaluate((el) => (el.textContent = "Garden tools"));
  await expect(grid).toHaveAttribute("data-phone-trail", "split");
  // From 30rem the stylesheet's side by side row takes over.
  await page.setViewportSize({ width: 1000, height: 900 });
  await page
    .getByTestId("phone-compact")
    .evaluate((el) => (el.parentElement!.style.width = "600px"));
  await expect(grid).not.toHaveAttribute("data-phone-trail");
});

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
  await expect(row.locator("[data-phone-trail]")).toHaveCount(1);
  expect((await row.boundingBox())!.height).toBeLessThan(80);
});
