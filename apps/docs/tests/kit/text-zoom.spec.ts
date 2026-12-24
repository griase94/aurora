/**
 * Text at 200 % (WCAG 1.4.4 / 1.4.10) on the confirm surfaces.
 *
 * The audit doubled the root font size on patterns-confirm--typed at 390: the
 * CTA ran 440px of text through a 308px button, the title slid under the
 * close button and the subtitle broke mid-word. Every button must now hold its
 * label (it wraps between words and grows), and the dialog's title, subtitle
 * and consequence must fit their column, at 390 and at 320.
 *
 * Runs in the desktop `chromium` project with its own viewports.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORIES = [
  "patterns-confirm--typed",
  "components-overlays-confirmdialog--states",
  "components-actions-button--long-labels",
  // Round 2 audit (1.4.4 / 1.4.10): the small actions and the bars.
  "components-page-frames-stickyactionbar--playground",
  "components-page-frames-formfooter--states",
  "components-actions-quietaction--elements-link-button-decorative",
  "components-actions-drilllink--forms",
  "components-overlays-sheet--states",
  // The Handbuch specimens and the anatomy frames, where buttons once broke a
  // letter per line.
  "components-actions-button--states",
  "components-actions-button--press-and-done",
  "components-actions-chevronslide--matrix",
  "foundations-overlay-motion--dialog-curves",
  "foundations-overlay-motion--sheet",
  "foundations-overlay-motion--bottom-sheet-curves",
  "components-overlays-popover--states",
  "patterns-confirm--undo-instead",
  "components-overlays-dialog--anatomy",
  "components-overlays-confirmdialog--anatomy",
  "components-overlays-sheet--anatomy",
];

/**
 * The Anatomy legend (the lead's Anatomy.svelte) keeps its selectors on one
 * line, so these pages scroll sideways at 200 % text; the lane checks its
 * own specimen in them (buttons, title, surface), not the page.
 */
const LEGEND_PAGES = new Set([
  "components-overlays-dialog--anatomy",
  "components-overlays-confirmdialog--anatomy",
  "components-overlays-sheet--anatomy",
]);

