/**
 * The pill of a field's question ("Did you mean [€250.00]?"), measured on what
 * is painted:
 *
 *  - it stands clear of the frame's focus ring and never nearer to what
 *    follows: in the middle between the two where the form keeps room for it;
 *  - its figures stand in its middle, by the height of a capital;
 *  - the word before it and the mark after it are as far away;
 *  - a finger gets 44 px, none of them over the field;
 *  - the question moves nothing under the field.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl, type KitThemeGlobal } from "./_helpers/story-url";

const BESIDE = "components-fields-moneyfield--paste-beside";
const CELL = ".smart-line-cell:not([inert]) [data-slot='money-ask']";

async function ask(page: Page, paste: string, theme?: KitThemeGlobal) {
  await page.goto(storyUrl(BESIDE, theme), { waitUntil: "load" });
  const button = page.getByRole("button", { name: paste });
  await button.waitFor();
  await page.evaluate(() => document.fonts.ready);
  return async () => {
    await button.click();
    await expect(page.locator(`${CELL} .smart-chip`).first()).toBeVisible();
    // The line fades its voices one after the other.
    await page.waitForTimeout(400);
  };
}

const noteTop = (page: Page) =>
  page
    .getByLabel("Note")
    .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);

/** Everything in px; the pill is the chip's box without its clear border. */
const measure = (page: Page) =>
  page.locator(CELL).evaluate((root) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    const ink = (el: Element) => {
      const cs = getComputedStyle(el);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const range = document.createRange();
      range.selectNodeContents(el);
      const box = range.getBoundingClientRect();
      const m = ctx.measureText(el.textContent!.trim());
      const cap = ctx.measureText("H").actualBoundingBoxAscent;
      const probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0";
      el.append(probe);
      const baseline = probe.getBoundingClientRect().bottom;
      probe.remove();
      return {
        left: box.left - m.actualBoundingBoxLeft,
        right: box.right - (m.width - m.actualBoundingBoxRight),
        cap,
        baseline,
      };
    };
    const line = root.closest<HTMLElement>("[data-smart-line]")!;
    const shell = document
      .getElementById(line.dataset["smartFor"]!)!
      .closest<HTMLElement>('[data-slot="smart-shell"]')!;
    const outline = getComputedStyle(shell);
    const ring =
      parseFloat(outline.outlineWidth) + parseFloat(outline.outlineOffset);
    const frame = shell.getBoundingClientRect().bottom;
    const next = [...document.querySelectorAll("label")]
      .map((l) => l.getBoundingClientRect().top)
      .filter((top) => top > frame);
    const chips = [...root.querySelectorAll<HTMLElement>(".smart-chip")];
    return {
      ring,
      frame,
      next: Math.min(...next),
      lead: ink(root.querySelector(".money-ask-lead")!),
      mark: ink([...root.querySelectorAll(".money-ask-mark")].at(-1)!),
      pills: chips.map((chip) => {
        const box = chip.getBoundingClientRect();
        const cs = getComputedStyle(chip);
        return {
          left: box.left,
          right: box.right,
          top: box.top + parseFloat(cs.borderTopWidth),
          bottom: box.bottom - parseFloat(cs.borderBottomWidth),
          figure: ink(chip.querySelector(".smart-chip-part")!),
        };
      }),
    };
  });

