/**
 * FilterSheet by the window's width: a bottom sheet under 40rem (640px at the
 * default text size), a centred dialog from there, one element at both, so a
 * tablet turned while it is open loses nothing. Measured, because the unit
 * tests have no layout.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const FAMILY = "components-data-display-list-query-filtersheet";
const MANY = `${FAMILY}--in-the-page`;
const FEW = `${FAMILY}--few-facets`;
const SCOPED = `${FAMILY}--in-a-scope`;
const DOCKED = `${FAMILY}--docked`;
const OWN = `${FAMILY}--own-size`;

const trigger = (page: Page) => page.getByTestId("filter-sheet-demo-open");
const sheet = (page: Page) => page.getByTestId("list-query-sheet");
const apply = (page: Page) => page.getByTestId("list-query-sheet-apply");
const foot = (page: Page) => page.locator('[data-slot="sheet-foot"]');
const paper = (page: Page) =>
  page.getByTestId("list-query-sheet-section-belegFehlt");

async function open(
  page: Page,
  id: string,
  width: number,
  height = 900,
  rtl = false,
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height });
  await page.goto(storyUrl(id), { waitUntil: "load" });
  if (rtl) await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await trigger(page).click();
  await expect(sheet(page)).toBeVisible();
  await expect(apply(page)).toHaveText(/\d/);
  // The facet bodies load on first use.
  await expect(
    paper(page).locator('input, button, [role="switch"]').first(),
  ).toBeAttached();
}

const box = (page: Page) =>
  sheet(page).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      right: window.innerWidth - r.right,
      top: r.top,
      bottom: window.innerHeight - r.bottom,
      width: r.width,
    };
  });

const focusInside = (page: Page) =>
  sheet(page).evaluate((el) => el.contains(document.activeElement));

for (const width of [390, 639])
  test(`a bottom sheet at ${width}: the window's width, the act fills the foot`, async ({
    page,
  }) => {
    await open(page, MANY, width);
    await expect(sheet(page)).toHaveAttribute("data-presentation", "docked");
    await expect.poll(async () => (await box(page)).bottom).toBe(0);
    const b = await box(page);
    expect([b.left, b.right]).toEqual([0, 0]);
    const act = (await apply(page).boundingBox())!;
    expect(act.x + act.width).toBeCloseTo(width - 20, 0);
    expect(act.width).toBeGreaterThan(width / 2);
    await expect(page.locator('[data-slot="dialog-grabber"]')).toBeVisible();
  });

for (const width of [640, 744, 1440])
  test(`a centred dialog at ${width}: 30rem wide, the act as wide as its words`, async ({
    page,
  }) => {
    await open(page, MANY, width);
    await expect(sheet(page)).toHaveAttribute("data-presentation", "centered");
    const b = await box(page);
    expect(b.width).toBe(480);
    expect(Math.abs(b.left - b.right)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.top - b.bottom)).toBeLessThanOrEqual(1);
    expect(b.top).toBeGreaterThanOrEqual(32);
    await expect(page.locator('[data-slot="dialog-grabber"]')).toHaveCount(0);
    const act = (await apply(page).boundingBox())!;
    expect(act.width).toBeLessThan(240);
    // On the sections' edges: the act ends there, the reset's word starts there.
    expect(b.left + b.width - (act.x + act.width)).toBe(24);
    const reset = (await page
      .getByTestId("list-query-sheet-reset")
      .boundingBox())!;
    expect(reset.x - b.left).toBe(12);
  });

test("the centred act keeps its width and place while the count changes", async ({
  page,
}) => {
  await open(page, FEW, 744);
  const before = (await apply(page).boundingBox())!;
  const words = await apply(page).textContent();
  await paper(page)
    .getByRole("switch")
    .or(paper(page).getByRole("checkbox"))
    .first()
    .click();
  const widths = new Set<number>();
  await expect
    .poll(async () => {
      widths.add((await apply(page).boundingBox())!.width);
      const now = await apply(page).textContent();
      return now !== words && /\d/.test(now ?? "");
    })
    .toBe(true);
  widths.add((await apply(page).boundingBox())!.width);
  expect([...widths]).toEqual([before.width]);
});

for (const width of [390, 744]) {
  test(`Back closes it at ${width}, Escape goes back over the entry once, focus returns`, async ({
    page,
  }) => {
    await open(page, MANY, width);
    const url = page.url();
    expect(await focusInside(page)).toBe(true);
    await page.goBack();
    await expect(sheet(page)).toHaveCount(0);
    expect(page.url()).toBe(url);
    await expect(trigger(page)).toBeFocused();

    await trigger(page).click();
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
    expect(page.url()).toBe(url);
    await expect(trigger(page)).toBeFocused();
    expect(
      await page.evaluate(() => JSON.stringify(history.state ?? {})),
    ).not.toContain("filterSheetDemo");
  });

  test(`the batch applies on the act only, at ${width}`, async ({ page }) => {
    await open(page, MANY, width);
    const total = page.getByTestId("filter-sheet-demo-total");
    const all = await total.textContent();
    await paper(page)
      .getByRole("switch")
      .or(paper(page).getByRole("checkbox"))
      .first()
      .click();
    await expect(total).toHaveText(all!);
    await apply(page).click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(total).not.toHaveText(all!);
  });
}

test("a tablet turned while it is open keeps the draft, the drilled facet, the text and the focus", async ({
  page,
}) => {
  await open(page, MANY, 600, 1000);
  await paper(page)
    .getByRole("switch")
    .or(paper(page).getByRole("checkbox"))
    .first()
    .click();
  const words = await apply(page).textContent();
  await page.locator('[data-drill="mitglied"]').click();
  const search = sheet(page).getByRole("combobox");
  await search.fill("mu");

  for (const [width, height, presentation] of [
    [1000, 600, "centered"],
    [600, 1000, "docked"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(sheet(page)).toHaveAttribute(
      "data-presentation",
      presentation,
    );
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("mu");
    await expect(apply(page)).toHaveText(words!);
    await expect(foot(page)).toBeInViewport({ ratio: 1 });
  }
  await page.getByTestId("list-query-sheet-back").click();
  await expect(page.locator('[data-drill="mitglied"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger(page)).toBeFocused();
});

test("many facets scroll inside at 744 x 500, the foot in sight, its line only while they run on", async ({
  page,
}) => {
  await open(page, MANY, 744, 500);
  await expect(foot(page)).toBeInViewport({ ratio: 1 });
  const line = () =>
    foot(page).evaluate((el) => getComputedStyle(el).borderTopColor);
  await expect.poll(line).not.toBe("rgba(0, 0, 0, 0)");
  const scroller = foot(page).locator("xpath=preceding-sibling::div[1]");
  const room = await scroller.evaluate(
    (el) => el.scrollHeight - el.clientHeight,
  );
  expect(room).toBeGreaterThan(100);
  await scroller.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect.poll(line).toBe("rgba(0, 0, 0, 0)");
  // The last section ends on the foot's edge, which cuts a fraction of a pixel.
  await expect(paper(page)).toBeInViewport({ ratio: 0.99 });
  await expect(foot(page)).toBeInViewport({ ratio: 1 });
});

test("no line is kept free under the amount fields", async ({ page }) => {
  await open(page, MANY, 744, 1133);
  const gap = await page
    .getByTestId("list-query-sheet-section-betrag")
    .evaluate((section) => {
      const fields = [
        ...section.querySelectorAll('[data-slot="range-pair"] input'),
      ].map((el) => el.getBoundingClientRect().bottom);
      return section.getBoundingClientRect().bottom - Math.max(...fields);
    });
  // The section's own 16px, and what a field at this rhythm leaves.
  expect(gap).toBeLessThanOrEqual(20);
});

/** iOS Safari's keyboard: the visual viewport shrinks, the window does not. */
async function openWithKeyboard(page: Page, width: number, height: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width, height });
  await page.goto(storyUrl(MANY), { waitUntil: "load" });
  await page.evaluate(() => {
    let keyboard = 0;
    const fake = Object.assign(new EventTarget(), {
      offsetTop: 0,
      offsetLeft: 0,
      pageTop: 0,
      pageLeft: 0,
      scale: 1,
    });
    Object.defineProperties(fake, {
      height: { get: () => window.innerHeight - keyboard },
      width: { get: () => window.innerWidth },
    });
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: fake,
    });
    Object.assign(window, {
      showKeyboard(px: number) {
        keyboard = px;
        fake.dispatchEvent(new Event("resize"));
      },
    });
  });
  await trigger(page).click();
  await expect(apply(page)).toHaveText(/\d/);
  const keyboard = (px: number) =>
    page.evaluate(
      (n) =>
        (
          window as unknown as { showKeyboard: (px: number) => void }
        ).showKeyboard(n),
      px,
    );
  return keyboard;
}

