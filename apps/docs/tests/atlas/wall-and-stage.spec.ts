/**
 * What the sweep's four widths do not reach ("the sweep has
 * holes"): the wall and the board at every other BRIEF width plus 640, the
 * quick look's scroll and focus, the forced states the matrix paints, and the
 * stage toolbar on a touch phone.
 */
import { expect, test, type Page } from "@playwright/test";
import { go, trackRequests } from "./_helpers/route";
import { scrollStep } from "./_helpers/scroll";

const WIDTHS = [
  { width: 640, height: 900 },
  { width: 768, height: 1024 },
  { width: 1024, height: 1366 },
  { width: 1180, height: 820 },
  { width: 1280, height: 800 },
  { width: 1728, height: 1117 },
  { width: 3440, height: 1440 },
];

async function loadWall(page: Page, height: number) {
  const more = page.locator("[data-wall-more]");
  if (await more.count()) await more.click();
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += height * 0.8) {
    await scrollStep(page, y);
    await page.waitForTimeout(60);
  }
  await page.waitForFunction(
    () => !document.querySelector('[data-tile][data-loaded="0"]'),
    undefined,
    { timeout: 60_000 },
  );
  await page.waitForTimeout(2000);
}

for (const vp of WIDTHS)
  test(`the wall and the board hold at ${vp.width}`, async ({ page }) => {
    const inflight = trackRequests(page);
    await page.setViewportSize(vp);
    await page.goto("/#/");
    const problems: string[] = [];
    for (const route of ["#/status", "#/all"]) {
      expect(await go(page, route, "day", inflight)).toBe(true);
      const over = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      if (over > 1) problems.push(`${route}: scrolls sideways by ${over} px`);
    }
    await loadWall(page, vp.height);
    const wall = await page.evaluate(() => {
      const out: string[] = [];
      for (const s of document.querySelectorAll<HTMLElement>(
        "[data-tile] [data-specimen]",
      )) {
        const id = s.getAttribute("data-specimen");
        if (s.dataset["cut"]) out.push(`${id}: cut (${s.dataset["cut"]})`);
        if (s.dataset["trunc"])
          out.push(`${id}: truncated (${s.dataset["trunc"]})`);
        if (s.dataset["midword"])
          out.push(`${id}: a word broken mid-word (${s.dataset["midword"]})`);
        if (s.hasAttribute("data-below-floor"))
          out.push(`${id}: under the 11 px floor`);
      }
      // No empty cell above a family's last row: a gap closes by widening a
      // neighbour, and a family ends on a shorter row rather than stretch a
      // small tile.
      for (const box of document.querySelectorAll<HTMLElement>(
        "[data-wall-box]",
      )) {
        if (box.dataset["wallMode"] !== "grid") continue;
        const family =
          box.closest<HTMLElement>("[data-wall-family]")?.dataset[
            "wallFamily"
          ] ?? "wall";
        const cols = Number(box.dataset["wallCols"]);
        const taken = new Set<string>();
        let rows = 0;
        for (const li of box.querySelectorAll<HTMLElement>(
          "[data-wall-cell]",
        )) {
          const cs = getComputedStyle(li);
          const c0 = parseInt(cs.gridColumnStart) - 1;
          const r0 = parseInt(cs.gridRowStart) - 1;
          const cw = parseInt(
            /span (\d+)/.exec(li.style.gridColumn)?.[1] ?? "1",
          );
          const rh = parseInt(/span (\d+)/.exec(li.style.gridRow)?.[1] ?? "1");
          rows = Math.max(rows, r0 + rh);
          for (let y = r0; y < r0 + rh; y++)
            for (let x = c0; x < c0 + cw; x++) taken.add(`${y},${x}`);
        }
        let holes = 0;
        for (let y = 0; y < rows - 1; y++)
          for (let x = 0; x < cols; x++) if (!taken.has(`${y},${x}`)) holes++;
        if (holes)
          out.push(`${family} leaves ${holes} empty cells above its last row`);
      }
      return out;
    });
    for (const w of wall) problems.push(`#/all: ${w}`);
    expect(problems).toEqual([]);
  });