test.describe("at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const theme of ["Light", "Dark"] as const)
    for (const rhythm of ["regular", "dense"])
      test(`the pill stands free and in the middle (${theme}, ${rhythm})`, async ({
        page,
      }) => {
        const paste = await ask(page, "Invoice 4711", theme);
        await page.evaluate(
          (r) =>
            document
              .querySelector(".form-rows")!
              .setAttribute("data-aurora-form-rhythm", r),
          rhythm,
        );
        await paste();
        const m = await measure(page);
        const said = JSON.stringify(m);
        const pill = m.pills[0]!;
        const { figure } = pill;

        expect(m.ring, "the focus ring is on").toBe(4);
        const above = pill.top - (m.frame + m.ring);
        const below = m.next - pill.bottom;
        expect(above, said).toBeGreaterThanOrEqual(3);
        if (rhythm === "regular")
          expect(Math.abs(above - below), said).toBeLessThanOrEqual(0.75);
        else expect(below, said).toBeGreaterThan(above);
        expect(below, said).toBeLessThanOrEqual(8);

        const middle = (pill.top + pill.bottom) / 2;
        expect(
          Math.abs(figure.baseline - figure.cap / 2 - middle),
          said,
        ).toBeLessThanOrEqual(0.75);
        for (const words of [m.lead, m.mark])
          expect(
            Math.abs(words.baseline - figure.baseline),
            said,
          ).toBeLessThanOrEqual(0.5);

        // More air at the round ends than over the figures, by about a half.
        const over = (pill.bottom - pill.top - figure.cap) / 2;
        for (const side of [
          figure.left - pill.left,
          pill.right - figure.right,
        ]) {
          expect(side / over, said).toBeGreaterThan(1.2);
          expect(side / over, said).toBeLessThan(1.8);
        }

        const before = pill.left - m.lead.right;
        const after = m.mark.left - pill.right;
        expect(before, said).toBeGreaterThan(3);
        // Linux gives the ink of a word in whole pixels.
        expect(Math.abs(before - after), said).toBeLessThanOrEqual(1);
      });

  for (const [name, rows] of [
    ["Invoice 4711", 1],
    ["48.90 of which 7.81", 2],
  ] as const)
    test(`a question with ${rows} answer(s) moves nothing under the field`, async ({
      page,
    }) => {
      const paste = await ask(page, name);
      const before = await noteTop(page);
      await paste();
      await expect(page.locator(`${CELL} .smart-chip`)).toHaveCount(rows);
      // Sixths of a pixel are the layout's own rounding.
      expect(Math.abs((await noteTop(page)) - before)).toBeLessThan(0.25);
    });
});

test.describe("under a finger", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("44 px belong to the pill, and none of them to the field", async ({
    page,
  }) => {
    const paste = await ask(page, "Invoice 4711");
    await paste();
    const hit = await page.locator(`${CELL} .smart-chip`).evaluate((chip) => {
      const line = chip.closest<HTMLElement>("[data-smart-line]")!;
      const frame = document
        .getElementById(line.dataset["smartFor"]!)!
        .closest('[data-slot="smart-shell"]')!
        .getBoundingClientRect().bottom;
      const box = chip.getBoundingClientRect();
      const x = (box.left + box.right) / 2;
      const at = (y: number) =>
        !!document.elementFromPoint(x, frame + y)?.closest(".smart-chip");
      return {
        width: box.width,
        inside: [1, 12, 24, 36, 43].map(at),
        field: [-1, -4, -8].map(at),
      };
    });
    expect(hit.width).toBeGreaterThanOrEqual(44);
    expect(hit.inside).toEqual([true, true, true, true, true]);
    expect(hit.field).toEqual([false, false, false]);
  });

  test("pills on two rows have 44 px each", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    const paste = await ask(page, "48.90 of which 7.81");
    await page.addStyleTag({
      content: "html { font-size: 150% !important; }",
    });
    await paste();
    const [first, second] = (await measure(page)).pills;
    const pitch = second!.top - first!.top;
    expect(pitch, "the question wraps").toBeGreaterThan(1);
    expect(pitch).toBeGreaterThanOrEqual(43.5);
  });
});

test("rows keep one pitch at 320 px and 200 % text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  const paste = await ask(page, "48.90 of which 7.81");
  await page.addStyleTag({
    content: "html { font-size: 200% !important; }",
  });
  await paste();
  const m = await measure(page);
  const lines = [m.lead.baseline, ...m.pills.map((p) => p.figure.baseline)];
  const steps = lines
    .slice(1)
    .map((y, i) => y - lines[i]!)
    .filter((d) => d > 1);
  expect(steps.length, JSON.stringify(m)).toBeGreaterThan(0);
  // 28 px at 100 %: a chip of 24, 2 px over it and 2 px between the rows.
  for (const step of steps) expect(Math.abs(step - 56)).toBeLessThanOrEqual(1);
  for (const p of m.pills) expect(p.right).toBeLessThanOrEqual(320);
});
