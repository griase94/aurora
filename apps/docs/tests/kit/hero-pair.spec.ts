/**
 * date-pair B + pair-phone B (the shipped looks): the Betrag and its date share ONE figure size, and the pair
 * never sits side by side where the date cannot show whole.
 *
 * - Below md the pair is one column; from md it pairs only in a row of 28rem
 *   or more, so a 242px row (the second panel at 1440) stacks too.
 * - A stacked half is the full width of the row.
 * - The date's figure takes the Betrag's size, including the Betrag's fit of
 *   a long amount; it never steps down on its own.
 * - No date clips its box.
 *
 * Measured on the built AmountField Overview (a real HeroPair with
 * AmountField and DateField size="hero").
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  // The bare frame: the Overview Stage renders its specimen in iframes otherwise.
  await page.goto(
    `${storyUrl("components-fields-amountfield--overview")}&kit-bare=1`,
    {
      waitUntil: "load",
    },
  );
  await page.locator("#storybook-root").waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Columns, half widths, both figure sizes and the date's overflow. */
async function measure(page: Page) {
  await page.waitForTimeout(300);
  return page
    .locator('[data-slot="hero-pair"]')
    .first()
    .evaluate((pair) => {
      const grid = pair.firstElementChild as HTMLElement;
      const money = pair.querySelector<HTMLElement>(
        ".money-field .smart-slot",
      )!;
      const moneyShell = pair.querySelector<HTMLElement>(
        ".money-field .smart-shell",
      )!;
      const date = pair.querySelector<HTMLElement>(
        '[data-testid="date-field"]',
      )!;
      const dateShell =
        date.querySelector<HTMLElement>(".smart-shell, [data-hero-shell]") ??
        date;
      const dateFigure = date.querySelector<HTMLElement>(".smart-slot")!;
      const overlay = date.querySelector<HTMLElement>(".smart-overlay");
      const input = date.querySelector<HTMLInputElement>(
        '[data-testid="date-field-input"]',
      )!;
      return {
        row: pair.getBoundingClientRect().width,
        columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
        moneyWidth: moneyShell.getBoundingClientRect().width,
        dateWidth: dateShell.getBoundingClientRect().width,
        money: parseFloat(getComputedStyle(money).fontSize),
        date: parseFloat(getComputedStyle(dateFigure).fontSize),
        clip: Math.max(
          overlay ? overlay.scrollWidth - overlay.clientWidth : 0,
          input.scrollWidth - input.clientWidth,
        ),
      };
    });
}

async function setRow(page: Page, px: number) {
  await page
    .locator('[data-slot="hero-pair"]')
    .first()
    .evaluate((el, w) => {
      (el as HTMLElement).style.width = `${w}px`;
      (el as HTMLElement).style.maxWidth = `${w}px`;
    }, px);
}

for (const width of [320, 360, 390, 768, 1440]) {
  test(`at ${width} the pair holds a whole date and one figure size`, async ({
    page,
  }) => {
    await open(page, width);
    const m = await measure(page);
    if (width < 768) expect(m.columns, "one column below md").toBe(1);
    expect(m.date).toBe(m.money);
    expect(m.clip).toBeLessThanOrEqual(1);
    if (m.columns === 1) {
      expect(Math.abs(m.moneyWidth - m.row)).toBeLessThanOrEqual(1);
      expect(Math.abs(m.dateWidth - m.row)).toBeLessThanOrEqual(1);
    }
  });
}

test("a 242px row at 1440 stacks, both halves full width, one figure size", async ({
  page,
}) => {
  await open(page, 1440);
  await setRow(page, 242);
  const m = await measure(page);
  expect(m.columns).toBe(1);
  expect(Math.abs(m.moneyWidth - 242)).toBeLessThanOrEqual(1);
  expect(Math.abs(m.dateWidth - 242)).toBeLessThanOrEqual(1);
  expect(m.date).toBe(m.money);
  expect(m.clip).toBeLessThanOrEqual(1);
});

test("from md a 28rem row pairs and a narrower one stacks", async ({
  page,
}) => {
  await open(page, 1440);
  await setRow(page, 448);
  expect((await measure(page)).columns).toBe(2);
  await setRow(page, 440);
  expect((await measure(page)).columns).toBe(1);
});

test("in a form a stacked pair keeps the form's gap", async ({ page }) => {
  await open(page, 390);
  const gap = (rhythm: string | null) =>
    page
      .locator('[data-slot="hero-pair"]')
      .first()
      .evaluate((pair, name) => {
        const form = pair.parentElement!;
        form.classList.toggle("form-rows", name !== null);
        if (name) form.setAttribute("data-aurora-form-rhythm", name);
        const px = getComputedStyle(pair.firstElementChild!).rowGap;
        form.removeAttribute("data-aurora-form-rhythm");
        return px;
      }, rhythm);
  expect(await gap(null)).toBe("12px");
  expect(await gap("tight")).toBe("16px");
  expect(await gap("regular")).toBe("16px");
  expect(await gap("dense")).toBe("12px");
});

