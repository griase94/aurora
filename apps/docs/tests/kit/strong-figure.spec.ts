/**
 * `size="strong"` of the amount and the date: the box of every other field, the
 * figure firmer and larger. One story holds the three sizes beside plain inputs.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

for (const width of [390, 744, 1440])
  test(`at ${width} the strong amount and date keep the plain field's box`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(storyUrl("components-fields-moneyfield--sizes-in-form"));
    await expect(page.locator('[data-size-sample="hero"]')).toBeVisible();
    const read = await page.evaluate(() => {
      const of = (size: string) => {
        const root = document.querySelector(`[data-size-sample="${size}"]`)!;
        const plain = root.querySelector('[data-slot="input"]')!;
        return {
          plain: plain.getBoundingClientRect().height,
          fields: [...root.querySelectorAll<HTMLElement>(".smart-shell")].map(
            (shell) => {
              const slot = shell.querySelector<HTMLElement>(".smart-slot")!;
              const css = getComputedStyle(slot);
              return {
                height: shell.getBoundingClientRect().height,
                text:
                  slot.getBoundingClientRect().left -
                  shell.getBoundingClientRect().left,
                edge: getComputedStyle(shell).borderTopColor,
                size: parseFloat(css.fontSize),
                weight: css.fontWeight,
                fits: shell.hasAttribute("data-fits"),
              };
            },
          ),
        };
      };
      return { strong: of("strong"), plain: of("default") };
    });
    expect(read.strong.fields).toHaveLength(2);
    read.strong.fields.forEach((strong, n) => {
      const plain = read.plain.fields[n]!;
      expect(strong.height).toBeCloseTo(plain.height, 1);
      expect(strong.height).toBeCloseTo(read.strong.plain, 1);
      expect(strong.text).toBeCloseTo(plain.text, 1);
      expect(strong.edge).toBe(plain.edge);
      expect(strong.size).toBe(18);
      expect(strong.weight).toBe("600");
      expect(strong.fits).toBe(true);
    });
  });

test("a long amount keeps the strong field's height", async ({ page }) => {
  await page.goto(storyUrl("components-fields-moneyfield--sizes-in-form"));
  const root = page.locator('[data-size-sample="strong"]');
  const shell = root.locator(".money-field .smart-shell");
  const before = await shell.boundingBox();
  const input = root.locator(".money-field input.smart-input");
  await input.fill("1234567");
  await input.blur();
  await expect(input).toHaveValue(/^1\D234\D567\D00$/);
  expect((await shell.boundingBox())!.height).toBeCloseTo(before!.height, 1);
});

for (const touch of [false, true])
  test.describe(touch ? "under a finger" : "with a mouse", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: { width: 390, height: 844 },
    });
    test("in 10rem the date and the amount stay whole, firmer at the plain size", async ({
      page,
    }) => {
      await page.goto(storyUrl("components-fields-moneyfield--sizes-in-form"));
      for (const size of ["strong", "default"])
        await page
          .locator(`[data-size-sample="${size}"]`)
          .evaluate((el) => (el.style.width = "10rem"));
      const read = (size: string) =>
        page
          .locator(`[data-size-sample="${size}"] .smart-shell`)
          .evaluateAll((all) =>
            all.map((shell) => {
              const css = getComputedStyle(shell.querySelector(".smart-slot")!);
              return {
                fits: shell.hasAttribute("data-fits"),
                size: css.fontSize,
                width: shell.getBoundingClientRect().width,
              };
            }),
          );
      await expect
        .poll(async () => (await read("strong")).map((f) => f.fits))
        .toEqual([true, true]);
      const [strong, plain] = [await read("strong"), await read("default")];
      expect(strong.map((f) => f.size)).toEqual(plain.map((f) => f.size));
      expect(strong.map((f) => f.width)).toEqual([160, 160]);
    });
  });

test("an empty field's example and its symbol keep the plain weight", async ({
  page,
}) => {
  await page.goto(
    `${storyUrl("components-fields-moneyfield--playground")}&args=size:strong;currencyPlace:edge`,
  );
  const field = page.locator('.money-field[data-size="strong"]');
  const symbol = field.locator(".money-cur");
  const weight = () =>
    symbol.evaluate((el) => Number(getComputedStyle(el).fontWeight));
  await field.locator("input.smart-input").fill("12");
  await expect.poll(weight).toBe(600);
  await field.locator("input.smart-input").fill("");
  await expect.poll(weight).toBeLessThan(600);
  const example = await field
    .locator("input.smart-input")
    .evaluate((el) => Number(getComputedStyle(el, "::placeholder").fontWeight));
  expect(example).toBeLessThan(600);
});

test("the mask engine draws the same date: larger from 12rem on, firmer always", async ({
  page,
}) => {
  await page.goto(
    `${storyUrl("components-fields-datefield--playground")}&args=size:strong;engine:mask`,
  );
  const input = page.locator('[data-slot="date-field"] input[type="text"]');
  const read = (width: string) =>
    input.evaluate((el, w) => {
      el.closest<HTMLElement>('[data-slot="date-field"]')!.style.width = w;
      const css = getComputedStyle(el);
      return [css.fontSize, css.fontWeight, el.getBoundingClientRect().height];
    }, width);
  await expect.poll(() => read("16rem")).toEqual(["18px", "600", 44]);
  const [size, weight] = await read("10rem");
  expect(parseFloat(String(size))).toBeLessThan(18);
  expect(weight).toBe("600");
});
