/**
 * An empty smart field and a plain one have the same input box, so what a
 * browser extension places by it (a password manager's icon) stands in the same
 * spot in both. A status takes room only while it shows, and the text stays.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const SMART = ".smart-input";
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
  { name: "MoneyField", story: "components-fields-moneyfield--all-variants" },
  {
    name: "MoneyField without sums",
    story: "components-fields-moneyfield--no-calculate",
  },
  {
    name: "MoneyField, the symbol first",
    story: "components-fields-moneyfield--playground",
    lead: true,
  },
  {
    name: "TimeField without choices",
    story: "components-fields-timefield--choices",
    at: 'input.smart-input[id$="-none"]',
  },
];

/** What an extension reads of an input, against the frame a person sees. */
async function boxes(page: Page, at: string) {
  return page
    .locator(at)
    .first()
    .evaluate((input) => {
      const frame = input.closest<HTMLElement>(
        '.smart-shell, [data-slot="input"]',
      )!;
      const [i, f] = [input, frame].map((e) => e.getBoundingClientRect());
      const css = getComputedStyle(input);
      const mark = frame.querySelector(".smart-status");
      return {
        start: i!.left - f!.left,
        end: f!.right - i!.right,
        middle: (i!.top + i!.bottom - f!.top - f!.bottom) / 2,
        padStart: parseFloat(css.paddingLeft),
        padEnd: parseFloat(css.paddingRight),
        inset: parseFloat(getComputedStyle(frame).paddingRight) + 1,
        mark: mark?.getBoundingClientRect().width ?? 0,
        status: mark?.getAttribute("data-s") ?? "none",
      };
    });
}

for (const width of [390, 1440])
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });
    for (const { name, story, at = SMART, lead } of FIELDS)
      test(`${name}: an empty input has the box of a plain one`, async ({
        page,
      }) => {
        await page.goto(storyUrl("components-fields-input--playground"));
        const plain = await boxes(page, 'input[data-slot="input-input"]');
        await page.goto(storyUrl(story));
        const input = page.locator(at).first();
        await expect(input).toBeVisible();
        await input.fill("");
        await input.blur();
        const same = async () => {
          const b = await boxes(page, at);
          expect(b.status).toBe("none");
          // Compact density has an inset of its own, at both ends.
          const inset = name.includes("compact") ? b.inset : plain.end;
          expect(b.end).toBeCloseTo(inset, 0);
          if (!lead) expect(b.start).toBeCloseTo(inset, 0);
          expect(b.middle).toBeCloseTo(plain.middle, 0);
          expect([b.padStart, b.padEnd]).toEqual([
            plain.padStart,
            plain.padEnd,
          ]);
          return b;
        };
        await expect(async () => void (await same())).toPass({ timeout: 5000 });
        const rest = await same();
        // An unseen mark at the edge keeps its box: a completion flies from it.
        if (!name.startsWith("TimeField"))
          expect(rest.mark).toBeGreaterThan(10);
        await input.focus();
        await same();
        // The IBAN's country key comes with its registry, a moment after the focus.
        await page.waitForTimeout(600);
        await same();

        // The start of the text stays when something is typed.
        await input.pressSequentially("1");
        if (!lead)
          expect((await boxes(page, at)).start).toBeCloseTo(rest.start, 1);
        await input.fill("");
        await input.blur();
        await expect(async () => void (await same())).toPass({ timeout: 5000 });
      });
  });

test("a status that shows stands beside the input, not on it, and the text stays", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-emailfield--playground"));
  const input = page.locator(SMART).first();
  await input.fill("");
  const rest = await boxes(page, SMART);
  await input.pressSequentially("anna@example");
  await expect
    .poll(async () => (await boxes(page, SMART)).status)
    .not.toBe("none");
  const now = await boxes(page, SMART);
  expect(now.start).toBeCloseTo(rest.start, 1);
  const mark = await page.locator(".smart-status").first().boundingBox();
  const box = await input.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(mark!.x + 0.5);
});

for (const at of ["inside", "edge"])
  test(`the date's figure keeps its inset with an empty status at "${at}"`, async ({
    page,
  }) => {
    await page.goto(
      `${storyUrl("components-fields-datefield--smart-playground")}&args=size:hero;statusAt:${at};value:2026-05-14`,
    );
    await expect(
      page.locator('.date-shell[data-size="hero"]').first(),
    ).toBeVisible();
    const b = await boxes(page, ".date-shell .smart-input");
    expect(b.status).toBe("none");
    expect(b.end).toBeGreaterThan(9);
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
    const input = page.locator(SMART).first();
    await input.fill("");
    await input.focus();
    const key = page.locator(".iban-key");
    await expect(key).toBeVisible();
    const [k, i] = [await key.boundingBox(), await input.boundingBox()];
    expect(i!.x + i!.width).toBeLessThanOrEqual(k!.x + 0.5);
  });
});
