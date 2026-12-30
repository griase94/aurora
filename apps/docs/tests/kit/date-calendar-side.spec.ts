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
    .locator(`[data-side="${side}"] .form-rows > [data-state="${state}"]`)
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
        lock: box('[data-slot="field-lock"]'),
        lead: box('[data-slot="money-sign"]'),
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

for (const dir of ["ltr", "rtl"] as const)
  test(`read-only its lock stands over the plain field's (${dir})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await open(page, dir);
    const large = await measure(page, "end", "readonly");
    const plain = await measure(page, "end", "plain-readonly");
    expect(large.lock!.to).toBeCloseTo(plain.lock!.to, 0);
    // The figure keeps its distance from the lock at either side.
    // Read from the left, the lock at the start has the whole row between them.
    for (const side of ["start", "end"] as const) {
      if (side === "start" && dir === "ltr") continue;
      const { lock, input } = await measure(page, side, "readonly");
      const gap = Math.max(input!.to - lock!.from, lock!.to - input!.from);
      expect(gap, `${side}: value and lock apart`).toBeGreaterThanOrEqual(6);
    }
  });

test("read-only the figure ends where it does beside the calendar, and off it is quiet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "ltr");
  const locked = await measure(page, "end", "readonly");
  const filled = await measure(page, "end", "filled");
  expect(
    Math.abs(locked.input!.to - filled.input!.to),
    "the figures end on one line",
  ).toBeLessThanOrEqual(1.5);
  for (const side of ["start", "end"]) {
    const ink = (state: string) =>
      page
        .locator(
          `[data-side="${side}"] .form-rows > [data-state="${state}"] .smart-input`,
        )
        .evaluate((el) => getComputedStyle(el).color);
    expect(await ink("disabled"), side).not.toBe(await ink("filled"));
  }
});

test("at the start it stays in line with the amount's sign, and both sides are one height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page);
  const sign = middle((await measure(page, "start", "amount")).lead!);
  for (const state of ["empty", "filled", "refused"]) {
    const start = await measure(page, "start", state);
    const end = await measure(page, "end", state);
    expect(end.height, state).toBeCloseTo(start.height, 1);
    expect(
      Math.abs(middle(start.glyph!) - sign),
      `${state}: under the sign`,
    ).toBeLessThanOrEqual(1);
  }
});

test("at 200 % text the marks and gaps do not grow away from the plain field's", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page);
  await page.addStyleTag({
    content: "html { font-size: 200% !important; }",
  });
  const plain = await measure(page, "end", "plain");
  const large = await measure(page, "end", "filled");
  expect(large.cut, "the date is whole").toBeLessThanOrEqual(0);
  // The zone narrows with the room, as in half a column: 6 px at the most.
  expect(
    Math.abs(middle(large.glyph!) - middle(plain.glyph!)),
  ).toBeLessThanOrEqual(6);
  const locks = [
    await measure(page, "end", "readonly"),
    await measure(page, "end", "plain-readonly"),
  ].map((m) => m.lock!.to);
  expect(Math.abs(locks[0]! - locks[1]!)).toBeLessThanOrEqual(1);
});

// Half a phone column, as in a pair that never stacks.
for (const width of [140, 124])
  test(`at the end a whole date fits a field of ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await open(page);
    await page
      .locator('[data-side="end"]')
      .evaluate((el, w) => ((el as HTMLElement).style.width = `${w}px`), width);
    await expect
      .poll(async () => (await measure(page, "end", "filled")).cut)
      .toBeLessThanOrEqual(0);
  });

test("the calendar opens from the side its button stands at", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await open(page);
  for (const side of ["start", "end"] as const) {
    const field = page.locator(`[data-side="${side}"] [data-state="filled"]`);
    await field.locator("button[aria-label]").click();
    const calendar = page.locator('[data-slot="popover-content"]');
    await expect(calendar).toBeVisible();
    const frame = (await field
      .locator('[data-slot="smart-shell"]')
      .boundingBox())!;
    const box = (await calendar.boundingBox())!;
    const off =
      side === "start"
        ? box.x - frame.x
        : box.x + box.width - (frame.x + frame.width);
    expect(Math.abs(off), side).toBeLessThanOrEqual(2);
    await page.keyboard.press("Escape");
    await expect(calendar).toBeHidden();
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