for (const [width, height] of [
  [390, 844],
  [744, 1133],
] as const)
  test(`with the keyboard open the foot of a drilled facet lies over no row, at ${width}`, async ({
    page,
  }) => {
    const keyboard = await openWithKeyboard(page, width, height);
    await page.locator('[data-drill="mitglied"]').click();
    await sheet(page).getByRole("combobox").fill("a");
    await keyboard(420);
    await expect(sheet(page)).toHaveAttribute("data-keyboard", "");
    const m = await foot(page).evaluate((el) => {
      const scroller = el.previousElementSibling!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const act = el.querySelectorAll("button")[1]!.getBoundingClientRect();
      return {
        overlap: scroller.bottom - r.top,
        room: scroller.height,
        act: window.visualViewport!.height - act.bottom,
      };
    });
    expect(m.overlap).toBeLessThanOrEqual(0.5);
    expect(m.room).toBeGreaterThan(100);
    expect(m.act).toBeGreaterThan(0);
  });

test("in a scope lower than the window the header and the act stay inside it", async ({
  page,
}) => {
  await open(page, SCOPED, 1000, 900);
  await expect(sheet(page)).toHaveAttribute("data-presentation", "centered");
  const m = await sheet(page).evaluate((el) => {
    const scope = el.closest("[data-overlay-scope]")!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { top: r.top - scope.top, bottom: scope.bottom - r.bottom };
  });
  expect(m.top).toBeGreaterThanOrEqual(31);
  expect(m.bottom).toBeGreaterThanOrEqual(31);
});

