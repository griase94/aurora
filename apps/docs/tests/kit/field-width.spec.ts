/**
 * `width` on the smart fields, measured: every frame of a form starts and ends
 * on one line, whether the prop or `--au-field-width` on an ancestor names the
 * width; the messages keep the column; an IBAN never loses a group.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ viewport: { width: 1440, height: 900 } });

async function open(page: Page, story: string) {
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator("#storybook-root > *").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

const WIDTHS = "components-fields-field--smart-field-widths";

for (const by of ["prop", "knob"])
  test(`the frames start and end on one line, by the ${by}`, async ({
    page,
  }) => {
    await open(page, WIDTHS);
    const form = page.locator(`[data-widths="${by}"]`);
    const read = () =>
      form.evaluate((root) => {
        const box = (el: Element) => {
          const r = el.getBoundingClientRect();
          return { start: r.left, end: r.right };
        };
        const pair = root.querySelector('[data-slot="postcode-city"]')!;
        const town = pair.querySelector(
          '[data-slot="postcode-city-town-input"]',
        )!;
        const singles = [
          ...root.querySelectorAll(
            '[data-slot="input"], [data-slot="smart-shell"], [data-testid="datefield-input"][class*="border"]',
          ),
        ].filter((el) => !pair.contains(el));
        return {
          singles: singles.map(box),
          pair: {
            start: box(pair.querySelector('[data-slot="smart-shell"]')!).start,
            end: box(town).end,
          },
        };
      });
    // Input, two dates, an amount, an email and an IBAN.
    expect((await read()).singles).toHaveLength(6);
    await expect
      .poll(async () => {
        const { singles, pair } = await read();
        const all = [...singles, pair];
        const start = all[0]!.start;
        return Math.max(
          ...all.flatMap((b) => [
            Math.abs(b.start - start),
            Math.abs(b.end - (start + 320)),
          ]),
        );
      })
      .toBeLessThanOrEqual(1);
  });

test("a preset gives way to a column hardly wider than itself", async ({
  page,
}) => {
  await open(page, WIDTHS);
  const form = page.locator('[data-widths="prop"]');
  /** Each frame's width against the column's, px, at a column of `width`. */
  const short = (width: number) =>
    form.evaluate((root, w) => {
      (root as HTMLElement).style.width = `${w}px`;
      const pair = root.querySelector('[data-slot="postcode-city"]')!;
      const end = root.getBoundingClientRect().right;
      return [
        ...[
          ...root.querySelectorAll(
            '[data-slot="input"], [data-slot="smart-shell"]',
          ),
        ].filter((el) => !pair.contains(el)),
        pair.querySelector('[data-slot="postcode-city-town-input"]')!,
      ].map((el) => end - el.getBoundingClientRect().right);
    }, width);
  for (const s of await short(358)) expect(s).toBeLessThanOrEqual(1);
  // From a quarter wider on, all of them at once, the pair too.
  for (const column of [410, 450, 512, 544])
    for (const s of await short(column))
      expect(Math.abs(s - (column - 320)), `${column}`).toBeLessThanOrEqual(1);
});

test("on a phone a named width gives way, a two-digit number's too", async ({
  page,
}) => {
  const hours = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "components-fields-fieldset--section");
    return page.locator('input[id$="-hours"]').evaluate((input) => {
      const width = (el: Element) => el.getBoundingClientRect().width;
      return {
        frame: width(input.closest('[data-slot="input"]')!),
        column: width(input.closest('[data-slot="field"]')!),
      };
    });
  };
  for (const width of [320, 390]) {
    const { frame, column } = await hours(width);
    expect(frame, `${width}`).toBeCloseTo(column, 0);
  }
  // The label stands beside the control by now, which fills what is left.
  expect((await hours(767)).frame).toBeGreaterThan(300);
  expect((await hours(768)).frame).toBeCloseTo(96, 0);
});

test("a labelled number fills its column on every screen, one that stands alone does not", async ({
  page,
}) => {
  const widths = async (story: string, width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, `components-fields-numberfield--${story}`);
    return page.locator('[data-slot="number-field"]').evaluateAll((frames) =>
      frames.map((frame) => {
        // The story sets its fields side by side; a form gives each the row.
        const column = frame.parentElement!;
        column.style.width = "100%";
        return (
          column.getBoundingClientRect().width -
          frame.getBoundingClientRect().width
        );
      }),
    );
  };
  for (const width of [390, 1440]) {
    for (const short of await widths("kinds", width))
      expect(Math.abs(short), `kinds ${width}`).toBeLessThan(1);
    for (const short of await widths("all-variants", width))
      expect(short, `all-variants ${width}`).toBeGreaterThan(40);
  }
});

