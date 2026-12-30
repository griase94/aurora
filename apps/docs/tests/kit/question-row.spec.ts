/**
 * A smart field's question around a chip („Meintest du [max@gmail.com]?",
 * „Meintest du [München]?") reads as ONE sentence: the chip blends into the
 * question, and nothing sits out of line:
 *
 *  - the lead words, the chip's text and the „?" are one type size;
 *  - all three stand on one baseline;
 *  - the „?" stands a word's space past the pill, as the lead does before it
 *    (PostcodeCity sets its sentence itself, and its „?" touches the pill).
 *
 * Measured on the glyphs (Range rects), so the pill's padding and the
 * row's flex alignment cannot hide a misplaced mark.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ viewport: { width: 390, height: 844 } });

interface Glyphs {
  lead: { size: number; bottom: number; right: number } | null;
  chip: { size: number; bottom: number; left: number; right: number };
  q: { size: number; bottom: number; left: number };
}

/** The lead words, the chip and the „?" of the question in the line `line`. */
async function measure(page: Page, line: string): Promise<Glyphs> {
  return page.locator(line).evaluate((root) => {
    const textRect = (el: Element) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    };
    const glyph = (el: Element) => ({
      size: parseFloat(getComputedStyle(el).fontSize),
      bottom: textRect(el).bottom,
    });
    const chip = root.querySelector<HTMLElement>(
      ".smart-chip:not(.smart-chip-x)",
    )!;
    // The „?" is the text node right after the chip's box (the kit's
    // SmartSuggestion span, or PostcodeCity's sentence words).
    const all = [
      ...root.querySelectorAll<HTMLElement>(
        ".smart-sugg-prompt, .pc-words, .pc-q",
      ),
    ];
    const q = all.find((e) => e.textContent?.trim().startsWith("?"))!;
    const lead =
      all.find((e) => /\p{L}/u.test(e.textContent ?? "") && e !== q) ?? null;
    const part = chip.querySelector(".smart-chip-part") ?? chip;
    return {
      lead: lead ? { ...glyph(lead), right: textRect(lead).right } : null,
      chip: {
        ...glyph(part),
        left: chip.getBoundingClientRect().left,
        right: chip.getBoundingClientRect().right,
      },
      q: { ...glyph(q), left: textRect(q).left },
    };
  });
}

function expectOneSentence(g: Glyphs) {
  expect(g.q.size, "the „?“ is the chip's size").toBe(g.chip.size);
  if (g.lead)
    expect(g.lead.size, "the lead is the chip's size").toBe(g.chip.size);
  // Same size and font: equal content boxes, so equal bottoms = one baseline.
  expect(
    Math.abs(g.q.bottom - g.chip.bottom),
    "the „?“ on the chip's baseline",
  ).toBeLessThanOrEqual(0.5);
  if (g.lead)
    expect(
      Math.abs(g.lead.bottom - g.chip.bottom),
      "the lead on the chip's baseline",
    ).toBeLessThanOrEqual(0.5);
}

test("EmailField: „Meintest du [chip]?“ is one sentence on one baseline", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-emailfield--playground"), {
    waitUntil: "load",
  });
  const input = page.locator("[data-slot='smart-input']").first();
  await input.click();
  await page.keyboard.type("julia.berger@gmial.con", { delay: 20 });
  await page.keyboard.press("Tab");
  const line = "[data-smart-line]:has(.smart-sugg[data-kind='correction'])";
  await expect(page.locator(line)).toBeVisible();
  await page.waitForTimeout(300);
  const g = await measure(page, line);
  expectOneSentence(g);
  const before = g.chip.left - g.lead!.right;
  const after = g.q.left - g.chip.right;
  expect(after, "a word's space before the „?“").toBeGreaterThanOrEqual(3);
  expect(Math.abs(before - after), `${before} | ${after}`).toBeLessThanOrEqual(
    0.75,
  );
});

test("PostcodeCity: „Meintest du [München]?“ is one sentence on one baseline", async ({
  page,
}) => {
  await page.goto(storyUrl("components-fields-postcodecity--playground"), {
    waitUntil: "load",
  });
  await page.locator("input[id$='-city']").first().click();
  await page.keyboard.type("Hamburg", { delay: 20 });
  await page.locator("input[id$='-postcode']").first().click();
  await page.keyboard.type("80331", { delay: 20 });
  const line = "[data-smart-line]:has(.pc-sentence)";
  await expect(page.locator(line)).toContainText("München?");
  await page.waitForTimeout(300);
  const g = await measure(page, line);
  expectOneSentence(g);
  // The „?" touches the pill: its glyph box starts at most a hair past it.
  expect(
    g.q.left - g.chip.right,
    "the „?“ touches the pill",
  ).toBeLessThanOrEqual(1);
});

test("DateField: the days it asks about stand on the baseline of the question", async ({
  page,
}) => {
  await page.goto(
    storyUrl("components-fields-datefield-engine--weekday-enter"),
    {
      waitUntil: "load",
    },
  );
  const row = page.locator(".date-choices").filter({ visible: true }).first();
  await expect(row.locator(".smart-chip").first()).toBeVisible();
  const [lead, day] = await row.evaluate((el) =>
    [el.querySelector("span")!, el.querySelector(".smart-chip-part")!].map(
      (part) => {
        const range = document.createRange();
        range.selectNodeContents(part);
        return {
          size: getComputedStyle(part).fontSize,
          bottom: range.getBoundingClientRect().bottom,
        };
      },
    ),
  );
  expect(lead!.size, "the question is the day's size").toBe(day!.size);
  expect(Math.abs(lead!.bottom - day!.bottom)).toBeLessThanOrEqual(0.5);
});
