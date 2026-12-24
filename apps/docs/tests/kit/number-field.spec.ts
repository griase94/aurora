/**
 * NumberField shows its whole number. A number cut at the edge is worse than
 * a cut word: „1.234" out of „1.234.567" reads as another number. The field
 * sizes itself from the characters it holds, so this measures the real
 * glyphs: a sign or a mark counted too narrow shows up here only.
 *
 *  - no number is cut while its column has room, under a mouse and a finger;
 *  - in a narrow column the buttons go first, then the type gets smaller, then
 *    the unit goes: the number stays whole;
 *  - a longer number makes the field grow while it is typed;
 *  - the mark of an invalid field takes room that was already there.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const PAGE = "components-fields-numberfield";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(`${PAGE}--${story}`), { waitUntil: "load" });
  await page.locator('[data-slot="number-field"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** The numbers whose glyphs are wider than their input (`scrollWidth` rounds, a copy of the text does not). */
const cut = (page: Page) =>
  page.locator('[data-slot="number-field"] input').evaluateAll((inputs) =>
    (inputs as HTMLInputElement[]).flatMap((input) => {
      const style = getComputedStyle(input);
      const copy = document.createElement("span");
      copy.textContent = input.value;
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
      const room = input.getBoundingClientRect().width;
      return text > room
        ? [`${input.value}: ${text.toFixed(1)} px in ${room.toFixed(1)}`]
        : [];
    }),
  );

for (const pointer of ["mouse", "finger"] as const) {
  test.describe(`NumberField under a ${pointer}`, () => {
    test.use(
      pointer === "finger"
        ? {
            viewport: { width: 390, height: 900 },
            hasTouch: true,
            isMobile: true,
          }
        : { viewport: { width: 1440, height: 900 } },
    );

    for (const story of ["kinds", "all-variants", "sizes", "narrow"])
      test(`${story}: every number shows whole`, async ({ page }) => {
        await open(page, story);
        expect(await cut(page)).toEqual([]);
      });

    test("a longer number makes the field grow", async ({ page }) => {
      await open(page, "kinds");
      const input = page.getByRole("spinbutton", { name: "Power used" });
      await input.fill("1.234.567,125");
      expect(await cut(page)).toEqual([]);
      await input.blur();
      await expect(input).toHaveAttribute("aria-valuenow", "1234567.125");
      expect(await cut(page)).toEqual([]);
    });
  });
}

test("NumberField: a digit added to a grouped number, and a text that is none", async ({
  page,
}) => {
  await open(page, "kinds");
  const input = page.getByRole("spinbutton", { name: "Power used" });
  const width = () =>
    input
      .locator('xpath=ancestor::*[@data-slot="number-field"]')
      .evaluate((el) => el.getBoundingClientRect().width);
  await expect(input).toHaveValue("1,234.5");
  const before = await width();

  await input.click();
  await expect(input).toHaveValue("1234.5");
  expect(await width()).toBe(before);
  await page.keyboard.press("End");
  await page.keyboard.type("8");
  await input.blur();
  await expect(input).toHaveValue("1,234.58");

  // The Tab key selects the whole number, so the next digit replaces it.
  await page.getByRole("spinbutton", { name: "Discount" }).focus();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();
  await page.keyboard.type("7");
  await input.blur();
  await expect(input).toHaveValue("7");

  // So does a script's `select()`, which focuses the field before it has selected.
  await input.fill("2.345,5");
  await expect(input).toHaveValue("2.345,5");
  await input.blur();
  await expect(input).toHaveValue("2,345.5");
  await input.evaluate((el) => (el as HTMLInputElement).select());
  await page.keyboard.insertText("7");
  await input.blur();
  await expect(input).toHaveValue("7");

  // Text that arrives without a keystroke (a phone keyboard's clipboard): whole or not at all.
  await input.focus();
  await page.keyboard.press("End");
  await page.keyboard.insertText("10-12");
  await expect(input).toHaveValue("7");
});

test("NumberField: what gives way in a narrow column, and in which order", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "narrow");
  const field = page.locator('[data-slot="number-field"]').first();
  const at = async (width: number) => {
    await field.evaluate((el, w) => (el.style.width = `${w}px`), width);
    return field.evaluate((el) => {
      const wide = (slot: string) =>
        [...el.querySelectorAll(`[data-slot="number-field-${slot}"]`)].some(
          (part) => {
            const box = part.getBoundingClientRect();
            const hit = document.elementFromPoint(
              box.x + box.width / 2,
              box.y + box.height / 2,
            );
            return box.width > 1 && (hit === part || part.contains(hit));
          },
        );
      const type = (node: Element) =>
        parseFloat(getComputedStyle(node).fontSize);
      return {
        buttons: wide("increase"),
        unit: wide("unit"),
        smaller: type(el.querySelector("input")!) < type(el),
      };
    });
  };
  // A parent as wide as its content still learns the number's own width.
  const own = await field.evaluate((el) =>
    parseFloat(
      getComputedStyle(el)
        .getPropertyValue("contain-intrinsic-inline-size")
        .replace("auto ", ""),
    ),
  );
  expect(own).toBeGreaterThan(100);
  await field.evaluate((el) => (el.parentElement!.style.width = "400px"));
  expect(await at(320)).toEqual({ buttons: true, unit: true, smaller: false });
  expect(await at(208)).toEqual({ buttons: false, unit: true, smaller: false });
  expect(await at(168)).toEqual({ buttons: false, unit: true, smaller: true });
  expect(await at(128)).toEqual({ buttons: false, unit: false, smaller: true });
  expect(await cut(page)).toEqual([]);
});

test("NumberField: the mark of an invalid field stands at the end, before the buttons", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "states");
  const field = page
    .locator('[data-slot="number-field"][data-invalid]')
    .first();
  const at = (width: number) =>
    field.evaluate((el, w) => {
      el.style.width = `${w}px`;
      const mark = el.querySelector('[data-slot="input-status"]')!;
      // The buttons at the end: a pair for `split` waits, hidden, at the start.
      const minus = el.querySelector(
        '[data-slot="input-trailing"] [data-slot="number-field-decrease"]',
      )!;
      const edge = el.getBoundingClientRect().right;
      const buttons = minus.parentElement!.getBoundingClientRect();
      return {
        buttons: buttons.width > 1,
        // To the first button, or to the edge where there is none.
        gap: Math.round(
          (buttons.width > 1 ? buttons.left : edge) -
            mark.getBoundingClientRect().right,
        ),
      };
    }, width);
  // The two digits of "0 to 24" leave room for both in a narrow column.
  const narrow = await at(150);
  expect(narrow.buttons).toBe(true);
  expect(narrow.gap).toBeLessThanOrEqual(12);
  const wide = await at(320);
  expect(wide).toEqual(narrow);
  const none = await at(112);
  expect(none.buttons).toBe(false);
  expect(none.gap).toBeLessThanOrEqual(16);
});

test("NumberField: an invalid field is as wide as before", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "states");
  const widths = await page
    .locator('[data-slot="number-field"]:not([data-readonly])')
    .evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().width)),
    );
  expect(new Set(widths).size, widths.join(", ")).toBe(1);
});
