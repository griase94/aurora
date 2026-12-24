/**
 * Behaviour the round-3 reviews found by hand, held here so it stays found:
 * the dusk seam at phone and desk widths, the colours two signature details
 * are drawn in, focus after the hero's reject, the status board's cells, the
 * quick look's one Esc, the phone dock and launcher, overlay pages that keep
 * their heading's focus, the drawer's "you are here", key conditions, strip
 * captions, Motion's forced states and its time scrub, and Home's length.
 */
import { expect, test, type Page } from "@playwright/test";
import { go, trackRequests } from "./_helpers/route";
import { scrollStep } from "./_helpers/scroll";

async function open(page: Page, hash: string, theme = "day") {
  const inflight = trackRequests(page);
  await page.goto("/#/");
  expect(await go(page, hash, theme, inflight)).toBe(true);
}

/** A colour as the browser resolves it, read through a probe element. */
async function resolved(page: Page, within: string, value: string) {
  return page.evaluate(
    ([sel, v]) => {
      const host = document.querySelector(sel!) ?? document.body;
      const p = document.createElement("span");
      p.style.color = v!;
      host.appendChild(p);
      const c = getComputedStyle(p).color;
      p.remove();
      return c;
    },
    [within, value],
  );
}

for (const width of [320, 375, 390, 768, 1280, 1440])
  test(`the dusk seam settles after a drag and a tap at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "#/");
    const dusk = page.locator("[data-dusk]").first();
    const knob = dusk.locator('[role="slider"]');
    await knob.scrollIntoViewIfNeeded();
    const box = (await knob.boundingBox())!;
    const plate = (await dusk.boundingBox())!;
    // Drag the knob a fifth of the plate and let go.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + box.width / 2 + plate.width / 5,
      box.y + box.height / 2,
      { steps: 8 },
    );
    await page.mouse.up();
    await expect(dusk).toHaveAttribute("data-settled", "1", { timeout: 4000 });
    const after = Number(await dusk.getAttribute("data-seam-pos"));
    expect(after).toBeGreaterThanOrEqual(0);
    expect(after).toBeLessThanOrEqual(100);
    // The knob stays on the plate, and the page never scrolls sideways.
    const k = (await knob.boundingBox())!;
    expect(k.x).toBeGreaterThanOrEqual(plate.x - 1);
    expect(k.x + k.width).toBeLessThanOrEqual(plate.x + plate.width + 1);
    // A tap on the plate, away from the knob, moves the seam and settles.
    const tapX =
      after > 50 ? plate.x + plate.width * 0.12 : plate.x + plate.width * 0.88;
    await page.mouse.click(tapX, plate.y + 24);
    // `data-settled` stays "1" from the drag (it only ever goes false to true),
    // so it cannot tell a tap from no tap: wait for the seam to leave its old
    // place instead.
    await expect
      .poll(async () => Number(await dusk.getAttribute("data-seam-pos")), {
        timeout: 4000,
      })
      .not.toBe(after);
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(over).toBeLessThanOrEqual(1);
  });

for (const theme of ["day", "night"])
  test(`the knob ring and the inspector outline wear their own colours (${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "#/", theme);
    const knob = page.locator('[data-dusk] [role="slider"]').first();
    await knob.focus();
    await page.keyboard.press("ArrowRight");
    await expect(knob).toBeFocused();
    const ring = await knob.evaluate((el) => getComputedStyle(el).outlineColor);
    expect(ring).toBe(
      await resolved(page, "[data-dusk]", "var(--sc-knob-ring)"),
    );

    await open(page, "#/c/button", theme);
    await page.keyboard.press("i");
    const target = page
      .locator('[data-section="stage"] [data-specimen] [data-slot="button"]')
      .first();
    await target.hover();
    const outline = page
      .locator("[data-own-outline][aria-hidden='true']")
      .last();
    await expect(outline).toBeVisible();
    const color = await outline.evaluate(
      (el) => getComputedStyle(el).outlineColor,
    );
    expect(color).toBe(await resolved(page, "main", "var(--sc-measure)"));
  });

test("after the hero's Ablehnen, focus lands on the next action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "#/");
  const reject = page.locator("[data-hero-reject]:visible").first();
  await reject.focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(() =>
      page.evaluate(
        () => !!document.activeElement?.closest("[data-hero-action]"),
      ),
    )
    .toBe(true);
});

