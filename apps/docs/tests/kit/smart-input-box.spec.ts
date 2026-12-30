/**
 * An empty smart field and a plain one have the same input box, so what a
 * browser extension places by it (a password manager's icon) stands in the same
 * spot in both. The text itself must not move when the box does.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const PLAIN = ".smart-input";
/** `lead`: a currency symbol stands in front, so only the end can reach the frame. */
const FIELDS: { name: string; story: string; at?: string; lead?: boolean }[] = [
  {
    name: "the general field",
    story: "components-fields-smartfield--playground",
  },
  { name: "EmailField", story: "components-fields-emailfield--playground" },
  { name: "IbanField", story: "components-fields-ibanfield--playground" },
  { name: "IbanField, compact", story: "components-fields-ibanfield--compact" },
  { name: "PostcodeCity", story: "components-fields-postcodecity--playground" },
  { name: "MoneyField", story: "components-fields-moneyfield--playground" },
  {
    name: "MoneyField without sums",
    story: "components-fields-moneyfield--no-calculate",
  },
  {
    name: "MoneyField in pounds",
    story: "components-fields-moneyfield--english",
    lead: true,
  },
  {
    name: "TimeField without choices",
    story: "components-fields-timefield--choices",
    at: 'input.smart-input[id$="-none"]',
  },
];

/** Where the input ends, against the frame a person sees, and where its text begins. */
async function boxes(page: Page, at: string) {
  return page
    .locator(at)
    .first()
    .evaluate((input) => {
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
        inset: parseFloat(getComputedStyle(shell).paddingRight) + 1,
        mark: shell.querySelector(".smart-status")!.getBoundingClientRect()
          .width,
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
    for (const { name, story, at = PLAIN, lead } of FIELDS)
      test(`${name}: an empty input is as wide as its frame, its text where a plain input's is`, async ({
        page,
      }) => {
        const inset = await plain(page);
        await page.goto(storyUrl(story));
        const input = page.locator(at).first();
        await expect(input).toBeVisible();
        await input.fill("");
        await input.blur();
        const same = async () => {
          const b = await boxes(page, at);
          expect(b.status).toBe("none");
          for (const side of ["start", "end", "top", "bottom"] as const)
            if (!(lead && side === "start"))
              expect(Math.abs(b[side]), side).toBeLessThan(0.6);
          // Compact density has an inset of its own; the plain one holds elsewhere.
          const want = name.includes("compact") ? b.inset : inset;
          expect(b.padEnd).toBeCloseTo(want, 1);
          if (!lead) expect(b.padStart).toBeCloseTo(want, 1);
          // An unseen mark keeps its box: a completion flies from it.
          expect(b.mark).toBeGreaterThan(10);
          return b;
        };
        const rest = await same();
        await input.focus();
        await same();
        // The IBAN's country key comes with its registry, a moment after the focus.
        await page.waitForTimeout(600);
        await same();

        // A status takes its room at the end; the start of the text stays.
        await input.pressSequentially("1");
        const typed = await boxes(page, at);
        if (!lead) expect(typed.text).toBeCloseTo(rest.text, 1);
        expect(typed.start + typed.padStart).toBeCloseTo(
          rest.start + rest.padStart,
          lead ? -1 : 1,
        );
        await input.fill("");
        await input.blur();
        await expect
          .poll(async () => Math.abs((await boxes(page, at)).end))
          .toBeLessThan(0.6);
      });
  });

test("a status that shows stands beside the input, not on it, and the text stays", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-emailfield--playground"));
  const input = page.locator(PLAIN).first();
  await input.fill("");
  const rest = await boxes(page, PLAIN);
  await input.pressSequentially("anna@example");
  await expect
    .poll(async () => (await boxes(page, PLAIN)).status)
    .not.toBe("none");
  const now = await boxes(page, PLAIN);
  expect(now.text).toBeCloseTo(rest.text, 1);
  expect(now.start + now.padStart).toBeCloseTo(rest.start + rest.padStart, 1);
  const mark = await page.locator(".smart-status").first().boundingBox();
  const box = await input.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(mark!.x + 0.5);
});

test.describe("under a finger", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("a key in the field keeps its room: the input ends before it", async ({
    page,
  }) => {
    await page.goto(storyUrl("components-fields-ibanfield--playground"));
    const input = page.locator(PLAIN).first();
    await input.fill("");
    await input.focus();
    const key = page.locator(".iban-key");
    await expect(key).toBeVisible();
    const [k, i] = [await key.boundingBox(), await input.boundingBox()];
    expect(i!.x + i!.width).toBeLessThanOrEqual(k!.x + 0.5);
  });
});