for (const width of [390, 320]) {
  for (const id of STORIES) {
    test(`${id} holds 200 % text at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(storyUrl(id), {
        waitUntil: "load",
      });
      await page.waitForSelector("#storybook-root > *");
      // The app's own language: the specimens are German, and hyphenation
      // (lang="de" in app.html) is part of how a long compound wraps. The
      // Storybook iframe says "en".
      await page.evaluate(() => (document.documentElement.lang = "de"));
      await page.addStyleTag({
        content: "html { font-size: 200% !important; }",
      });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const overflow = await page.evaluate(() => {
        const out: string[] = [];
        const sel =
          '[data-slot="button"], [data-slot="dialog-title"], [data-slot="dialog-description"], [data-testid="confirm-dialog-subtitle"]';
        for (const el of document.querySelectorAll<HTMLElement>(sel)) {
          const r = el.getBoundingClientRect();
          if (r.width === 0) continue;
          if (el.scrollWidth > el.clientWidth + 1)
            out.push(
              `${el.getAttribute("data-slot") ?? el.getAttribute("data-testid")} „${el.textContent?.trim().slice(0, 40)}“ ${el.scrollWidth} > ${el.clientWidth}`,
            );
        }
        // Nothing may reach past the dialog's own box.
        for (const d of document.querySelectorAll<HTMLElement>(
          '[data-slot="dialog-content"]',
        )) {
          if (d.scrollWidth > d.clientWidth + 1)
            out.push(`dialog-content ${d.scrollWidth} > ${d.clientWidth}`);
        }
        return out;
      });
      expect(overflow, `${id} at ${width}, 200 % text`).toEqual([]);
      // Nothing scrolls the page sideways, and nothing pokes out of a fixed
      // bar (which cannot scroll): every button and link ends inside it.
      const page_ = await page.evaluate((legend) => {
        const out: string[] = [];
        const d = document.documentElement;
        if (!legend && d.scrollWidth > d.clientWidth + 1)
          out.push(`page ${d.scrollWidth} > ${d.clientWidth}`);
        for (const bar of document.querySelectorAll<HTMLElement>(
          '[data-slot="sticky-action-bar"]',
        )) {
          const b = bar.getBoundingClientRect();
          if (b.width === 0) continue;
          for (const el of bar.querySelectorAll<HTMLElement>("button, a")) {
            const r = el.getBoundingClientRect();
            if (r.right > b.right + 1 || r.left < b.left - 1)
              out.push(
                `bar child „${el.textContent?.trim().slice(0, 30)}“ ${Math.round(r.left)}–${Math.round(r.right)} outside ${Math.round(b.left)}–${Math.round(b.right)}`,
              );
          }
        }
        return out;
      }, LEGEND_PAGES.has(id));
      expect(page_, `${id} at ${width}, 200 % text: reflow`).toEqual([]);
      // A button wraps between words, never a letter or two per line: a
      // 0 basis plus `overflow-wrap: anywhere` once kept a row from wrapping
      // and broke „Freigeben“ into F/r/ei/g/e/b/e/n.
      const shredded = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>('[data-slot="button"]'),
        ].flatMap((b) => {
          if (b.getBoundingClientRect().width === 0) return [];
          const tops = new Set<number>();
          let chars = 0;
          const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const t = n.textContent?.trim() ?? "";
            if (
              !t ||
              n.parentElement?.closest(
                '[aria-hidden="true"], .sr-only, .invisible',
              )
            )
              continue;
            chars += t.replace(/\s/g, "").length;
            const r = document.createRange();
            r.selectNodeContents(n);
            for (const x of r.getClientRects())
              if (x.width > 0) tops.add(Math.round(x.top));
          }
          const lines = tops.size;
          return lines >= 2 && chars / lines < 4
            ? [
                `„${b.textContent?.trim().slice(0, 30)}“ ${chars} letters on ${lines} lines`,
              ]
            : [];
        }),
      );
      // At 390 (a phone with large text). At 320 the story frames inside the
      // canvas are narrower than any phone, so only overflow is measured.
      if (width === 390)
        expect(shredded, `${id} at ${width}, 200 % text: words`).toEqual([]);
    });
  }
}

// Round 2 regression: `overflow-wrap: anywhere` let a table cell shrink every
// md and cta Button to one letter per line. At normal text size every one of
// them is a single line in the variant matrix, at 390 too.
for (const width of [390, 1440]) {
  test(`every md and cta Button in the variant matrix is one line at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(storyUrl("components-actions-button--all-variants"), {
      waitUntil: "load",
    });
    await page.waitForSelector('[data-slot="button"]');
    await page.evaluate(() => document.fonts.ready);
    const tall = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-slot="button"]')]
        .filter((b) =>
          ["md", "cta"].includes(b.getAttribute("data-button-size") ?? ""),
        )
        .map((b) => ({
          h: b.getBoundingClientRect().height,
          min: Number.parseFloat(getComputedStyle(b).minHeight),
          t: b.textContent?.trim(),
        }))
        .filter((b) => b.h > b.min + 1)
        .map((b) => `${b.t} ${b.h}px > ${b.min}px`),
    );
    expect(tall).toEqual([]);
  });
}

