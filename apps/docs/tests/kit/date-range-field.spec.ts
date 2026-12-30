/**
 * DateRangeField where only a layout can prove it: the two frames stay level
 * whatever a label or a sentence does, a whole day fits in half of a 320 px
 * phone's column, and the band of a period has no gap between its days. The
 * rules without a layout are unit tests beside the component.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const PAGE = "components-fields-daterangefield";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(`${PAGE}--${story}`), { waitUntil: "load" });
  await page
    .locator('[data-slot="date-range-field"], [data-testid="date-calendar"]')
    .first()
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
}

const box = async (l: Locator) => (await l.boundingBox())!;

/** Top and bottom of the two frames of one pair. */
async function frames(pair: Locator) {
  const shells = pair.locator('[data-slot="smart-shell"]');
  const [a, b] = [await box(shells.nth(0)), await box(shells.nth(1))];
  return { a, b };
}
async function expectLevel(pair: Locator) {
  const { a, b } = await frames(pair);
  expect(b.x).toBeGreaterThan(a.x + a.width);
  expect(Math.abs(a.y - b.y)).toBeLessThan(0.6);
  expect(Math.abs(a.y + a.height - (b.y + b.height))).toBeLessThan(0.6);
  expect(Math.abs(a.width - b.width)).toBeLessThan(0.6);
}

/** Texts (a value, or the format of an empty field) wider than their input. */
const cut = (root: Locator) =>
  root.locator('[data-slot="smart-input"]').evaluateAll((inputs) =>
    (inputs as HTMLInputElement[]).flatMap((input) => {
      const style = getComputedStyle(
        input,
        input.value ? undefined : "::placeholder",
      );
      const copy = document.createElement("span");
      copy.textContent = input.value || input.placeholder;
      copy.style.cssText = "position: absolute; white-space: pre;";
      // The shorthand reads as "" beside tabular figures, so each part by name.
      copy.style.fontFamily = style.fontFamily;
      copy.style.fontSize = style.fontSize;
      copy.style.fontWeight = style.fontWeight;
      copy.style.fontVariantNumeric = style.fontVariantNumeric;
      copy.style.fontFeatureSettings = style.fontFeatureSettings;
      copy.style.letterSpacing = style.letterSpacing;
      document.body.append(copy);
      const text = copy.getBoundingClientRect().width;
      copy.remove();
      const own = getComputedStyle(input);
      const room =
        input.getBoundingClientRect().width -
        parseFloat(own.paddingLeft) -
        parseFloat(own.paddingRight);
      return text > room + 0.5
        ? [`${copy.textContent}: ${text.toFixed(1)} px in ${room.toFixed(1)}`]
        : [];
    }),
  );

for (const pointer of ["mouse", "finger"] as const) {
  test.describe(`DateRangeField under a ${pointer}`, () => {
    test.use(
      pointer === "finger"
        ? {
            viewport: { width: 390, height: 900 },
            hasTouch: true,
            isMobile: true,
          }
        : { viewport: { width: 1440, height: 900 } },
    );

    test("a phone's column shows both days whole, side by side", async ({
      page,
    }) => {
      await open(page, "all-variants");
      const phone = page.locator('[data-width="a phone\'s column"]');
      await expectLevel(phone);
      expect(await cut(phone)).toEqual([]);
    });

    test("read-only both days show whole beside their locks", async ({
      page,
    }) => {
      await open(page, "states");
      const pairs = page.locator(
        '[data-slot="date-range-field"][data-readonly]',
      );
      await expect(pairs.first()).toBeVisible();
      expect(await cut(pairs)).toEqual([]);
    });

    test("an empty field, an open end and a problem cut nothing", async ({
      page,
    }) => {
      await open(page, "more-states");
      expect(await cut(page.locator("body"))).toEqual([]);
    });

    test("the frames stay level beside a sentence and under a long label", async ({
      page,
    }) => {
      await open(page, "more-states");
      const order = page.locator('[data-case="order"]');
      await expect(
        order.locator(".smart-line-text", { hasText: "before the start" }),
      ).toBeVisible();
      await expectLevel(order);
      const long = page.locator('[data-case="long-labels"]');
      const labels = long.locator("label");
      expect((await box(labels.nth(0))).height).toBeGreaterThan(
        (await box(labels.nth(1))).height * 1.5,
      );
      await expectLevel(long);
    });

    test("a sentence never touches the ready periods under it", async ({
      page,
    }) => {
      await open(page, "more-states");
      const pair = page.locator('[data-case="presets"]');
      const sentence = await box(
        pair.locator(".smart-line-text", { hasText: "before the start" }),
      );
      const cap = await box(
        pair
          .locator('[data-slot="date-range-field-presets"] button > span')
          .first(),
      );
      expect(cap.y - (sentence.y + sentence.height)).toBeGreaterThanOrEqual(3);
    });
  });
}