for (const vp of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
])
  test(`a quick look opens in place and gives focus back at ${vp.width}`, async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    await page.setViewportSize(vp);
    await page.goto("/#/");
    expect(await go(page, "#/all", "day", inflight)).toBe(true);
    // A component tile (the pattern tile is a link to its page, not a quick look).
    const tile = page.locator("[data-wall] button[data-tile]").nth(4);
    await tile.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const id = await tile.getAttribute("data-tile");
    await tile.focus();
    const before = await page.evaluate(() => scrollY);
    await page.keyboard.press("Enter");
    const look = page.locator(`[data-quicklook="${id}"]`);
    await expect(look).toBeVisible();
    // The page under the sheet does not jump to the register.
    expect(
      Math.abs((await page.evaluate(() => scrollY)) - before),
    ).toBeLessThan(3);
    expect(
      await page.evaluate(
        (sel) => !!document.activeElement?.closest(sel),
        `[data-quicklook="${id}"], [role=dialog]`,
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(look).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(() => document.activeElement?.getAttribute("data-tile")),
      )
      .toBe(id);
  });

test("the matrix paints the kit's own hover: every forced rule installed, and hover differs from rest", async ({
  page,
}) => {
  const inflight = trackRequests(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/");
  expect(await go(page, "#/c/button", "day", inflight)).toBe(true);
  // The matrix mounts its forced states once it is on screen.
  await page.locator("#sec-matrix").scrollIntoViewIfNeeded();
  await page.waitForSelector("style[data-sc-forced-states]", {
    state: "attached",
  });
  const sheet = await page.evaluate(() => {
    const el = document.querySelector<HTMLStyleElement>(
      "style[data-sc-forced-states]",
    )!;
    return {
      installed: Number(el.dataset["scForcedStates"]),
      rules: el.sheet?.cssRules.length ?? 0,
    };
  });
  expect(sheet.installed).toBeGreaterThan(20);
  expect(sheet.rules).toBe(sheet.installed);
  const paint = await page.evaluate(() => {
    const cell = (s: string) =>
      document.querySelector<HTMLElement>(
        `[data-force-state="${s}"] [data-slot="button"]`,
      );
    const look = (el: HTMLElement | null) =>
      el
        ? `${getComputedStyle(el).backgroundColor} ${getComputedStyle(el).backgroundPosition} ${getComputedStyle(el).boxShadow}`
        : "";
    return { rest: look(cell("rest")), hover: look(cell("hover")) };
  });
  expect(paint.rest).not.toBe("");
  expect(paint.hover).not.toBe(paint.rest);
});

for (const width of [320, 390])
  test(`every stage toolbar option sits inside its group on a ${width} touch phone`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width, height: 800 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    await page.goto("/#/c/button");
    await page.waitForSelector('[role="toolbar"] [role="radio"]');
    const off = await page.evaluate(() => {
      const out: string[] = [];
      for (const g of document.querySelectorAll<HTMLElement>(
        '[role="toolbar"] [role="radiogroup"]',
      )) {
        const gr = g.getBoundingClientRect();
        for (const r of g.querySelectorAll<HTMLElement>('[role="radio"]')) {
          const rr = r.getBoundingClientRect();
          if (rr.width < 1) continue;
          if (
            rr.left < gr.left - 1 ||
            rr.right > gr.right + 1 ||
            rr.top < gr.top - 1 ||
            rr.bottom > gr.bottom + 1
          )
            out.push(
              `${r.textContent?.trim()} outside ${g.getAttribute("aria-label")}`,
            );
          // The tap target: the drawn box grown by the kit's hit-area (::after).
          const after = parseFloat(getComputedStyle(r, "::after").height) || 0;
          const target = Math.max(rr.height, after);
          if (target < 43.5)
            out.push(
              `${r.textContent?.trim()}: a ${Math.round(target)} px target`,
            );
        }
      }
      return out;
    });
    expect(off).toEqual([]);
    await ctx.close();
  });
