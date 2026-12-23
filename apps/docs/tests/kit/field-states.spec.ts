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
        return line ? getComputedStyle(line).display : "none";
      }),
  );
  expect(counts.length).toBeGreaterThan(0);
  expect(new Set(counts)).toEqual(new Set(["none"]));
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
  expect(look.shadow).toBe("none");
});