for (const [width, presentation] of [
  [390, "docked"],
  [744, "centered"],
] as const)
  test(`a caller's max-h-96 max-w-96 is the size, ${presentation}`, async ({
    page,
  }) => {
    await open(page, OWN, width);
    await expect(sheet(page)).toHaveAttribute(
      "data-presentation",
      presentation,
    );
    const b = (await sheet(page).boundingBox())!;
    expect([b.width, b.height]).toEqual([384, 384]);
    await expect(foot(page)).toBeInViewport({ ratio: 1 });
  });

for (const [width, height, size] of [
  // Docked: 85% of the window. Centred: all but 4rem.
  [390, 700, [390, 595]],
  [744, 700, [480, 636]],
  // Under 30rem of height: all but 1rem, all but 2rem.
  [390, 440, [390, 424]],
  [744, 440, [480, 408]],
] as const)
  test(`many facets take ${size.join(" x ")} of a ${width} x ${height} window`, async ({
    page,
  }) => {
    await open(page, MANY, width, height);
    const b = (await sheet(page).boundingBox())!;
    expect([b.width, b.height]).toEqual([...size]);
  });

test("docked in a scope lower than the window it leaves 1rem of the scope, the title and the X in reach", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto(storyUrl(SCOPED), { waitUntil: "load" });
  await page.locator("[data-overlay-scope]").evaluate((el: HTMLElement) => {
    el.style.width = "400px";
    el.style.height = "400px";
  });
  await trigger(page).click();
  await expect(sheet(page)).toHaveAttribute("data-presentation", "docked");
  await expect(sheet(page)).toHaveAttribute("data-short", "");
  await expect(apply(page)).toHaveText(/\d/);
  const top = () =>
    sheet(page).evaluate(
      (el) =>
        el.getBoundingClientRect().top -
        el.closest("[data-overlay-scope]")!.getBoundingClientRect().top,
    );
  await expect.poll(top).toBe(16);
  await page.locator("[data-overlay-close]").click();
  await expect(sheet(page)).toHaveCount(0);
});

test("a centred dialog around it does not change the docked sheet's parts", async ({
  page,
}) => {
  await open(page, DOCKED, 744);
  const before = (await apply(page).boundingBox())!.width;
  await page.evaluate(() => (document.body.dataset.presentation = "centered"));
  expect((await apply(page).boundingBox())!.width).toBe(before);
});

test("a press on the act counts although the field it leaves opens an error row", async ({
  page,
}) => {
  await open(page, FEW, 744);
  const section = page.getByTestId("list-query-sheet-section-betrag");
  await section.locator("input").first().fill("50");
  await section.locator("input").first().press("Tab");
  await section.locator("input").nth(1).fill("20");
  // Near the act's lower edge: the first place to leave the finger.
  const act = (await apply(page).boundingBox())!;
  await page.mouse.move(act.x + act.width / 2, act.y + 4);
  await page.mouse.down();
  await expect(section.locator('[data-slot="field-error"]')).toHaveCount(1);
  await page.waitForTimeout(150);
  expect((await apply(page).boundingBox())!.y).toBe(act.y);
  await page.mouse.up();
  await expect(sheet(page)).toHaveCount(0);
});