test("the date follows the Betrag when a long sum makes the Betrag step down", async ({
  page,
}) => {
  await open(page, 1440);
  await setRow(page, 460);
  const before = await measure(page);
  expect(before.columns).toBe(2);
  await page.locator("#amount-stage").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("1234567,89+7654321,01");
  const after = await measure(page);
  expect(after.money).toBeLessThan(before.money);
  expect(after.date).toBe(after.money);
});

/** The computed placeholder size of a field's text input. */
async function placeholderPx(page: Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((el) =>
      parseFloat(getComputedStyle(el, "::placeholder").fontSize),
    );
}

test("an empty half shows its placeholder at the pair's one size (app#783)", async ({
  page,
}) => {
  await open(page, 1440);
  // 460px: two halves of about 224px, where each placeholder's own clamp
  // (8cqi, floor 15px) gave 17.6px beside the Betrag's 18px figure.
  await setRow(page, 460);
  const pair = '[data-slot="hero-pair"]';
  const dateInput = `${pair} [data-testid="date-field-input"]`;
  await page.locator(dateInput).first().fill("");
  await page.locator("#amount-stage").click();
  const m = await measure(page);
  expect(m.columns).toBe(2);
  expect(await placeholderPx(page, dateInput)).toBe(m.money);
  await page.locator("#amount-stage").fill("");
  await page.locator(dateInput).first().click();
  const figure = (await measure(page)).money;
  expect(await placeholderPx(page, `${pair} .money-field input`)).toBe(figure);
  expect(await placeholderPx(page, dateInput)).toBe(figure);
});

/** The centres of the Betrag's sign and the date's calendar glyph, each from its own shell's leading edge. */
async function leadingMarks(page: Page) {
  return page
    .locator('[data-slot="hero-pair"]')
    .first()
    .evaluate((pair) => {
      const centre = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2;
      };
      const moneyShell = pair.querySelector(".money-field .smart-shell")!;
      const sign = moneyShell.querySelector('[data-slot="money-sign"]')!;
      const date = pair.querySelector('[data-testid="date-field"]')!;
      const dateShell = date.querySelector(".smart-shell, [data-hero-shell]")!;
      const glyph = dateShell.querySelector("svg.lucide-calendar")!;
      return {
        sign: centre(sign) - moneyShell.getBoundingClientRect().left,
        glyph: centre(glyph) - dateShell.getBoundingClientRect().left,
      };
    });
}

for (const width of [390, 1440]) {
  test(`at ${width} the calendar glyph stands in the Betrag sign's column (app#771)`, async ({
    page,
  }) => {
    await open(page, width);
    // Stacked, the two leading marks sit on one vertical line.
    if (width >= 768) await setRow(page, 360);
    expect((await measure(page)).columns).toBe(1);
    const m = await leadingMarks(page);
    expect(Math.abs(m.glyph - m.sign), JSON.stringify(m)).toBeLessThanOrEqual(
      0.5,
    );
  });
}

for (const width of [390, 1440]) {
  test(`at ${width} a refused or valid date never clips its figure in a 140 to 220 px row (app#772)`, async ({
    page,
  }) => {
    await open(page, width);
    const input = page
      .locator('[data-slot="hero-pair"] [data-testid="date-field-input"]')
      .first();
    for (const text of ["30.11.2026", "31.02.2026"]) {
      // Ascending on purpose: from 140 to 150 the date takes the Betrag's new
      // size a frame after the resize, and the badge rule has to see it.
      for (const row of [140, 150, 160, 170, 180, 190, 200, 210, 220]) {
        await setRow(page, row);
        await input.click();
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.type(text);
        await page.keyboard.press("Tab");
        const m = await measure(page);
        expect(m.clip, `${text} in a ${row}px row`).toBeLessThanOrEqual(1);
      }
    }
  });
}

test("the calendar hangs under the date's frame and stays in the row", async ({
  page,
}) => {
  const button = page
    .locator('[data-slot="hero-pair"] [aria-haspopup="dialog"]')
    .first();
  const calendar = page.getByTestId("date-field-popover");
  /** The open calendar against the date's frame and the pair, once it has stopped moving. */
  const place = async () => {
    await calendar.getByTestId("date-calendar").waitFor();
    await calendar.evaluate((el) =>
      Promise.all(el.getAnimations().map((a) => a.finished)),
    );
    const box = (await calendar.boundingBox())!;
    const pair = page.locator('[data-slot="hero-pair"]').first();
    const date = (await pair
      .locator(".smart-shell, [data-hero-shell]")
      .last()
      .boundingBox())!;
    const row = (await pair.boundingBox())!;
    return {
      below: box.y - (date.y + date.height),
      pastStart: row.x - box.x,
      pastEnd: box.x + box.width - (row.x + row.width),
      fromStart: box.x - date.x,
    };
  };

  // Beside the amount the date is narrower than the calendar: from its start
  // edge the calendar would run past the row, so it shares the end edge.
  await open(page, 1440);
  await button.click();
  const beside = await place();
  expect(beside.below).toBeGreaterThanOrEqual(4);
  expect(beside.pastStart).toBeLessThanOrEqual(1);
  expect(beside.pastEnd).toBeLessThanOrEqual(1);

  // In a column of its own the figure's calendar starts where the field does,
  // opened by a key too.
  await open(page, 390);
  await button.focus();
  await page.keyboard.press("Enter");
  const stacked = await place();
  expect(stacked.below).toBeGreaterThanOrEqual(4);
  expect(Math.abs(stacked.fromStart)).toBeLessThanOrEqual(1);
});