for (const width of [768, 1024, 1180, 1280])
  test(`the status board's cells stay readable at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "#/status");
    const narrow = await page.evaluate(() => {
      const out: string[] = [];
      for (const td of document.querySelectorAll<HTMLElement>(
        "[data-status-board] td, [data-status-board] th",
      )) {
        const r = td.getBoundingClientRect();
        if (
          r.width > 0 &&
          r.width < 64 &&
          // Running text, not the one-word status mark, which the stacked
          // board sets in its own snug column (regressions.spec.ts checks
          // every cell stays inside its section).
          /\S\s+\S/.test((td.textContent ?? "").trim())
        )
          out.push(
            `${td.closest("tr")?.getAttribute("data-board-row")}: ${Math.round(r.width)} px`,
          );
      }
      return out.slice(0, 5);
    });
    expect(narrow).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThan(40_000);
  });

for (const id of ["dialog", "confirm-dialog", "bottom-sheet", "sheet"])
  test(`a quick look on the ${id} tile closes with one Esc and gives focus back`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "#/all");
    const tile = page.locator(`[data-wall] button[data-tile="${id}"]`);
    await tile.scrollIntoViewIfNeeded();
    await tile.focus();
    await page.keyboard.press("Enter");
    const look = page.locator(`[data-quicklook="${id}"]`);
    await expect(look).toBeVisible();
    // Focus starts on the sheet's title, not inside the specimen's frame.
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.id))
      .toBe("ql-title");
    // Tab reaches the sheet's close button without entering the frame.
    let closeSeen = false;
    for (let i = 0; i < 12 && !closeSeen; i++) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        label:
          document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent ??
          "",
      }));
      expect(where.tag).not.toBe("IFRAME");
      closeSeen = /close|schlie/i.test(where.label);
    }
    expect(closeSeen).toBe(true);
    await page.keyboard.press("Escape");
    await expect(look).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(() => document.activeElement?.getAttribute("data-tile")),
      )
      .toBe(id);
  });

for (const id of ["dialog", "confirm-dialog", "bottom-sheet", "dropdown-menu"])
  test(`the ${id} page keeps focus on its heading, and Tab stays in the page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, `#/c/${id}`);
    // Wait on the frame's open overlay, not the clock: before it mounts,
    // nothing has tried to take focus yet.
    await expect(
      page
        .frameLocator("[data-frames] iframe")
        .first()
        .locator('[role="dialog"], [role="alertdialog"], [role="menu"]')
        .first(),
    ).toBeVisible({ timeout: 10_000 });
    // The page takes focus back from the frame a moment after the overlay
    // shows (the frame's sc:steal), so the heading is waited for, not read
    // once: under a full run the read landed on MAIN first.
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.tagName))
      .toBe("H1");
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(() => document.activeElement?.tagName),
      ).not.toBe("IFRAME");
    }
  });

test("the overlay frame draws its anatomy pins inside the frame", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "#/c/dialog");
  await page.keyboard.press("a");
  await expect
    .poll(() => page.locator("[data-anatomy-row]:not([data-absent])").count(), {
      timeout: 8000,
    })
    .toBeGreaterThan(0);
});

for (const width of [320, 390])
  test(`on a ${width} phone the launcher never sits on the specimen, and the dock never covers focus`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width, height: 800 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    for (const id of ["button", "empty-state", "selection-bar"]) {
      await open(page, `#/c/${id}`);
      const clash = await page.evaluate(() => {
        const f = document.querySelector<HTMLElement>("[data-dock-float]");
        const s = document.querySelector<HTMLElement>(
          '[data-section="stage"] [data-specimen]',
        );
        if (!f || !s || f.getBoundingClientRect().width === 0) return false;
        const a = f.getBoundingClientRect();
        const b = s.getBoundingClientRect();
        return !(
          a.right <= b.left ||
          a.left >= b.right ||
          a.bottom <= b.top ||
          a.top >= b.bottom
        );
      });
      expect(clash, id).toBe(false);
    }
    await open(page, "#/c/button");
    const opener = page.locator("[data-dock-open]");
    await opener.scrollIntoViewIfNeeded();
    await opener.click();
    await expect(page.locator("#sc-stage-panel")).toBeVisible();
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press("Tab");
      const covered = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const panel = document.querySelector("#sc-stage-panel");
        if (panel?.contains(el)) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0) return null;
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          Math.min(innerHeight - 1, r.top + r.height / 2),
        );
        return hit && panel?.contains(hit)
          ? (el.textContent ?? el.tagName).slice(0, 40)
          : null;
      });
      expect(covered).toBeNull();
    }
    await ctx.close();
  });

