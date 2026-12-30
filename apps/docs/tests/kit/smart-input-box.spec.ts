/**
 * An empty smart field and a plain one have the same input box, so what a
 * browser extension places by it (a password manager's icon) stands in the same
 * spot in both. The text itself must not move when the box does.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const FIELDS = [
  ["the general field", "components-fields-smartfield--playground"],
  ["EmailField", "components-fields-emailfield--playground"],
  ["IbanField", "components-fields-ibanfield--playground"],
  ["PostcodeCity", "components-fields-postcodecity--playground"],
  ["MoneyField", "components-fields-moneyfield--no-calculate"],
] as const;

/** Where the input ends, against the frame a person sees, and what lies between its edge and its text. */
async function boxes(page: Page) {
  return page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>(
      '.smart-input[data-slot="smart-input"]',
    )!;
    const shell = input.closest<HTMLElement>(".smart-shell")!;
    const slot = input.closest<HTMLElement>(".smart-slot")!;
    const [i, s, t] = [input, shell, slot].map((e) =>
      e.getBoundingClientRect(),
    );
    const css = getComputedStyle(input);
    return {
      start: i!.left - s!.left,
      end: s!.right - i!.right,
      top: i!.top - s!.top,
      bottom: s!.bottom - i!.bottom,
      padStart: parseFloat(css.paddingLeft),
      padEnd: parseFloat(css.paddingRight),
      text: t!.left - s!.left,
      status: shell.dataset.status,
    };
  });
}

/** The plain input: its box is the frame, its text stands an edge and a padding inside. */
async function plain(page: Page) {
  await page.goto(storyUrl("components-fields-input--playground"));
  return page
    .locator('input[data-slot="input"]')
    .first()
    .evaluate((el) => {
      const css = getComputedStyle(el);
      return (
        parseFloat(css.paddingRight) + parseFloat(css.borderInlineEndWidth)
      );
    });
}

for (const width of [390, 1440])
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });
    for (const [name, story] of FIELDS)
      test(`${name}: an empty input is as wide as its frame, its text where a plain input's is`, async ({
        page,
      }) => {
        const inset = await plain(page);
        await page.goto(storyUrl(story));
        const input = page.locator(".smart-input").first();
        await expect(input).toBeVisible();
        await input.fill("");
        await input.blur();
        const same = async () => {
          const b = await boxes(page);
          expect(b.status).toBe("none");
          for (const side of ["start", "end", "top", "bottom"] as const)
            expect(Math.abs(b[side]), side).toBeLessThan(0.6);
          expect(b.padEnd).toBeCloseTo(inset, 1);
          expect(b.padStart).toBeCloseTo(inset, 1);
        };
        await same();
        const rest = await boxes(page);
        await input.focus();
        await same();

        // A status takes its room at the end; the start of the text stays.
        await input.pressSequentially("1");
        const typed = await boxes(page);
        expect(typed.text).toBeCloseTo(rest.text, 1);
        expect(typed.start + typed.padStart).toBeCloseTo(
          rest.start + rest.padStart,
          1,
        );
        const mark = page.locator('.smart-status:not([data-s="none"])').first();
        if (typed.status !== "none" && (await mark.isVisible())) {
          const [m, i] = await Promise.all([
            mark.boundingBox(),
            input.boundingBox(),
          ]);
          expect(i!.x + i!.width).toBeLessThanOrEqual(m!.x + 0.5);
        }
        await input.fill("");
        await input.blur();
        await expect
          .poll(async () => (await boxes(page)).end)
          .toBeLessThan(0.6);
      });
  });