test("a day from the calendar and a press in the date leave the focus in the date", async ({
  page,
}) => {
  await open(page, 1440);
  const pair = page.locator('[data-slot="hero-pair"]').first();
  const button = pair.locator('[aria-haspopup="dialog"]').first();
  const input = pair.getByTestId("date-field-input").first();
  const calendar = page.getByTestId("date-field-popover");
  await button.click();
  await calendar
    .getByTestId(/^date-calendar-day-/)
    .first()
    .waitFor();
  await calendar
    .locator(
      '[data-testid^="date-calendar-day-"]:not([data-outside-month]):not([data-disabled])',
    )
    .first()
    .click();
  await expect(calendar).toBeHidden();
  await expect(input).toBeFocused();

  // The calendar hangs on the whole field, and a press in its text closes it.
  await button.click();
  await calendar.waitFor();
  await input.click();
  await expect(calendar).toBeHidden();
  await expect(input).toBeFocused();
});

test("before the page wakes up a leading symbol and its figure stand where they stay", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl("components-fields-amountfield--symbol-first"), {
    waitUntil: "load",
  });
  await page.evaluate(() => document.fonts.ready);
  const shells = page.locator(".smart-shell");
  await expect(shells).toHaveCount(5);
  // The markup the server sends has no overlay yet.
  const moved = await shells.evaluateAll((all) =>
    all
      .filter((shell) => shell.querySelector("input")!.value)
      .map((shell) => {
        const input = shell.querySelector("input")!;
        const overlay = shell.querySelector(".smart-overlay")!;
        const awake = overlay
          .querySelector(".smart-sizer")!
          .getBoundingClientRect().left;
        overlay.remove();
        const asleep =
          input.getBoundingClientRect().left +
          parseFloat(getComputedStyle(input).paddingLeft);
        return Math.abs(asleep - awake);
      }),
  );
  expect(moved).toHaveLength(4);
  for (const px of moved) expect(px).toBeLessThanOrEqual(2);
});

test("a symbol before a large amount stays between the sign and the figure", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl("components-fields-amountfield--symbol-first"), {
    waitUntil: "load",
  });
  await page.evaluate(() => document.fonts.ready);
  /**
   * Free room before the drawn symbol (from the sign, or from the inset of a field
   * without one), and which of the two symbols shows.
   */
  const read = () =>
    page.locator(".smart-shell").evaluateAll((shells) =>
      shells.map((shell) => {
        const sizer = shell.querySelector(".smart-overlay > .smart-sizer")!;
        const drawn = getComputedStyle(sizer, "::before");
        const flow = shell.querySelector(".money-lead")!;
        const sign = shell.querySelector(".money-sign");
        const inset = shell.getBoundingClientRect().left + 16;
        return {
          fits: shell.hasAttribute("data-fits"),
          drawn: drawn.content !== "none",
          clipped:
            getComputedStyle(sizer.parentElement!).overflowX !== "visible",
          room:
            sizer.getBoundingClientRect().left -
            (parseFloat(drawn.width) + parseFloat(drawn.paddingRight)) -
            (sign?.getBoundingClientRect().right ?? inset),
          flow: getComputedStyle(flow).visibility === "visible",
          // The slot stays in the frame, or a scroller around the form moves sideways.
          inside:
            shell.querySelector(".smart-slot")!.getBoundingClientRect().right <=
            shell.getBoundingClientRect().right,
        };
      }),
    );
  await expect.poll(async () => (await read()).length).toBe(5);
  for (const field of await read()) {
    expect(field).toMatchObject({
      fits: true,
      drawn: true,
      clipped: false,
      flow: false,
      inside: true,
    });
    expect(field.room).toBeGreaterThanOrEqual(-1);
  }

  // The sign beside the figure instead of at the start: both are drawn, the sign first.
  const beside = await page
    .locator(".money-field")
    .first()
    .evaluate((el) => {
      const place = el.getAttribute("data-sign-place");
      el.setAttribute("data-sign-place", "hug");
      const drawn = getComputedStyle(
        el.querySelector(".smart-overlay > .smart-sizer")!,
        "::before",
      ).content;
      if (place) el.setAttribute("data-sign-place", place);
      else el.removeAttribute("data-sign-place");
      return drawn;
    });
  // One string or two: browsers write the computed list either way.
  expect(beside.replace(/["\s]/g, "")).toBe("−£");

  // Longer than the field: the text scrolls, and the symbol waits before it.
  const input = page.locator(".smart-input").first();
  await input.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("1234567.89+7654321.01+1234567.89+7654321.01");
  await expect
    .poll(async () => (await read())[0])
    .toMatchObject({ fits: false, drawn: false, flow: true });
});
