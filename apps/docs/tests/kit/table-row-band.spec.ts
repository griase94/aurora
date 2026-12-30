/**
 * The band under the pointer is the row's: it notes the band in a variable and
 * its cells draw it, on the table's own ground, whatever lies behind the table.
 * Only a browser can say what a cell reads there.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ viewport: { width: 1280, height: 900 } });

test("a row under the pointer has the table's ground and the band, the others none", async ({
  page,
}) => {
  await page.goto(storyUrl("components-data-display-table--linked-rows"), {
    waitUntil: "load",
  });
  const rows = page.locator('.au-table tbody [data-slot="table-row"]');
  await rows.first().waitFor();
  // A ground no other part of the page has.
  await page
    .locator(".au-table")
    .first()
    .evaluate((el) =>
      el.style.setProperty("--au-table-ground", "rgb(1, 2, 3)"),
    );
  const cells = (row: number) =>
    rows.nth(row).evaluate((tr) =>
      [...tr.querySelectorAll(":scope > [data-row-cell]")].map((cell) => {
        const { backgroundColor, backgroundImage } = getComputedStyle(cell);
        return { ground: backgroundColor, band: backgroundImage !== "none" };
      }),
    );
  await rows.first().hover();
  const under = await cells(0);
  expect(under.length).toBeGreaterThan(1);
  for (const cell of under)
    expect(cell).toEqual({ ground: "rgb(1, 2, 3)", band: true });
  for (const cell of await cells(1)) expect(cell.band).toBe(false);

  // A pinned cell stands on the same ground, so the row is one band.
  await rows
    .first()
    .evaluate((tr) => tr.children[0]!.setAttribute("data-pin", "start"));
  expect((await cells(0))[0]).toEqual({ ground: "rgb(1, 2, 3)", band: true });

  // The current row keeps its own ground under the pointer.
  await rows.first().evaluate((tr) => tr.setAttribute("data-current", ""));
  for (const cell of await cells(0))
    expect(cell.ground).not.toBe("rgb(1, 2, 3)");
});

for (const dir of ["ltr", "rtl"])
  test(`the ring of a row under the keyboard is drawn by all its cells, and by no other row's: ${dir}`, async ({
    page,
  }) => {
    await page.goto(storyUrl("components-data-display-table--linked-rows"), {
      waitUntil: "load",
    });
    await page.evaluate((dir) => (document.documentElement.dir = dir), dir);
    const rows = page.locator('.au-table tbody [data-slot="table-row"]');
    await rows.first().waitFor();
    // The keyboard first: a focus set by a script counts as its own from then on.
    await page.keyboard.press("Tab");
    await rows.first().locator('[data-slot="table-row-action"]').focus();
    const shadows = (row: number) =>
      rows
        .nth(row)
        .evaluate((tr) =>
          [...tr.querySelectorAll(":scope > [data-row-cell]")].map(
            (cell) => getComputedStyle(cell).boxShadow,
          ),
        );
    const ring = await shadows(0);
    expect(ring.length).toBeGreaterThan(1);
    for (const shadow of ring)
      expect(shadow).toContain("0px 2px 0px 0px inset");
    // The sides only at the row's two ends, whichever way it reads.
    const side = dir === "ltr" ? 1 : -1;
    expect(ring[0]).toContain(`${2 * side}px 0px 0px 0px inset`);
    expect(ring.at(-1)).toContain(`${-2 * side}px 0px 0px 0px inset`);
    for (const shadow of await shadows(1)) expect(shadow).toBe("none");
  });
