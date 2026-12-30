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
        const plain = root.querySelector('input[data-slot="input"]')!;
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
  await input.fill("1234567,89");
  await input.blur();
  await expect(input).toHaveValue(/1.?234.?567/);
  expect((await shell.boundingBox())!.height).toBeCloseTo(before!.height, 1);
});