for (const width of [390, 1440])
  test(`a labelled number keeps a width the app gives it, at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "components-fields-numberfield--kinds");
    const [own, field] = await page
      .locator('[data-slot="number-field"]')
      .first()
      .evaluate((frame) => {
        const wide = () => frame.getBoundingClientRect().width;
        const column = frame.parentElement!;
        column.style.width = "100%";
        // One the field or the form names, as an Input there takes it.
        column.style.setProperty("--au-field-width", "15rem");
        const named = wide();
        // What `class="w-24"` leaves of the field's own classes.
        frame.classList.remove("w-(--_own)");
        (frame as HTMLElement).style.width = "96px";
        return [wide(), named];
      });
    expect(own).toBeCloseTo(96, 0);
    expect(field).toBeCloseTo(240, 0);
  });

for (const by of ["prop", "knob"])
  test(`a message keeps the column under a narrowed frame, by the ${by}`, async ({
    page,
  }) => {
    await open(page, WIDTHS);
    const widths = await page
      .locator(`[data-widths="${by}"] input[id$="-email"]`)
      .evaluate((input) => {
        const line = document.querySelector(
          `[data-smart-line][data-smart-for="${input.id}"]`,
        )!;
        const width = (el: Element) => el.getBoundingClientRect().width;
        return {
          frame: width(input.closest('[data-slot="smart-shell"]')!),
          line: width(line),
          text: width(line.querySelector(".smart-line-text > span")!),
          column: width(input.closest("[data-widths]")!),
        };
      });
    expect(widths.line).toBeCloseTo(widths.column, 0);
    expect(widths.text).toBeGreaterThan(widths.frame);
  });

for (const size of ["default", "hero"])
  test(`an IBAN at xs shows its groups whole, ${size}`, async ({ page }) => {
    await open(page, WIDTHS);
    const input = page.locator(`input[id$="-least-${size}"]`);
    const read = () =>
      input.evaluate((el: HTMLInputElement) => {
        const shell = el.closest('[data-slot="smart-shell"]')!;
        return {
          clipped: el.scrollWidth - el.clientWidth,
          // What the step-down for a long IBAN would have taken.
          type: parseFloat(getComputedStyle(el).fontSize),
          own:
            shell.getAttribute("data-size") === "hero"
              ? 16
              : parseFloat(getComputedStyle(shell).fontSize),
          frame: shell.getBoundingClientRect().width,
        };
      });
    // The type is set again once the face is in.
    await expect
      .poll(async () => {
        const { clipped, type, own } = await read();
        // A scroll width is a whole pixel: the field allows itself one, too.
        return { whole: clipped <= 1, steppedDown: type < own };
      })
      .toEqual({ whole: true, steppedDown: false });
    const at = await read();
    expect(at.frame).toBeLessThanOrEqual(330);
  });

test("an IBAN's least width gives way to a column hardly wider", async ({
  page,
}) => {
  await open(page, WIDTHS);
  const short = await page.locator('[data-widths="least"]').evaluate((root) => {
    (root as HTMLElement).style.width = "358px";
    const end = root.getBoundingClientRect().right;
    return [...root.querySelectorAll('[data-slot="smart-shell"]')].map(
      (el) => end - el.getBoundingClientRect().right,
    );
  });
  expect(short).toHaveLength(2);
  for (const s of short) expect(s).toBeLessThanOrEqual(1);
});

test("a column narrower than an IBAN's least width wins", async ({ page }) => {
  await open(page, WIDTHS);
  const over = await page.locator('[data-widths="least"]').evaluate((root) => {
    (root as HTMLElement).style.width = "15rem";
    const end = root.getBoundingClientRect().right;
    return [...root.querySelectorAll('[data-slot="smart-shell"]')].map(
      (el) => el.getBoundingClientRect().right - end,
    );
  });
  expect(over).toHaveLength(2);
  for (const o of over) expect(o).toBeLessThanOrEqual(0.5);
});

test("a suggestion under a narrowed email field shows the whole address", async ({
  page,
}) => {
  await open(page, "components-fields-emailfield--playground");
  await page.evaluate(() => {
    const shell = document.querySelector<HTMLElement>(
      '[data-slot="smart-shell"]',
    )!;
    shell.style.setProperty("--au-field-width", "8rem");
    // Room for the question in the column, not in the frame.
    shell.closest<HTMLElement>('[data-slot="field-group"]')!.style.width =
      "26rem";
  });
  const input = page.locator("[data-slot='smart-input']").first();
  await input.click();
  await page.keyboard.type("julia.berger@gmial.com", { delay: 20 });
  await page.keyboard.press("Tab");
  const chip = page.locator(
    "[data-smart-line] .smart-sugg[data-kind='correction'] .smart-chip:not(.smart-chip-x)",
  );
  await expect(chip).toContainText("julia.berger@");
  await expect(chip).not.toContainText("…");
});

/* The line keeps the column, so its end is not the end of a narrowed figure. */
for (const narrowed of [false, true])
  test(`the live sum of ${narrowed ? "a narrowed hero starts with the frame" : "a hero ends under the figure"}`, async ({
    page,
  }) => {
    await open(page, "components-fields-moneyfield--hero");
    if (narrowed)
      await page.evaluate(() =>
        document
          .querySelector<HTMLElement>("#storybook-root")!
          .style.setProperty("--au-field-width", "14rem"),
      );
    const input = page.locator(".money-field[data-size=hero] input").first();
    // The story types a sum of its own first.
    await expect
      .poll(async () => (await input.inputValue()).replace(/\s/g, ""))
      .toBe("24,60+1");
    await input.click();
    await input.press("ControlOrMeta+a");
    await input.press("Delete");
    await input.pressSequentially("12+3", { delay: 20 });
    const line = page.locator(
      `[data-smart-line][data-smart-for="${await input.getAttribute("id")}"]`,
    );
    await expect(line).toContainText("15,00");
    if (!narrowed) {
      await expect(line).toHaveAttribute("data-money-sum-place");
      return;
    }
    await expect(line).not.toHaveAttribute("data-money-sum-place");
    // The column shrinks under the frame's width, and grows again.
    const column = (width: string) =>
      input.evaluate((el, w) => {
        el.closest<HTMLElement>('[data-slot="field-group"]')!.style.width = w;
      }, width);
    await column("13rem");
    await expect(line).toHaveAttribute("data-money-sum-place");
    await column("");
    await expect(line).not.toHaveAttribute("data-money-sum-place");
  });
