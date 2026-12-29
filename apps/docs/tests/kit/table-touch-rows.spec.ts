/**
 * Under a finger only what can be pressed takes a touch height: a row that
 * reads keeps its density's height, and so does a head without a control.
 * Emulated at 390 with a coarse pointer; the pointer decides, not the width.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const TITLE = "components-data-display-table";

const open = async (page: Page, story: string, args = "") => {
  await page.goto(storyUrl(`${TITLE}--${story}`) + args, { waitUntil: "load" });
  await page.locator('[data-slot="table"] tbody tr').first().waitFor();
  // One line in every cell: a second one makes any row taller.
  await page.addStyleTag({
    content: ".au-table :is(th, td) { white-space: nowrap !important; }",
  });
};

/** The heights of a table's head row, its body rows and its totals. */
const heights = (page: Page, name: string, density?: string) =>
  page
    .locator('[data-slot="table"]', {
      has: page.locator(`table[aria-label="${name}"]`),
    })
    .first()
    .evaluate((root, value) => {
      if (value) {
        root.setAttribute("data-aurora-density", value);
        root.toggleAttribute("data-kiosk", value === "kiosk");
      }
      const of = (rows: string) =>
        [...root.querySelectorAll(rows)].map((row) =>
          Math.round(row.getBoundingClientRect().height),
        );
      return {
        head: of("thead tr"),
        body: of("tbody tr"),
        foot: of("tfoot tr"),
      };
    }, density);

const all = (height: number, of: number[]) => of.map(() => height);

// The `keep` rule of the upgrade note `table-reading-rows`; change both together.
const KEEP = ".au-table { --au-table-read-h: var(--au-table-press-height); }";

for (const width of [390, 1440]) {
  test.describe(`table rows under a finger, ${width}`, () => {
    test.use({
      viewport: { width, height: 900 },
      hasTouch: true,
      isMobile: true,
    });

    test(`a row that reads keeps its density's height, ${width}`, async ({
      page,
    }) => {
      await open(page, "rows-to-read");
      for (const [density, row, head] of [
        [undefined, 40, 36],
        ["compact", 32, 32],
        ["touch", 48, 44],
        ["kiosk", 64, 36],
      ] as const)
        for (const name of ["Twelve months", "Spending by category"]) {
          const h = await heights(page, name, density);
          expect(h.body, `${name}, ${density}`).toEqual(all(row, h.body));
          expect(h.foot, `${name}, ${density}`).toEqual([row]);
          expect(h.head, `${name}, ${density}`).toEqual([head]);
        }
    });
  });
}

test.describe("table rows under a finger", () => {
  test.use({
    viewport: { width: 390, height: 900 },
    hasTouch: true,
    isMobile: true,
  });

  test("a compact scope around the table counts, and so does an app's own row height", async ({
    page,
  }) => {
    await open(page, "rows-to-read");
    await page.evaluate(() =>
      document.body.setAttribute("data-aurora-density", "compact"),
    );
    expect((await heights(page, "Twelve months")).body[0]).toBe(32);
    // A comfortable table inside it is its own scope.
    const own = await heights(page, "Twelve months", "comfortable");
    expect(own.body[0]).toBe(40);
    await page.addStyleTag({
      content: ".au-table { --au-row-h: 3.5rem !important; }",
    });
    expect((await heights(page, "Twelve months")).body[0]).toBe(56);
  });

  test("a row that opens, selects or holds a control is 44 px", async ({
    page,
  }) => {
    await open(page, "row-hover");
    for (const density of ["comfortable", "compact"]) {
      const action = await heights(page, "Rows that lead somewhere", density);
      expect(action.body, density).toEqual(all(44, action.body));
      const reading = density === "compact" ? 32 : 40;
      // The band on every row is a reading aid and makes no row a target.
      for (const name of ["Rows to read", "Always"]) {
        const h = await heights(page, name, density);
        expect(h.body, `${name}, ${density}`).toEqual(all(reading, h.body));
      }
      // Beside a reading row a row with a button, a field or a press grows alone.
      const rows = await page
        .locator('table[aria-label="Rows to read"] tbody tr')
        .evaluateAll((trs) => {
          const marks: ((tr: Element) => () => void)[] = [
            (tr) => {
              const b = document.createElement("button");
              tr.querySelector("td")!.append(b);
              return () => b.remove();
            },
            (tr) => {
              const i = document.createElement("input");
              i.type = "hidden";
              tr.querySelector("td")!.append(i);
              return () => i.remove();
            },
            (tr) => {
              tr.setAttribute("data-hover", "");
              return () => tr.removeAttribute("data-hover");
            },
          ];
          return marks.map((mark) => {
            const undo = mark(trs[0]!);
            const seen = trs.map((tr) =>
              Math.round(tr.getBoundingClientRect().height),
            );
            undo();
            return seen;
          });
        });
      const only = (h: number) => [h, reading, reading];
      expect(rows, density).toEqual([only(44), only(reading), only(44)]);
    }
  });

  test("a linked row is 44 px, a disabled one reads", async ({ page }) => {
    await open(page, "row-tones");
    const linked = await heights(page, "Invoices by state");
    for (const h of linked.body) expect(h).toBeGreaterThanOrEqual(44);
    await open(page, "states");
    const h = await heights(page, "Current and disabled rows");
    expect(h.body).toEqual([44, 44, 44, 40]);
  });

  test("loading and empty rows read; a marked head reserves the control's height", async ({
    page,
  }) => {
    await open(page, "states");
    const loading = await heights(page, "Loading");
    expect(loading.body).toEqual(all(40, loading.body));
    expect((await heights(page, "Empty")).body).toEqual([120]);
    await open(page, "row-controls", "&args=loading:!true");
    const reserved = await heights(page, "Staff this week");
    expect(reserved.body).toEqual(all(52, reserved.body));
  });

  test("a head is 44 px only where a column sorts or it holds a control", async ({
    page,
  }) => {
    await open(page, "rows-to-read");
    expect((await heights(page, "Twelve months")).head).toEqual([36]);
    await page
      .locator('table[aria-label="Twelve months"] thead th')
      .first()
      .evaluate((th) => th.append(document.createElement("button")));
    expect((await heights(page, "Twelve months")).head).toEqual([44]);
    await open(page, "row-hover");
    expect((await heights(page, "Rows to read")).head).toEqual([44]);
    const sort = page
      .locator('table[aria-label="Rows to read"] [data-slot="table-sort"]')
      .first();
    expect((await sort.boundingBox())!.height).toBeCloseTo(44, 0);
  });

  test("the upgrade note's rule brings 44 px back everywhere", async ({
    page,
  }) => {
    const content = `@layer aurora.components { ${KEEP} }`;
    await open(page, "rows-to-read");
    await page.addStyleTag({ content });
    for (const density of [undefined, "compact", "comfortable"])
      for (const name of ["Twelve months", "Spending by category"]) {
        const h = await heights(page, name, density);
        expect(
          [...h.head, ...h.body, ...h.foot],
          `${name}, ${density}`,
        ).toEqual(all(44, [...h.head, ...h.body, ...h.foot]));
      }
    // In a table with controls every row had the control's height.
    await open(page, "row-controls");
    await page.addStyleTag({ content });
    const rows = page.locator('table[aria-label="Staff this week"] tbody tr');
    await rows.first().evaluate((tr) => tr.lastElementChild!.remove());
    const h = await heights(page, "Staff this week");
    expect(h.body).toEqual(all(52, h.body));
    expect(h.head).toEqual([44]);
  });
});
