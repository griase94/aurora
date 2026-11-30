/**
 * The umlaut correction chip shows the whole ASCII address it offers. The r2
 * review measured „juergen@müller...." at 1440 and 320: each chip part was
 * one pixel short (`scrollWidth 99 > clientWidth 98`) and printed an ellipsis
 * in a chip with room to spare. A part may only cut when the chip itself is
 * squeezed (`data-squeezed` on the suggestion, set from measurement), which
 * these short addresses never are at either width.
 *
 * Runs in the desktop `chromium` project at the two widths of its own.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const TYPED = ["jürgen@müller.de", "j.österreicher@kunde-gmbh.de", "ä@x.de"];

for (const width of [1440, 320]) {
  for (const typed of TYPED) {
    test(`the umlaut chip for ${typed} prints every part whole at ${width}`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
      });
      const page = await ctx.newPage();
      await page.goto(
        `${storyUrl("components-fields-emailfield--playground")}&args=asciiOnly:!true`,
        { waitUntil: "load" },
      );
      await page.locator("#storybook-root").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const input = page.locator("[data-slot=smart-input]").first();
      await input.click();
      await page.keyboard.type(typed, { delay: 15 });
      await input.blur();
      const chip = page.locator(
        ".smart-line-cell:not([inert]) [data-smart-chip]:not(.smart-chip-x)",
      );
      await expect(chip).toBeVisible();
      await page.waitForTimeout(400);
      const r = await chip.evaluate((el) => ({
        squeezed: el.closest("[data-squeezed]") !== null,
        parts: [...el.querySelectorAll<HTMLElement>(".smart-chip-part")].map(
          (p) => ({
            text: p.textContent,
            scroll: p.scrollWidth,
            client: p.clientWidth,
          }),
        ),
        text: el.textContent?.replace(/\s+/g, "") ?? "",
      }));
      expect(r.squeezed, JSON.stringify(r)).toBe(false);
      for (const p of r.parts) {
        expect(p.scroll, JSON.stringify(p)).toBeLessThanOrEqual(p.client);
      }
      expect(r.text).not.toContain("…");
      await ctx.close();
    });
  }
}

/**
 * The cut test counted the dismiss ×, whose 44 px hit area (a coarse
 * pointer's `.hit-area::after`) reports scrollWidth 35 against 26. On every
 * touch screen the typo chip shrank to its floor and wrapped onto three rows
 * („Meintest du" / a grey bar / „?" ×). The specs above ran with a mouse.
 */
for (const width of [390, 768]) {
  test(`on a touch screen the typo chip stays one row with its „?“ and × at ${width}`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    await page.goto(storyUrl("components-fields-emailfield--playground"), {
      waitUntil: "load",
    });
    await page.locator("#storybook-root").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const input = page.locator("[data-slot=smart-input]").first();
    await input.click();
    await page.keyboard.type("rechnung@gmial.com", { delay: 15 });
    await input.blur();
    const chip = page.locator(
      ".smart-line-cell:not([inert]) [data-smart-chip]:not(.smart-chip-x)",
    );
    await expect(chip).toBeVisible();
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const row = document.querySelector<HTMLElement>(
        ".smart-line-cell:not([inert]) .smart-sugg",
      )!;
      const box = (e: Element | null) => e?.getBoundingClientRect();
      const chip = box(
        row.querySelector("[data-smart-chip]:not(.smart-chip-x)"),
      )!;
      const x = box(row.querySelector(".smart-chip-x"))!;
      return {
        h: row.getBoundingClientRect().height,
        wrapped: !!row.querySelector("[data-chip-wrap]"),
        chipH: chip.height,
        chipTop: chip.top,
        xTop: x.top,
        text: row.textContent?.replace(/\s+/g, "") ?? "",
      };
    });
    expect(r.wrapped, JSON.stringify(r)).toBe(false);
    expect(r.h, JSON.stringify(r)).toBeLessThanOrEqual(32);
    expect(Math.abs(r.chipTop - r.xTop), JSON.stringify(r)).toBeLessThanOrEqual(
      2,
    );
    expect(r.text).toContain("rechnung@gmail.com?");
    await ctx.close();
  });
}

/**
 * At 390 a 20-character umlaut address printed „juer…ue…r@web.de" with
 * 95 px of the row free: a shrink taken in one overflowing moment never came
 * back. A clean measure now steps it back. Two pixel ratios, as the review
 * saw different cuts at DPR 1 and 2.
 */
for (const dpr of [1, 2]) {
  for (const typed of ["jürgen.müller@web.de", "björn.größe@gmx.de"]) {
    test(`the umlaut chip for ${typed} prints whole at 390, DPR ${dpr}`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 900 },
        deviceScaleFactor: dpr,
      });
      const page = await ctx.newPage();
      await page.goto(
        `${storyUrl("components-fields-emailfield--playground")}&args=asciiOnly:!true`,
        { waitUntil: "load" },
      );
      await page.locator("#storybook-root").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const input = page.locator("[data-slot=smart-input]").first();
      await input.click();
      await page.keyboard.type(typed, { delay: 15 });
      await input.blur();
      const chip = page.locator(
        ".smart-line-cell:not([inert]) [data-smart-chip]:not(.smart-chip-x)",
      );
      await expect(chip).toBeVisible();
      await page.waitForTimeout(800);
      expect(
        await chip.evaluate((el) => el.textContent?.replace(/\s+/g, "") ?? ""),
      ).not.toContain("…");
      await ctx.close();
    });
  }
}
