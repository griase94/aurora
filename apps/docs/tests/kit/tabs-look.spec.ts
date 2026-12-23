/**
 * The looks of Tabs where only a layout can tell: nothing moves when the
 * active tab changes, the first label stands on the title's edge, and the
 * travelling mark covers the active tab after a resize and right to left.
 *
 * The specimen is the "Looks compared" story, one look at a time, so its
 * strip has the width of the window.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const LTR = "components-choice-tabs--looks-compared";
const RTL = "components-choice-tabs--looks-compared-rtl";

type Look = "underline" | "soft" | "segmented";
const PAGE = '[data-scene="page"]';

async function open(page: Page, story: string, look: Look) {
  await page.goto(`${storyUrl(story)}&args=variant:${look}`, {
    waitUntil: "load",
  });
  await page
    .locator(
      `${PAGE} [data-variant="${look}"][role="tablist"][data-indicator="ready"]`,
    )
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** The mark's distance to the active tab at each side: start and end in px. */
const markInset = (page: Page) =>
  page.locator(PAGE).evaluate((scene) => {
    const mark = scene
      .querySelector('[data-slot$="indicator"]')!
      .getBoundingClientRect();
    const tab = scene
      .querySelector('[role="tab"][aria-selected="true"]')!
      .getBoundingClientRect();
    return [
      Math.round(mark.left - tab.left),
      Math.round(tab.right - mark.right),
    ];
  });

/** How far the mark stays inside its tab, by look. */
const INSET: Record<Look, number> = { underline: 8, soft: 4, segmented: 0 };

test.describe("at 1440", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const look of ["underline", "soft", "segmented"] as const)
    test(`${look}: a change of the active tab moves no tab, no label box and not the row`, async ({
      page,
    }) => {
      await open(page, LTR, look);
      const scene = page.locator(PAGE);
      const boxes = () =>
        scene.evaluate((root) => {
          const strip = root.querySelector('[role="tablist"]')!;
          const parts = [
            strip.parentElement!,
            ...strip.querySelectorAll('[role="tab"]'),
            ...strip.querySelectorAll('[role="tab"] > span:first-child'),
          ];
          return parts.map((el) => {
            const r = el.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height].map(
              (n) => Math.round(n * 10) / 10,
            );
          });
        });
      const tabs = scene.getByRole("tab");
      const count = await tabs.count();
      expect(count).toBe(5);
      const before = await boxes();
      for (let i = 0; i < count; i++) {
        await tabs.nth(i).click();
        await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
        // A pressed tab grows back to its size on the press transition.
        await expect.poll(boxes, { message: `tab ${i}` }).toEqual(before);
      }
    });

  test("the mark covers the active tab, also after a resize", async ({
    page,
  }) => {
    for (const look of ["underline", "soft", "segmented"] as const) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page, LTR, look);
      const expected = [INSET[look], INSET[look]];
      await expect
        .poll(() => markInset(page), { message: look })
        .toEqual(expected);
      await page.setViewportSize({ width: 700, height: 900 });
      await expect
        .poll(() => markInset(page), { message: `${look}, resized` })
        .toEqual(expected);
    }
  });

  test("the mark covers the active tab right to left", async ({ page }) => {
    for (const look of ["underline", "soft", "segmented"] as const) {
      await open(page, RTL, look);
      await expect
        .poll(() => markInset(page), { message: look })
        .toEqual([INSET[look], INSET[look]]);
    }
  });
});

for (const width of [390, 1440])
  test(`the first label stands on the title's edge at ${width}, in both directions`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const look of ["underline", "soft"] as const)
      for (const story of [LTR, RTL]) {
        await open(page, story, look);
        // The first tab active: the strip rests at its start.
        await page.locator(PAGE).getByRole("tab").first().click();
        const off = () =>
          page.locator(PAGE).evaluate((scene) => {
            const text = (el: Element) => {
              const range = document.createRange();
              range.selectNodeContents(el);
              return range.getBoundingClientRect();
            };
            const title = text(scene.querySelector("h2")!);
            const label = text(
              scene.querySelector('[role="tab"] > span:first-child')!,
            );
            return getComputedStyle(scene).direction === "rtl"
              ? Math.abs(title.right - label.right)
              : Math.abs(title.left - label.left);
          });
        await expect
          .poll(off, { message: `${look}, ${story}` })
          .toBeLessThanOrEqual(0.5);
      }
  });

test("in a pinned head the strip draws no line", async ({ page }) => {
  for (const look of ["underline", "soft"] as const) {
    await open(page, LTR, look);
    const lines = await page.evaluate(() =>
      ["page", "pinned"].map((scene) => {
        const frame = document.querySelector(
          `[data-scene="${scene}"] [role="tablist"]`,
        )!.parentElement!;
        return parseFloat(
          getComputedStyle(frame, "::before").borderBottomWidth,
        );
      }),
    );
    expect(lines[0], `${look} on a page`).toBe(1);
    expect(lines[1] || 0, `${look} in a pinned head`).toBe(0);
  }
});

test("forced colours: the active soft tab wears the Highlight pair, and the travelling shape hides", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, LTR, "soft");
  const seen = await page.locator(PAGE).evaluate((scene) => {
    const probe = document.createElement("span");
    probe.style.cssText =
      "forced-color-adjust: none; color: HighlightText; background: Highlight";
    scene.append(probe);
    const system = getComputedStyle(probe);
    const tab = scene.querySelector('[role="tab"][aria-selected="true"]')!;
    const own = getComputedStyle(
      tab.querySelector('span[aria-hidden="true"]')!,
    );
    const out = {
      ink: getComputedStyle(tab).color === system.color,
      fill: own.backgroundColor === system.backgroundColor,
      shown: own.opacity,
      travelling: getComputedStyle(
        scene.querySelector('[data-slot="tab-indicator"]')!,
      ).display,
    };
    probe.remove();
    return out;
  });
  expect(seen).toEqual({
    ink: true,
    fill: true,
    shown: "1",
    travelling: "none",
  });
});