test("the phone drawer opens on the current page's link", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  // A page of the last group in the index, so the drawer must scroll to it.
  await open(page, "#/c/sticky-action-bar");
  await page.getByRole("button", { name: /open the index/i }).click();
  const drawer = page.locator("[data-drawer]");
  await expect(drawer).toBeVisible();
  await page.waitForTimeout(700);
  const inView = await page.evaluate(() => {
    const d = document.querySelector<HTMLElement>("[data-drawer]")!;
    const a = d.querySelector<HTMLElement>('[aria-current="page"]');
    if (!a) return false;
    const r = a.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  });
  expect(inView).toBe(true);
  await ctx.close();
});

test("a key with a condition reads 'condition: effect'", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const id of ["amount-field", "combobox", "filter-chips"]) {
    await open(page, `#/c/${id}`);
    const glued = await page.evaluate(() =>
      [...document.querySelectorAll('[data-section="a11y"] td')]
        .map((td) => (td as HTMLElement).innerText)
        .filter((s) => /[a-zäöü]:[A-ZÄÖÜa-z]/.test(s)),
    );
    expect(glued, id).toEqual([]);
  }
});

test("strip captions sit on one line", async ({ page }) => {
  for (const width of [390, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "#/c/button");
    const tall = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          "[data-strip] .sc-mono.text-micro",
        ),
      ]
        .filter(
          (c) =>
            c.getBoundingClientRect().height >
            parseFloat(getComputedStyle(c).lineHeight) * 1.5,
        )
        .map((c) => c.innerText),
    );
    expect(tall, String(width)).toEqual([]);
  }
});

test("Motion installs its forced states on a direct load, and the time scrub moves the mover", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/f/motion");
  await page.waitForSelector("style[data-sc-forced-states]", {
    state: "attached",
    timeout: 15_000,
  });
  const range = page.locator('input[type="range"]').first();
  await range.scrollIntoViewIfNeeded();
  const mover = range.locator(
    // The track under the slider's own group (its label is aria-labelledby now).
    "xpath=parent::div/following-sibling::div[1]/span",
  );
  const at = () => mover.evaluate((el) => el.getBoundingClientRect().left);
  await range.fill("0");
  const start = await at();
  await range.fill("1");
  await expect.poll(at).not.toBe(start);
});

for (const vp of [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
])
  test(`Home stays within seven screens, its wall rows full and readable, at ${vp.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(vp);
    await open(page, "#/");
    await page.waitForSelector("[data-wall]");
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += vp.height * 0.7) {
      await scrollStep(page, y);
      await page.waitForTimeout(120);
    }
    await page.waitForFunction(
      () => !document.querySelector('[data-tile][data-loaded="0"]'),
      undefined,
      { timeout: 30_000 },
    );
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => ({
      screens: document.documentElement.scrollHeight / innerHeight,
      below: [
        ...document.querySelectorAll("[data-wall] [data-below-floor]"),
      ].map((e) => e.getAttribute("data-specimen")),
      cols: Number(
        document.querySelector<HTMLElement>("[data-wall-box]")?.dataset[
          "wallCols"
        ],
      ),
      cells: [
        ...document.querySelectorAll<HTMLElement>("[data-wall-cell]"),
      ].map((li) => ({
        span: parseInt(/span (\d+)/.exec(li.style.gridColumn)?.[1] ?? "1"),
        shape: li.dataset["wallShape"],
        id: li.querySelector("[data-specimen]")?.getAttribute("data-specimen"),
      })),
    }));
    expect(r.screens).toBeLessThanOrEqual(7);
    expect(r.below).toEqual([]);
    // Every row full, and no tile stretched across a whole row. One case is
    // excused: at two columns a wide tile takes the row, because its specimen
    // is too wide for one cell (Wall.svelte `shapeOf`). At three columns and
    // more every shaped tile is "wide", so the excuse would hide a stretched
    // tile there; it holds at two columns only.
    expect(r.cells.reduce((a, c) => a + c.span, 0) % r.cols).toBe(0);
    expect(
      r.cells
        .filter(
          (c) => c.span >= r.cols && !(r.cols === 2 && c.shape === "wide"),
        )
        .map((c) => `${c.id} (${c.shape})`),
    ).toEqual([]);
  });
