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

test("no line is kept free under the date and the amount fields", async ({
  page,
}) => {
  await open(page, MANY, 744, 1133);
  for (const key of ["eingereicht", "betrag"]) {
    const gap = await page
      .getByTestId(`list-query-sheet-section-${key}`)
      .evaluate((section) => {
        const pair = section.querySelector('[data-slot="range-pair"]')!;
        const fields = [...pair.querySelectorAll("input")].map(
          (el) =>
            (
              el.closest('[data-slot="date-field"], .relative') ?? el
            ).getBoundingClientRect().bottom,
        );
        return section.getBoundingClientRect().bottom - Math.max(...fields);
      });
    // The section's own 16px, and what a form at this rhythm leaves.
    expect(gap, key).toBeLessThanOrEqual(26);
  }
  // A refusal opens the row it needs, inside its section.
  const section = page.getByTestId("list-query-sheet-section-eingereicht");
  const rest = (await section.boundingBox())!.height;
  const [from, to] = [
    section.locator("input").first(),
    section.locator("input").nth(1),
  ];
  await from.fill("31.10.2026");
  await from.press("Tab");
  await to.fill("01.10.2026");
  await to.press("Tab");
  const refusal = section.locator('[data-slot="field-error"]');
  await expect(refusal).toBeVisible();
  const [box, line] = [
    (await section.boundingBox())!,
    (await refusal.boundingBox())!,
  ];
  expect(box.height).toBeGreaterThan(rest);
  expect(line.y + line.height).toBeLessThan(box.y + box.height);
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
