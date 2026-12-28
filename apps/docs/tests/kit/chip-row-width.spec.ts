/**
 * A chip row that may scroll asks its own width, never the window's: one line
 * while it is narrower than 34rem (544px), lines that wrap from there. And it
 * keeps its width where its chips give it (a toolbar), which a container query
 * could not.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const OVERFLOW = "components-choice-filterchips--overflow";

async function open(page: Page, id: string, width: number, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(storyUrl(id));
  await page.locator('[data-slot="filter-chips"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
}

/** The shape of a row, after its box got a width of its own. */
const shape = (page: Page, row: string, box?: number, dir = "ltr") =>
  page
    .locator(row)
    .first()
    .evaluate(
      async (el, [px, d]) => {
        const parent = el.parentElement!;
        parent.dir = d as string;
        if (px) {
          parent.style.boxSizing = "content-box";
          parent.style.padding = "0 24px";
          parent.style.width = `${px}px`;
        }
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        const chips = [
          ...el.querySelectorAll<HTMLElement>('[role="radio"], [aria-pressed]'),
        ].map((c) => c.getBoundingClientRect());
        const own = el.getBoundingClientRect();
        return {
          lines: new Set(chips.map((c) => Math.round(c.top))).size,
          overflow: el.getAttribute("data-overflow"),
          scrolls: el.scrollWidth - el.clientWidth > 1,
          narrowest: Math.min(...chips.map((c) => c.width)),
          width: own.width,
          page:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        };
      },
      [box ?? 0, dir] as const,
    );

const ROW = '#storybook-root [data-slot="filter-chips"]';

for (const dir of ["ltr", "rtl"])
  for (const width of [1440, 3440])
    test(`Components/Choice/FilterChips · one line under 34rem of its own width, wrapped from there, in a ${width}px window, ${dir}`, async ({
      page,
    }) => {
      await open(page, OVERFLOW, width);
      for (const box of [400, 543]) {
        const row = await shape(page, ROW, box, dir);
        expect(row, `${box}px`).toMatchObject({
          lines: 1,
          overflow: "end",
          scrolls: true,
        });
      }
      const wide = await shape(page, ROW, 544, dir);
      expect(wide.lines).toBeGreaterThan(1);
      expect(wide).toMatchObject({ overflow: null, scrolls: false, page: 0 });
    });

test("Components/Choice/FilterChips · a phone has the one line, and the page stays in the window", async ({
  page,
}) => {
  await open(page, OVERFLOW, 390, 844);
  expect(await shape(page, ROW)).toMatchObject({
    lines: 1,
    // The chosen chip is in view, so the row goes on to both sides.
    overflow: "both",
    page: 0,
  });
});

test("Components/Choice/FilterChips · in a toolbar the row is as wide as its chips, and still", async ({
  page,
}) => {
  await open(page, "components-choice-filterchips--own-width", 1440);
  const box = '#storybook-root [data-box="toolbar"]';
  const row = await shape(page, `${box} [data-slot="filter-chips"]`);
  expect(row).toMatchObject({ lines: 1, overflow: null, scrolls: false });
  // Nothing between the last chip and its neighbour but the toolbar's gap and the focus room.
  const gap = await page.locator(box).evaluate((el) => {
    const last = [...el.querySelectorAll('[role="radio"]')].at(-1)!;
    const next = el.querySelector("button:not([role])")!;
    return (
      next.getBoundingClientRect().left - last.getBoundingClientRect().right
    );
  });
  expect(gap).toBeGreaterThanOrEqual(12);
  expect(gap).toBeLessThanOrEqual(17);
  // Reaching the last chip moves nothing: the row fits.
  await page.locator(`${box} [role="radio"]`).last().focus();
  expect(
    await page
      .locator(`${box} [data-slot="filter-chips"]`)
      .evaluate((el) => el.scrollLeft),
  ).toBe(0);
});

test("Components/Choice/FilterChips · the room for the glow covers no neighbour", async ({
  page,
}) => {
  await open(page, OVERFLOW, 390, 844);
  const hit = await page.locator(ROW).evaluate((row) => {
    const box = row.getBoundingClientRect();
    const at = (y: number) =>
      row.contains(document.elementFromPoint(box.left + 40, y));
    return { room: at(box.top + 6), chips: at(box.top + box.height / 2) };
  });
  expect(hit).toEqual({ room: false, chips: true });
});

test("Components/Page frames/AppShell · behind the rail at 744 a chip row wraps", async ({
  page,
}) => {
  await open(page, "components-data-display-listhead--in-shell", 744, 1133);
  // The list's own chips fit; the row moves to the top of the shell's column
  // with more chips than one line holds.
  const row = await page
    .locator('[data-slot="app-shell"]')
    .first()
    .evaluate(async (shell) => {
      const el = shell
        .querySelector('[data-slot="filter-chips-line"]')!
        .closest<HTMLElement>('[data-slot="filter-chips"]')!;
      const line = el.firstElementChild!;
      const own = [...line.children];
      for (let i = 0; i < 3; i++)
        line.append(...own.map((chip) => chip.cloneNode(true)));
      const box = document.createElement("div");
      shell.querySelector("main")!.prepend(box);
      box.append(el);
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
      return {
        column: box.getBoundingClientRect().width,
        lines: new Set(
          [...line.children].map((c) =>
            Math.round(c.getBoundingClientRect().top),
          ),
        ).size,
        scrolls: el.scrollWidth - el.clientWidth > 1,
      };
    });
  // Narrower than the window (the rail), wide enough for the tablet form.
  expect(row.column).toBeGreaterThanOrEqual(544);
  expect(row.column).toBeLessThan(744);
  expect(row.lines).toBeGreaterThan(1);
  expect(row.scrolls).toBe(false);
});
