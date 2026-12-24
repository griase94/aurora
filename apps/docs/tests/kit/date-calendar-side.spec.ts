/**
 * The side of a large date's calendar (`calendarAt`). At the `end` its button
 * stands where the plain date under it has it, the mark of a check or an alert
 * between the value and the button, and no date is cut. At the `start`, the
 * default, the calendar stays in line with the sign of the amount above.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, dir: "ltr" | "rtl" = "ltr") {
  await page.goto(storyUrl("components-fields-datefield--hero-date-sides"), {
    waitUntil: "load",
  });
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  await page.locator('[data-demo="hero-date-sides"]').waitFor();
  if (dir === "rtl")
    await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await page.evaluate(() => document.fonts.ready);
}

/** Middle of the calendar's glyph, from the frame's end edge, and what stands between it and the value. */
const measure = (page: Page, side: "start" | "end", state: string) =>
  page
    .locator(`[data-side="${side}"] [data-state="${state}"]`)
    .evaluate((el) => {
      const rtl = getComputedStyle(el).direction === "rtl";
      const frame = el
        .querySelector('[data-slot="smart-shell"]')!
        .getBoundingClientRect();
      const box = (sel: string) => {
        const r = el.querySelector(sel)?.getBoundingClientRect();
        if (!r?.width) return null;
        // From the end edge of the frame, in reading direction.
        return rtl
          ? { from: r.right - frame.left, to: r.left - frame.left }
          : { from: frame.right - r.left, to: frame.right - r.right };
      };
      const input = el.querySelector<HTMLInputElement>(".smart-input")!;
      return {
        button: box("button[aria-label]"),
        glyph: box("button[aria-label] svg"),
        status: box(".smart-status"),
        input: box(".smart-input"),
        cut: input.scrollWidth - input.clientWidth,
        height: frame.height,
      };
    });
const middle = (b: { from: number; to: number }) => (b.from + b.to) / 2;

for (const width of [320, 390, 1440])
  for (const dir of ["ltr", "rtl"] as const)
    test(`at the end the calendar stands over the plain field's (${width}, ${dir})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, dir);
      const plain = await measure(page, "end", "plain");
      for (const state of ["empty", "filled", "checked", "refused"]) {
        const large = await measure(page, "end", state);
        expect(
          Math.abs(middle(large.glyph!) - middle(plain.glyph!)),
          `${state}: glyphs on one line`,
        ).toBeLessThanOrEqual(0.5);
        expect(
          large.button!.from - large.button!.to,
          state,
        ).toBeGreaterThanOrEqual(44);
        expect(large.cut, `${state}: the date is whole`).toBeLessThanOrEqual(0);
        expect(
          large.input!.to,
          `${state}: value before button`,
        ).toBeGreaterThan(large.button!.from);
      }
      for (const state of ["checked", "refused"]) {
        const { status, button, input } = await measure(page, "end", state);
        expect(status, state).not.toBeNull();
        expect(
          status!.to,
          `${state}: mark before the button`,
        ).toBeGreaterThanOrEqual(button!.from - 1);
        expect(
          input!.to - status!.from,
          `${state}: 8 px after the value`,
        ).toBeCloseTo(8, 0);
      }
    });

test("at the start it stays in line with the amount's sign, and both sides are one height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page);
  for (const state of ["empty", "filled", "refused", "readonly"]) {
    const start = await measure(page, "start", state);
    const end = await measure(page, "end", state);
    expect(end.height, state).toBeCloseTo(start.height, 1);
    if (start.glyph) expect(start.glyph.to).toBeGreaterThan(start.input!.to);
  }
});

test("a press on the large date's calendar opens it, and Tab reaches it after the date", async ({
  page,
}) => {
  await open(page);
  const field = page.locator('[data-side="end"] [data-state="filled"]');
  await field.locator(".smart-input").focus();
  await page.keyboard.press("Tab");
  const button = field.locator("button[aria-label]");
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-expanded", "true");
});
