/**
 * Under a finger rows are touch targets until a table says it only reads; a
 * press in it after all lifts all its rows. Its head goes by itself.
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

  test("a table that does not say it reads has 44 px rows", async ({
    page,
  }) => {
    await open(page, "rows-to-read");
    for (const density of ["comfortable", "compact"]) {
      await page
        .locator('[data-slot="table"][data-row-use]')
        .evaluateAll((tables) =>
          tables.forEach((table) => table.removeAttribute("data-row-use")),
        );
      const h = await heights(page, "Twelve months", density);
      expect([...h.body, ...h.foot], density).toEqual(
        all(44, [...h.body, ...h.foot]),
      );
      expect(h.head, density).toEqual([density === "compact" ? 32 : 36]);
    }
  });

  test("one press in a table holds all its rows at 44 px", async ({ page }) => {
    for (const density of ["comfortable", "compact"]) {
      const reading = density === "compact" ? 32 : 40;
      for (const [what, height] of [
        ["button", 44],
        ["link", 44],
        ["press", 44],
        ["hidden input", reading],
      ] as const) {
        await open(page, "row-hover");
        // The band on every row is a reading aid and makes no row a target.
        for (const name of ["Rows to read", "Always"]) {
          const h = await heights(page, name, density);
          expect(h.body, `${name}, ${density}`).toEqual(all(reading, h.body));
        }
        // It holds in the first frame that shows the control.
        const next = await page
          .locator('table[aria-label="Rows to read"]')
          .evaluate(async (table, kind) => {
            const row = table.querySelector("tbody tr:last-child")!;
            if (kind === "press") row.setAttribute("data-hover", "");
            else
              row
                .querySelector("td")!
                .insertAdjacentHTML(
                  "beforeend",
                  kind === "button"
                    ? "<button></button>"
                    : kind === "link"
                      ? '<a href="#x"></a>'
                      : '<input type="hidden">',
                );
            await new Promise((r) => requestAnimationFrame(r));
            return [...table.querySelectorAll("tbody tr")].map((tr) =>
              Math.round(tr.getBoundingClientRect().height),
            );
          }, what);
        expect(next, `${what}, ${density}`).toEqual(all(height, next));
      }
      const action = await heights(page, "Rows that lead somewhere", density);
      expect(action.body, density).toEqual(all(44, action.body));
    }
    // A disabled row among rows that open is as high as they are.
    await open(page, "states");
    const h = await heights(page, "Current and disabled rows");
    expect(h.body).toEqual([44, 44, 44, 44]);
  });

  test("loading, empty and filled have one height", async ({ page }) => {
    await open(page, "loading-and-filled");
    for (const [kind, row] of [
      ["To read", 40],
      ["To open", 44],
    ] as const) {
      const loading = await heights(page, `${kind}, loading`);
      expect(loading.body, kind).toEqual(Array(5).fill(row));
      expect(await heights(page, `${kind}, ready`), kind).toEqual(loading);
      const empty = await heights(page, `${kind}, empty`);
      expect(empty.body, kind).toEqual([3 * row]);
      expect(empty.head, kind).toEqual(loading.head);
    }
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
    // A second line above it is as tall: the head decides as one.
    await page
      .locator('table[aria-label="Twelve months"] thead')
      .evaluate((head) => {
        const line = head.querySelector("tr")!.cloneNode(true) as HTMLElement;
        line.querySelector("button")!.remove();
        head.prepend(line);
      });
    expect((await heights(page, "Twelve months")).head).toEqual([44, 44]);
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
    for (const [density, row, head] of [
      ["touch", 48, 48],
      ["kiosk", 64, 44],
    ] as const) {
      const h = await heights(page, "Twelve months", density);
      expect([...h.body, ...h.foot], density).toEqual(
        all(row, [...h.body, ...h.foot]),
      );
      expect(h.head, density).toEqual([head]);
    }
    await open(page, "row-controls");
    await page.addStyleTag({ content });
    const h = await heights(page, "Staff this week");
    expect(h.body).toEqual(all(52, h.body));
    expect(h.head).toEqual([44]);
  });
});
