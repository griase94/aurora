/**
 * What only the cascade decides about a field's states: an invalid field shows
 * one alert icon (its own, or the line's), a narrowed Select keeps its chevron
 * inside, and a pinned form footer lets the form fade into it.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator("#storybook-root > *").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

test("an invalid Input in a Field shows one alert icon", async ({ page }) => {
  await open(page, "components-fields-field--states");
  const counts = await page.evaluate(() =>
    [...document.querySelectorAll('[data-slot="field"]')]
      .filter((f) => f.querySelector('[data-slot="input"][data-invalid]'))
      .map((f) => {
        const line = f.querySelector('[data-slot="field-error-icon"]');
        return line ? getComputedStyle(line).display : "missing";
      }),
  );
  expect(counts.length).toBeGreaterThan(0);
  expect(new Set(counts)).toEqual(new Set(["none"]));
});

/* The rule reads attributes only, so one invalid Input stands in for each
   control, here inside one wrapper. */
for (const slot of ["input", "textarea", "combobox-trigger"])
  test(`an invalid ${slot} inside a wrapper hides the line's icon`, async ({
    page,
  }) => {
    await open(page, "components-fields-field--states");
    const display = await page.evaluate((name) => {
      const frame = document.querySelector(
        '[data-slot="field"] > [data-slot="input"][data-invalid]',
      )!;
      const field = frame.parentElement!;
      const wrapper = document.createElement("div");
      frame.replaceWith(wrapper);
      wrapper.append(frame);
      frame.setAttribute("data-slot", name);
      if (name === "combobox-trigger") {
        frame.removeAttribute("data-invalid");
        frame.setAttribute("aria-invalid", "true");
      }
      const icon = field.querySelector('[data-slot="field-error-icon"]')!;
      return getComputedStyle(icon).display;
    }, slot);
    expect(display).toBe("none");
  });

/* A pending Input shows its spinner where the alert icon was. */
for (const wrapped of [false, true])
  test(`an invalid and pending Input leaves the line its icon, ${wrapped ? "wrapped" : "direct"}`, async ({
    page,
  }) => {
    await open(page, "components-fields-field--states");
    const display = await page.evaluate((wrap) => {
      const frame = document.querySelector(
        '[data-slot="field"] > [data-slot="input"][data-invalid]',
      )!;
      const field = frame.parentElement!;
      if (wrap) {
        const wrapper = document.createElement("div");
        frame.replaceWith(wrapper);
        wrapper.append(frame);
      }
      frame.setAttribute("data-pending", "");
      const icon = field.querySelector('[data-slot="field-error-icon"]')!;
      return getComputedStyle(icon).display;
    }, wrapped);
    expect(display).not.toBe("none");
  });

/* "0." is no number yet: the browser reports an empty or an unchanged value
   for it, and writing that back would take the characters away. */
for (const typed of ["0.05", "10.50"])
  test(`a number field keeps ${typed} while it is typed`, async ({ page }) => {
    await page.goto(
      `${storyUrl("components-fields-input--playground")}&args=type:number`,
      { waitUntil: "load" },
    );
    const input = page.locator('#storybook-root input[type="number"]');
    await input.click();
    await input.pressSequentially(typed, { delay: 20 });
    await expect(input).toHaveValue(typed);
  });

for (const dir of ["ltr", "rtl"] as const) {
  test(`a narrowed Select keeps its chevron inside, ${dir}`, async ({
    page,
  }) => {
    await open(page, "components-fields-select--playground");
    const box = await page.evaluate((d) => {
      document.documentElement.dir = d;
      const select = document.querySelector<HTMLElement>("select")!;
      select.parentElement!.style.setProperty("--au-field-width", "10rem");
      const s = select.getBoundingClientRect();
      const c = select.parentElement!.querySelector("svg")!;
      const g = c.getBoundingClientRect();
      return {
        width: s.width,
        end: d === "ltr" ? s.right - g.right : g.left - s.left,
      };
    }, dir);
    expect(box.width).toBeCloseTo(160, 0);
    expect(box.end).toBeCloseTo(12, 0);
  });
}

test("an empty ErrorSummary takes no room in a form", async ({ page }) => {
  await open(page, "components-feedback-errorsummary--before-refusal");
  for (const layout of ["flex", "grid", "block"]) {
    const [withOne, without] = await Promise.all(
      ["with", "without"].map((which) =>
        page.getByTestId(`${layout}-${which}-summary`).evaluate((form) => {
          const field = form.querySelector('[data-slot="field-group"]')!;
          return (
            field.getBoundingClientRect().top - form.getBoundingClientRect().top
          );
        }),
      ),
    );
    expect(withOne, layout).toBeCloseTo(without!, 1);
  }
});

test("an ErrorSummary's rows are 44px targets that read as one list", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await open(page, "components-feedback-errorsummary--all-variants");
  const rows = await page
    .locator('[data-slot="error-summary-link"]')
    .evaluateAll((links) =>
      links.map((link) => {
        const box = link.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(link);
        const lines = text.getBoundingClientRect();
        const line = parseFloat(getComputedStyle(link).lineHeight);
        // The glyphs' box is lower than the line: half the difference each side.
        const rest = (line - (text.getClientRects()[0]?.height ?? line)) / 2;
        return {
          wraps: lines.height > line * 1.5,
          height: box.height,
          above: lines.top - rest - box.top,
          below: box.bottom - lines.bottom - rest,
        };
      }),
    );
  expect(rows.some((row) => row.wraps)).toBe(true);
  expect(rows.some((row) => !row.wraps)).toBe(true);
  for (const row of rows) {
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(row.above - row.below)).toBeLessThanOrEqual(1);
    if (row.wraps) expect(Math.abs(row.above - 6)).toBeLessThanOrEqual(1);
  }
  await context.close();
});

test("a pinned form footer has no line and no shadow; the form fades into it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await open(page, "components-page-frames-formfooter--sticky");
  const footer = page.locator('[data-testid="form-footer"]').first();
  await expect(footer).toHaveAttribute("data-scrolled", "");
  await expect
    .poll(() =>
      footer.evaluate((el) => getComputedStyle(el, "::before").opacity),
    )
    .toBe("1");
  const look = await footer.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { line: cs.borderTopWidth, shadow: cs.boxShadow };
  });
  expect(look.line).toBe("0px");
  // The layers for a colour of its own and for an overlay's step are there;
  // on a page every one of them is transparent.
  for (const layer of look.shadow.split(/,(?![^(]*\))/))
    expect(layer.trim()).toMatch(/^(none|rgba\(0, 0, 0, 0\) .*)$/);
});