test("a height held for a press goes again: the error row shows whole", async ({
  page,
}) => {
  await open(page, FEW, 744);
  const section = page.getByTestId("list-query-sheet-section-betrag");
  await section.locator("input").first().fill("50");
  await section.locator("input").first().press("Tab");
  await section.locator("input").nth(1).fill("20");
  const rest = (await sheet(page).boundingBox())!.height;
  const f = (await foot(page).boundingBox())!;
  // Beside the buttons: the press takes the focus and does nothing else.
  await page.mouse.click(f.x + f.width / 2 - 20, f.y + 30);
  await expect(section.locator('[data-slot="field-error"]')).toBeVisible();
  await expect
    .poll(async () => (await sheet(page).boundingBox())!.height)
    .toBeGreaterThan(rest + 10);
});

test("portalled to a selector it closes with its exit, not cut off", async ({
  page,
}) => {
  await page.setViewportSize({ width: 744, height: 900 });
  await page.goto(storyUrl(FEW), { waitUntil: "load" });
  await trigger(page).click();
  await expect(apply(page)).toHaveText(/\d/);
  await expect(
    page.locator("#few-facets-host").locator(sheet(page)),
  ).toHaveCount(1);
  await page.waitForTimeout(700);
  const exit = await sheet(page).evaluate(async (el) => {
    const from = performance.now();
    el.querySelector<HTMLElement>("[data-overlay-close]")!.click();
    let closing = 0;
    while (el.isConnected && performance.now() - from < 3000) {
      if (el.getAttribute("data-state") === "closed" && !closing)
        closing = performance.now();
      await new Promise((r) => requestAnimationFrame(r));
    }
    return { closing: closing > 0, ms: performance.now() - closing };
  });
  expect(exit.closing).toBe(true);
  expect(exit.ms).toBeGreaterThan(60);
  await expect(sheet(page)).toHaveCount(0);
});

test("a pull on the grabber closes the bottom sheet, a short one settles back", async ({
  page,
}) => {
  await open(page, MANY, 390, 844);
  const pull = async (px: number, steps: number, pause: number) => {
    const g = (await page
      .locator('[data-slot="dialog-grabber"]')
      .boundingBox())!;
    const [x, y] = [g.x + g.width / 2, g.y + g.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x, y + (px * i) / steps);
      await page.waitForTimeout(pause);
    }
    await page.mouse.up();
  };
  const rest = (await sheet(page).boundingBox())!.y;
  await pull(40, 8, 50);
  await expect
    .poll(async () => Math.abs((await sheet(page).boundingBox())!.y - rest))
    .toBeLessThanOrEqual(1);
  await pull(160, 12, 16);
  await expect(sheet(page)).toHaveCount(0);
  await expect(trigger(page)).toBeFocused();
});

test('presentation="docked" keeps the bottom sheet at 744: 40rem wide, the act fills the foot', async ({
  page,
}) => {
  await open(page, DOCKED, 744);
  await expect(sheet(page)).toHaveAttribute("data-presentation", "docked");
  await expect.poll(async () => (await box(page)).bottom).toBe(0);
  const b = await box(page);
  expect([b.width, b.left, b.right]).toEqual([640, 52, 52]);
  expect((await apply(page).boundingBox())!.width).toBeGreaterThan(500);
});

test("right to left: the close button and the act change sides", async ({
  page,
}) => {
  await open(page, MANY, 744, 900, true);
  const b = (await sheet(page).boundingBox())!;
  const act = (await apply(page).boundingBox())!;
  const x = (await page.locator("[data-overlay-close]").boundingBox())!;
  const reset = (await page
    .getByTestId("list-query-sheet-reset")
    .boundingBox())!;
  const middle = b.x + b.width / 2;
  expect(act.x - b.x).toBe(24);
  expect(x.x + x.width).toBeLessThan(middle);
  expect(reset.x).toBeGreaterThan(middle);
  const row = page.locator("[data-drill]").first();
  const chevron = (await row.locator("svg").boundingBox())!;
  expect(chevron.x).toBeLessThan(middle);
});

test.describe("under a finger", () => {
  test.use({ hasTouch: true, isMobile: true });

  for (const width of [390, 744])
    test(`every control of the frame is 44px at ${width}`, async ({ page }) => {
      await open(page, MANY, width, 1100);
      for (const control of [
        apply(page),
        page.getByTestId("list-query-sheet-reset"),
        page.locator("[data-drill]").first(),
      ])
        expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(
          44,
        );
      // The X draws 32px and takes a press 22px from its middle.
      const hit = await page.locator("[data-overlay-close]").evaluate((el) => {
        const r = el.getBoundingClientRect();
        const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
        return [
          [x, y - 21],
          [x, y + 21],
          [x - 21, y],
        ].every(([px, py]) => el.contains(document.elementFromPoint(px!, py!)));
      });
      expect(hit).toBe(true);
    });
});