// The States grid pushed the page to 804px at the iPad
// portrait width; every mandated width up to lg, normal text.
for (const width of [768, 1024]) {
  test(`Button States fits ${width} without a sideways scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1024 });
    await page.goto(storyUrl("components-actions-button--states"), {
      waitUntil: "load",
    });
    await page.waitForSelector('[data-slot="button"]');
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w).toBeLessThanOrEqual(width);
  });
}

// FormFooter's warn triangle was squeezed to 10.6px whenever
// its message wrapped. At 390 both severities' icons keep 16 x 16.
test("FormFooter error icons keep 16 x 16 at 390", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl("components-page-frames-formfooter--states"), {
    waitUntil: "load",
  });
  await page.waitForSelector("[data-severity] svg");
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll<SVGElement>("[data-severity] svg")].map(
      (s) => {
        const r = s.getBoundingClientRect();
        return `${Math.round(r.width)}x${Math.round(r.height)}`;
      },
    ),
  );
  expect(sizes.length).toBeGreaterThanOrEqual(2);
  for (const s of sizes) expect(s).toBe("16x16");
});

// A wrapped label left its icon 66px away at the far edge.
// The lines then hugged the start edge (21px in, 137px of slack at the
// end) while the sibling buttons centred. A wrapped label with an icon is
// one centred line flow: the icon leads the first line, the group centres.
test("a wrapped Button label centres as one group, its icon beside the first line, at 390", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl("components-actions-button--long-labels"), {
    waitUntil: "load",
  });
  const button = page
    .locator('[data-slot="button"]')
    .filter({ hasText: "Zuwendungsbestätigung" });
  await button.waitFor();
  await expect(button).toHaveAttribute("data-wrapped", "lead");
  const m = await button.evaluate((b) => {
    const box = b.getBoundingClientRect();
    const icon = b.querySelector("svg")!.getBoundingClientRect();
    const rects: DOMRect[] = [];
    const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent?.trim()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      rects.push(...[...r.getClientRects()].filter((x) => x.width > 0));
    }
    const first = rects[0]!;
    const left = Math.min(icon.left, ...rects.map((r) => r.left));
    const right = Math.max(icon.right, ...rects.map((r) => r.right));
    return {
      lines: new Set(rects.map((r) => Math.round(r.top))).size,
      gap: first.left - icon.right,
      startInset: left - box.left,
      endInset: box.right - right,
      iconMid: icon.top + icon.height / 2,
      lineMid: first.top + first.height / 2,
    };
  });
  expect(m.lines, "the label wraps in this specimen").toBeGreaterThan(1);
  expect(m.gap, "the icon sits beside the first line").toBeLessThanOrEqual(10);
  expect(m.gap).toBeGreaterThanOrEqual(4);
  expect(
    Math.abs(m.startInset - m.endInset),
    JSON.stringify(m),
  ).toBeLessThanOrEqual(8);
  expect(
    Math.abs(m.iconMid - m.lineMid),
    "icon centred on the first line",
  ).toBeLessThanOrEqual(1.5);
});

// The initial focus scrolled an overflowing dialog to its end,
// the title above the fold. openAtTop puts it back once focus has landed.
test("a ConfirmDialog that overflows opens at its top at 320 and 200 % text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(storyUrl("components-overlays-confirmdialog--playground"), {
    waitUntil: "load",
  });
  await page.waitForSelector("#storybook-root > *");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("button", { name: "Delete invoice…" }).click();
  const dialog = page.getByTestId("confirm-dialog");
  await dialog.waitFor();
  await page.waitForFunction(() =>
    document
      .querySelector('[data-testid="confirm-dialog"]')!
      .getAnimations({ subtree: true })
      .every((a) => a.playState !== "running"),
  );
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(null))),
      ),
  );
  const m = await dialog.evaluate((el) => ({
    overflow: el.scrollHeight - el.clientHeight,
    scrollTop: el.scrollTop,
    titleTop: el
      .querySelector('[data-slot="dialog-title"]')!
      .getBoundingClientRect().top,
    focusInside: el.contains(document.activeElement),
  }));
  expect(m.overflow, "the dialog overflows in this setup").toBeGreaterThan(0);
  expect(m.focusInside, "initial focus still moved into the dialog").toBe(true);
  expect(m.scrollTop, JSON.stringify(m)).toBe(0);
  expect(m.titleTop).toBeGreaterThanOrEqual(0);
});

/**
 * PostcodeCity under 200 % text: a phone
 * at 320 CSS px with doubled text gives the row about 160 px. The sentence's
 * tail (chip, „?", ×) elides its chip instead of pushing the × past the
 * edge, and a lone chip keeps its × on its own row.
 */
for (const [ort, plz, what] of [
  ["Hamburg", "60311", "a one-town offer"],
  ["Pelzerhaken", "23730", "a lone „Orte zeigen“ chip"],
] as const) {
  test(`PostcodeCity at 160 px: ${what} keeps its × inside the row`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 160, height: 900 });
    await page.goto(storyUrl("components-fields-postcodecity--playground"), {
      waitUntil: "load",
    });
    await page.locator("input[id$='-city']").first().click();
    await page.keyboard.type(ort, { delay: 20 });
    await page.locator("input[id$='-postcode']").first().click();
    await page.keyboard.type(plz, { delay: 30 });
    const x = page.locator(".pc-line-row .pc-dismiss").first();
    await expect(x).toBeVisible();
    const m = await page.evaluate(() => {
      const row = document
        .querySelector(".pc-line-row")!
        .getBoundingClientRect();
      const dismiss = document
        .querySelector(".pc-line-row .pc-dismiss")!
        .getBoundingClientRect();
      const chips = [...document.querySelectorAll(".pc-line-row .smart-chip")];
      const last = chips.at(-1)!.getBoundingClientRect();
      return {
        scroll:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        inside:
          dismiss.right <= row.right + 0.5 && dismiss.left >= row.left - 0.5,
        withChip:
          Math.abs(
            dismiss.top + dismiss.height / 2 - (last.top + last.height / 2),
          ) < 4,
      };
    });
    expect(m).toEqual({ scroll: 0, inside: true, withChip: true });
  });
}

/**
 * The email's question chip at 200 % text under a finger (WCAG 1.4.4): the whole offered address stays readable (the chip
 * wraps on a row of its own at the floor) and the chip never runs over its
 * „?" or past the line.
 */
for (const width of [390, 320]) {
  for (const typed of [
    "julia.berger@gmial.con",
    "jürgen.müller@uni-tuebingen.de",
  ]) {
    test(`the email chip for ${typed} keeps its address whole at 200 % text, ${width}`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
        hasTouch: true,
      });
      const page = await ctx.newPage();
      await page.goto(storyUrl("components-fields-emailfield--playground"), {
        waitUntil: "load",
      });
      await page.addStyleTag({
        content: "html { font-size: 200% !important; }",
      });
      await page.locator("[data-slot=smart-input]").first().click();
      await page.keyboard.type(typed, { delay: 20 });
      const chip = page.locator(
        ".smart-line-cell:not([inert]) [data-smart-chip]:not(.smart-chip-x)",
      );
      await expect(chip).toBeVisible();
      await page.waitForTimeout(600);
      const r = await chip.evaluate((el) => {
        const line = el.closest("[data-smart-line]")!.getBoundingClientRect();
        const c = el.getBoundingClientRect();
        const q = el
          .parentElement!.querySelector(".smart-sugg-prompt")
          ?.getBoundingClientRect();
        const cut = [...el.querySelectorAll<HTMLElement>("*")].some(
          (p) => p.scrollWidth > p.clientWidth + 1,
        );
        // The „?" tucks a sixteenth of a rem onto the pill's edge on purpose
        // (SmartSuggestion's --smart-q-kern), so its box may start that far
        // inside the chip's box; any more would print over the chip.
        const kern =
          parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
        return {
          inside: c.left >= line.left - 1 && c.right <= line.right + 1,
          clear: !q || q.left >= c.right - kern - 1 || q.top >= c.bottom - 1,
          cut,
          text: el.textContent?.replace(/\s+/g, "") ?? "",
        };
      });
      expect(r.inside && r.clear && !r.cut, JSON.stringify(r)).toBe(true);
      // A middle „…" in the local part is the chip's own fit; the changed
      // letters and the whole domain always show.
      expect(r.text).toMatch(/@(gmail\.com|uni-tuebingen\.de)$/);
      await ctx.close();
    });
  }
}

test("a date shows whole at 200 % text in a card on a phone, in both engines", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl("components-fields-datefield--engines"), {
    waitUntil: "load",
  });
  await page.waitForSelector('[data-slot="field-group"]');
  await page.addStyleTag({
    // A field in a card's inset, twice, on a phone 390 px wide.
    content: `html { font-size: 200% !important; }
      [data-slot="field-group"] { width: 262px !important; }`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const dates = await page
    .locator('[data-slot="field-group"] input:not([type="hidden"])')
    .evaluateAll((inputs) =>
      (inputs as HTMLInputElement[])
        .filter((input) => /\d{4}$/.test(input.value))
        .map((input) => ({
          value: input.value,
          text: input.scrollWidth,
          room: input.clientWidth,
        })),
    );
  expect(dates.length).toBeGreaterThan(1);
  for (const d of dates)
    expect(d.text, JSON.stringify(d)).toBeLessThanOrEqual(d.room);
});

test("a select keeps its chevron's size at 200 % text and ends a long choice in an ellipsis", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(storyUrl("components-fields-select--states"), {
    waitUntil: "load",
  });
  await page.waitForSelector("select[data-slot]");
  await page.addStyleTag({
    content: "html { font-size: 200% !important; }",
  });
  await page.evaluate(() => document.fonts.ready);
  const selects = await page
    .locator("select[data-slot]:not([data-readonly])")
    .evaluateAll((all) =>
      all.map((select) => {
        const chevron = select.parentElement!.querySelector(":scope > svg")!;
        const style = getComputedStyle(select);
        return {
          invalid: select.getAttribute("aria-invalid") === "true",
          chevron: chevron.getBoundingClientRect().width,
          // The room kept behind the choice, the alert icon's not counted.
          room: parseFloat(style.paddingInlineEnd),
          cut: style.textOverflow,
        };
      }),
    );
  expect(selects.length).toBeGreaterThan(1);
  for (const s of selects) {
    expect(s.chevron, JSON.stringify(s)).toBeCloseTo(16, 0);
    expect(s.cut).toBe("ellipsis");
    if (!s.invalid) expect(s.room).toBeCloseTo(36, 0);
  }
});
