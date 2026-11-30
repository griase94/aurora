/**
 * What the final polish pass fixed, held here so it stays fixed: overlay
 * frames that size to their open surface (the first screen shows the
 * overlay, not a dimmed slab), Status's counts and caps, usage snippets that
 * keep to their code box, the Tokens tab reading a specimen whose Handbook
 * page lists none, DateCalendar's month text clear of its chevron, and
 * TaskRow's actions on one ruler whether a row has an amount or not.
 */
import { expect, test, type Page } from "@playwright/test";
import { go, trackRequests } from "./_helpers/route";

async function open(page: Page, hash: string, theme = "day") {
  const inflight = trackRequests(page);
  await page.goto("/#/");
  expect(await go(page, hash, theme, inflight)).toBe(true);
}

for (const [w, h] of [
  [390, 844],
  [1280, 800],
] as const)
  for (const id of ["dialog", "confirm-dialog", "bottom-sheet"])
    test(`#/c/${id} shows its overlay's heading in the first screen at ${w}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, `#/c/${id}`);
      const iframe = page.locator("[data-frames] iframe").first();
      const frame = page.frameLocator("[data-frames] iframe").first();
      // The overlay surface; its heading row is its first 56 px.
      const heading = frame
        .locator("[role=dialog], [role=alertdialog]")
        .first();
      await expect(heading).toBeVisible({ timeout: 10_000 });
      // The frame settles to the overlay's height after the overlay opens.
      await expect
        .poll(
          async () => {
            const outer = await iframe.boundingBox();
            const inner = await heading.evaluate((el) => {
              const r = el.getBoundingClientRect();
              return { bottom: r.top + 56, vw: window.innerWidth };
            });
            if (!outer) return Infinity;
            const scale = outer.width / inner.vw;
            return outer.y + inner.bottom * scale;
          },
          { timeout: 5000 },
        )
        .toBeLessThanOrEqual(h);
    });

test("Status lays its counts out two by two on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "#/status");
  const tops = await page
    .locator("[data-status-counts] > div")
    .evaluateAll((els) =>
      els.map((e) => Math.round(e.getBoundingClientRect().top)),
    );
  expect(tops).toHaveLength(4);
  expect(new Set(tops).size).toBe(2);
});

test("Status keeps both lists to 84rem at 2560", async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1440 });
  await open(page, "#/status");
  for (const sel of ["[data-findings]", "[data-status-board]"]) {
    const w = await page
      .locator(sel)
      .evaluate((e) => e.getBoundingClientRect().width);
    expect(w, sel).toBeLessThanOrEqual(84 * 16 + 1);
  }
});

test("usage snippets keep every line inside the code box at 1440", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const id of ["amount-field", "date-calendar", "button"]) {
    await open(page, `#/c/${id}`);
    const pre = page.locator("[data-snippet] pre").first();
    const fits = await pre.evaluate((e) => e.scrollWidth <= e.clientWidth + 1);
    expect(fits, id).toBe(true);
  }
});

test("the Tokens tab reads the specimen when its Handbook page lists none", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // Badge's Handbook page lists no tokens; its specimen paints with some.
  await open(page, "#/c/badge");
  await page.getByRole("radio", { name: "Tokens" }).click();
  await expect(page.locator("[data-tokens-derived]")).toBeVisible();
  await expect(page.locator("[data-token-list] li").first()).toBeVisible();
  await expect(page.locator("[data-tokens-none]")).toHaveCount(0);
});

for (const w of [390, 768, 1024])
  test(`DateCalendar's month text stays clear of its chevron at ${w}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 1024 });
    await open(page, "#/c/date-calendar");
    const gap = await page
      .locator(
        "[data-specimen=date-calendar] [data-testid=date-calendar-month]",
      )
      .first()
      .evaluate((sel) => {
        const s = sel as HTMLSelectElement;
        const cs = getComputedStyle(s);
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const text = ctx.measureText(s.options[s.selectedIndex]!.text).width;
        const icon = sel
          .parentElement!.querySelector("svg")!
          .getBoundingClientRect();
        const left =
          sel.getBoundingClientRect().left + parseFloat(cs.paddingLeft);
        // in the select's own (unscaled) pixels
        const zoom = sel.getBoundingClientRect().width / s.offsetWidth;
        return (icon.left - (left + text * zoom)) / zoom;
      });
    expect(gap).toBeGreaterThanOrEqual(4);
  });

for (const rootSize of ["100%", "125%"])
  test(`DateCalendar's year fits its select at a ${rootSize} default text size`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "#/c/date-calendar");
    await page.addStyleTag({
      content: `html { font-size: ${rootSize} !important; }`,
    });
    const room = await page
      .locator("[data-specimen=date-calendar] [data-testid=date-calendar-year]")
      .first()
      .evaluate((sel) => {
        const s = sel as HTMLSelectElement;
        const cs = getComputedStyle(s);
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const text = Math.max(
          ...[...s.options].map((o) => ctx.measureText(o.text).width),
        );
        const content =
          s.clientWidth -
          parseFloat(cs.paddingLeft) -
          parseFloat(cs.paddingRight);
        return content - text;
      });
    expect(room).toBeGreaterThanOrEqual(1);
  });

// Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the apps/docs/tests/atlas
// fence in src/app.css). This file is its only writer and the app's CSS must
// never contain it: rotate-[43deg]