test("a narrow column puts one field under the other", async ({ page }) => {
  await open(page, "all-variants");
  const { a, b } = await frames(page.locator('[data-width="two rows"]'));
  expect(b.x).toBeCloseTo(a.x, 0);
  expect(b.y).toBeGreaterThan(a.y + a.height);
});

test("a pair with a width is capped and keeps two whole days", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "all-variants");
  const capped = page.locator("[data-width='width=\"md\"']");
  const { a, b } = await frames(capped);
  expect(b.x + b.width - a.x).toBeCloseTo(320, 0);
  expect(await cut(capped)).toEqual([]);
});

for (const [story, dir] of [
  ["calendar", "ltr"],
  ["rtl", "rtl"],
] as const)
  test(`the band runs from day to day without a gap (${dir})`, async ({
    page,
  }) => {
    await open(page, story);
    // 7 to 20 October 2026: Wednesday to Tuesday. A week's days share a row.
    const bands = await page
      .locator('[data-testid="date-calendar"]')
      .first()
      .evaluate((calendar) =>
        [8, 9, 10, 13, 14, 15, 16, 17].map((d) => {
          const iso = `2026-10-${String(d).padStart(2, "0")}`;
          const cell = calendar
            .querySelector(`[data-testid="date-calendar-day-${iso}"]`)!
            .closest("td")!;
          const at = cell.getBoundingClientRect();
          const band = getComputedStyle(cell, "::before");
          return {
            left: at.left + parseFloat(band.left),
            right: at.right - parseFloat(band.right),
            filled: band.backgroundColor !== "rgba(0, 0, 0, 0)",
          };
        }),
      );
    expect(bands.every((b) => b.filled)).toBe(true);
    const step = dir === "ltr" ? 1 : -1;
    for (const [i, j] of [
      [0, 1],
      [1, 2],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
    ] as const) {
      const [first, second] = step === 1 ? [i, j] : [j, i];
      expect(Math.abs(bands[first]!.right - bands[second]!.left)).toBeLessThan(
        0.6,
      );
    }
  });

test("forced colours keep the period readable", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "calendar");
  const cell = page
    .locator('[data-testid="date-calendar"]')
    .first()
    .locator('td:has([data-testid="date-calendar-day-2026-10-09"])');
  const look = await cell.evaluate((td) => {
    const band = getComputedStyle(td, "::before");
    const day = getComputedStyle(td.querySelector("[data-testid]")!);
    return {
      line: band.borderTopWidth,
      apart: band.borderTopColor !== band.backgroundColor,
      day: day.backgroundColor,
    };
  });
  expect(look).toEqual({ line: "2px", apart: true, day: "rgba(0, 0, 0, 0)" });
});

for (const forced of [false, true])
  test(`both ends keep their fill under the mouse${forced ? " in High Contrast" : ""}`, async ({
    page,
  }) => {
    if (forced) await page.emulateMedia({ forcedColors: "active" });
    await open(page, "calendar");
    // Colours change in a transition; this reads where it ends.
    await page.addStyleTag({ content: "* { transition: none !important; }" });
    const calendar = page.locator('[data-testid="date-calendar"]').first();
    const day = (iso: string) =>
      calendar.locator(`[data-testid="date-calendar-day-${iso}"]`);
    const look = (iso: string) =>
      day(iso).evaluate((el) => {
        const { backgroundColor, color } = getComputedStyle(el);
        return { backgroundColor, color };
      });
    for (const end of ["2026-10-07", "2026-10-20"]) {
      const rest = await look(end);
      await day(end).hover();
      expect(await look(end), end).toEqual(rest);
    }
  });
