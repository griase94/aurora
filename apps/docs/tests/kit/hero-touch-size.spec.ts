/**
 * touch-floor C (shipped): on a touch screen the hero Betrag never takes
 * a role step under 16 px (iOS Safari zooms into a focused input under 16
 * px). The measured 15 px at 360 to 412 for SHORT figures: the
 * narrow pair column's role step, not the fit. A figure that does not fit
 * still steps below 16 (down to 13 px) so every digit shows.
 *
 * Mobile Chromium (isMobile + hasTouch) so `(pointer: coarse)` matches.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({
  viewport: { width: 412, height: 900 },
  isMobile: true,
  hasTouch: true,
});

// The pair's row at the entry form of 360, 375, 390 and 412 (the form's
// gutters and the sheet's padding taken off): every half stays under 10.5rem.
for (const row of [320, 335, 350, 372]) {
  test(`a short Betrag stays 16 px in a ${row}px pair row on a touch screen`, async ({
    page,
  }) => {
    await page.goto(
      // The bare frame: the Overview story is a Stage, which renders its
      // specimen inside iframes unless the frame flag asks for it bare.
      `${storyUrl("components-fields-amountfield--overview")}&kit-bare=1`,
      {
        waitUntil: "load",
      },
    );
    await page.locator("#storybook-root").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const pair = page.locator('[data-slot="hero-pair"]').first();
    await pair.evaluate((el, w) => {
      (el as HTMLElement).style.width = `${w}px`;
      (el as HTMLElement).style.maxWidth = `${w}px`;
    }, row);
    await page.waitForTimeout(200);
    const px = await page
      .locator("#amount-stage")
      .evaluate((el) =>
        parseFloat(
          getComputedStyle(
            el.closest(".smart-shell")!.querySelector(".smart-slot")!,
          ).fontSize,
        ),
      );
    expect(px).toBeGreaterThanOrEqual(16);
  });
}

test("a paired date holds 16 px on a touch screen when a long sum fits the Betrag smaller (app#783)", async ({
  page,
}) => {
  await page.goto(
    `${storyUrl("components-fields-amountfield--overview")}&kit-bare=1`,
    { waitUntil: "load" },
  );
  await page.locator("#storybook-root").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const pair = page.locator('[data-slot="hero-pair"]').first();
  await pair.evaluate((el) => {
    (el as HTMLElement).style.width = "200px";
    (el as HTMLElement).style.maxWidth = "200px";
  });
  await page.locator("#amount-stage").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("1234567,89+7654321,01");
  await page.waitForTimeout(300);
  const sizes = () =>
    pair.evaluate((el) => {
      const px = (node: Element | null, pseudo?: string) =>
        node ? parseFloat(getComputedStyle(node, pseudo).fontSize) : NaN;
      const date = el.querySelector('[data-testid="date-field"]')!;
      const input = date.querySelector('[data-testid="date-field-input"]');
      return {
        money: px(el.querySelector(".money-field .smart-slot")),
        date: px(date.querySelector(".smart-slot") ?? input),
        placeholder: px(input, "::placeholder"),
      };
    });
  // The Betrag fits its long figure under the floor (its own touch-floor
  // rule); the date does not follow it there, so iOS never zooms into it. In a
  // half this narrow it is smaller at rest, so its year is not cut.
  expect((await sizes()).money).toBeLessThan(16);
  await pair.locator('[data-testid="date-field-input"]').click();
  const s = await sizes();
  expect(s.date).toBeGreaterThanOrEqual(16);
  expect(s.placeholder).toBeGreaterThanOrEqual(16);
});

test("a date in half of a 320 px card shows its year, and takes 16 px under a finger", async ({
  page,
}) => {
  await page.goto(
    `${storyUrl("components-fields-amountfield--overview")}&kit-bare=1`,
    { waitUntil: "load" },
  );
  await page.locator("#storybook-root").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const pair = page.locator('[data-slot="hero-pair"]').first();
  await pair.evaluate((el) => {
    const box = (el as HTMLElement).style;
    box.width = "258px";
    box.maxWidth = "258px";
    // The layout "always": the default gives a phone one column.
    (el.firstElementChild as HTMLElement).style.gridTemplateColumns =
      "repeat(2, minmax(0, 1fr))";
  });
  const date = pair.locator('[data-testid="date-field-input"]');
  await date.fill("12.10.2026");
  await date.blur();
  await page.waitForTimeout(300);
  const at = () =>
    date.evaluate((el: HTMLInputElement) => ({
      cut: el.scrollWidth - el.clientWidth,
      px: parseFloat(getComputedStyle(el).fontSize),
    }));
  const rest = await at();
  expect(rest.cut).toBeLessThanOrEqual(0);
  expect(rest.px, "the pair stands side by side").toBeLessThan(16);
  await date.focus();
  expect((await at()).px).toBeGreaterThanOrEqual(16);
});

for (const { width, half } of [
  { width: 390, half: 128 },
  { width: 1440, half: 152 },
])
  test(`the mask's large date shows whole in ${half} px at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      `${storyUrl("components-fields-datefield--playground")}&args=engine:mask;size:hero`,
      { waitUntil: "load" },
    );
    const date = page.locator(
      '[data-hero-shell] [data-testid="date-field-input"]',
    );
    await date.fill("12.10.2026");
    await date.blur();
    await page.evaluate(() => document.fonts.ready);
    const cut = await date.evaluate((el: HTMLInputElement, w) => {
      (el.closest("[data-hero-shell]") as HTMLElement).style.width = `${w}px`;
      return el.scrollWidth - el.clientWidth;
    }, half);
    expect(cut).toBeLessThanOrEqual(0);
  });
