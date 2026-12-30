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

/** How far the mark stays inside its tab, by look. */
const INSET: Record<Look, number> = { underline: 8, soft: 4, segmented: 0 };

/**
 * How far the mark is off its place inside the active tab, the worse side in
 * px. The mark is measured in whole pixels (offsetLeft, offsetWidth) and a
 * tab's edges lie between them, so less than 1 is on its place.
 */
const markOff = (page: Page, look: Look) =>
  page.locator(PAGE).evaluate((scene, inset) => {
    const mark = scene
      .querySelector('[data-slot$="indicator"]')!
      .getBoundingClientRect();
    const tab = scene
      .querySelector('[role="tab"][aria-selected="true"]')!
      .getBoundingClientRect();
    return Math.max(
      Math.abs(mark.left - tab.left - inset),
      Math.abs(tab.right - mark.right - inset),
    );
  }, INSET[look]);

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
      await expect
        .poll(() => markOff(page, look), { message: look })
        .toBeLessThan(1);
      // So narrow that the strip overflows and rests on its active tab again.
      await page.setViewportSize({ width: 360, height: 900 });
      await expect
        .poll(() => markOff(page, look), { message: `${look}, resized` })
        .toBeLessThan(1);
    }
  });

  test("the mark covers the active tab right to left", async ({ page }) => {
    for (const look of ["underline", "soft", "segmented"] as const) {
      await open(page, RTL, look);
      await expect
        .poll(() => markOff(page, look), { message: look })
        .toBeLessThan(1);
    }
  });
});

for (const width of [390, 1440])
  test(`the first label (soft: the first shape) stands on the title's edge at ${width}, in both directions`, async ({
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
            const soft = scene.querySelector(
              '[role="tablist"][data-variant="soft"]',
            );
            const label = soft
              ? soft
                  .querySelector('[data-slot$="indicator"]')!
                  .getBoundingClientRect()
              : text(scene.querySelector('[role="tab"] > span:first-child')!);
            return getComputedStyle(scene).direction === "rtl"
              ? Math.abs(title.right - label.right)
              : Math.abs(title.left - label.left);
          });
        await expect
          .poll(off, { message: `${look}, ${story}` })
          .toBeLessThanOrEqual(0.5);
      }
  });

test.describe("under a finger", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("a short first label keeps its place (soft: the middle of its shape), a caller's bleed reaches the screen's edge", async ({
    page,
  }) => {
    for (const look of ["underline", "soft"] as const) {
      await open(page, LTR, look);
      // The first tab active: the strip rests at its start.
      await page.locator(PAGE).getByRole("tab").first().click();
      await expect
        .poll(() =>
          page
            .locator(`${PAGE} [role="tablist"]`)
            .evaluate((strip) => strip.scrollLeft),
        )
        .toBe(0);
      const seen = await page.locator(PAGE).evaluate((scene) => {
        const first = scene.querySelector<HTMLElement>('[role="tab"]')!;
        const label = first.querySelector<HTMLElement>("span:first-child")!;
        const edge = () => {
          const range = document.createRange();
          range.selectNodeContents(label);
          return range.getBoundingClientRect().left;
        };
        const before = edge();
        const word = document.createTextNode("I");
        const text = document
          .createTreeWalker(label, NodeFilter.SHOW_TEXT)
          .nextNode()!;
        text.parentNode!.replaceChild(word, text);
        if (label.dataset["label"]) label.dataset["label"] = "I";
        const short = edge();
        // How far the word is off the middle of its tab, and so of its shape.
        const range = document.createRange();
        range.selectNodeContents(label);
        const at = range.getBoundingClientRect();
        const box = first.getBoundingClientRect();
        const off = at.left + at.width / 2 - (box.left + box.width / 2);
        const frame = first.closest<HTMLElement>('[data-slot="tabs"]')!;
        const column = frame.getBoundingClientRect();
        frame.classList.add("-mx-4", "px-4");
        const bled = frame.getBoundingClientRect();
        return {
          width: first.getBoundingClientRect().width,
          moved: Math.abs(short - before),
          off: Math.abs(off),
          reach: [column.left - bled.left, bled.right - column.right],
          kept: Math.abs(edge() - short),
        };
      });
      expect(seen.width, look).toBeGreaterThanOrEqual(44);
      if (look === "soft")
        expect(seen.off, "soft, a short label").toBeLessThanOrEqual(1);
      else expect(seen.moved, "a short label").toBeLessThanOrEqual(1);
      expect(seen.reach, `${look}, -mx-4 px-4`).toEqual([16, 16]);
      expect(seen.kept, `${look}, -mx-4 px-4`).toBeLessThanOrEqual(0.5);
    }
  });
});

for (const [dir, story] of [
  ["ltr", LTR],
  ["rtl", RTL],
] as const)
  test(`soft, ${dir}: a label keeps 12 px to both ends of its area, 10 px after a count`, async ({
    page,
  }) => {
    await open(page, story, "soft");
    const ends = await page.locator(PAGE).evaluate((scene) =>
      [...scene.querySelectorAll('[role="tab"]')].map((tab) => {
        const area = tab.getBoundingClientRect();
        const parts = [...tab.children].filter(
          (el) => el.getAttribute("aria-hidden") !== "true",
        );
        const seen = parts
          .filter((el) => !el.classList.contains("sr-only"))
          .map((el) => el.getBoundingClientRect());
        // The area stands 4 px inside its tab.
        const left = Math.min(...seen.map((box) => box.left)) - area.left - 4;
        const right =
          area.right - 4 - Math.max(...seen.map((box) => box.right));
        const rtl = getComputedStyle(tab).direction === "rtl";
        return {
          counted: seen.length > 1,
          rtl,
          start: rtl ? right : left,
          end: rtl ? left : right,
        };
      }),
    );
    expect(ends.some((e) => e.counted)).toBe(true);
    expect(ends.some((e) => !e.counted)).toBe(true);
    for (const { counted, rtl, start, end } of ends) {
      expect(rtl).toBe(dir === "rtl");
      expect(start).toBeCloseTo(12, 0);
      expect(end).toBeCloseTo(counted ? 10 : 12, 0);
    }
  });

test("the hairline is the underline's, and not in a pinned head", async ({
  page,
}) => {
  for (const look of ["underline", "soft"] as const) {
    await open(page, LTR, look);
    const lines = await page.evaluate(() =>
      ["page", "pinned"].map((scene) => {
        const frame = document
          .querySelector(`[data-scene="${scene}"] [role="tablist"]`)!
          .closest('[data-slot="tabs"]')!;
        return parseFloat(getComputedStyle(frame).borderBottomWidth);
      }),
    );
    expect(lines[0], `${look} on a page`).toBe(look === "underline" ? 1 : 0);
    expect(lines[1], `${look} in a pinned head`).toBe(0);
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

test("the rule of a focused tab stands inside the ring, and on the edge again after it", async ({
  page,
}) => {
  await open(page, LTR, "underline");
  const room = () =>
    page.locator(PAGE).evaluate((scene) => {
      const strip = scene.querySelector('[role="tablist"]')!;
      const rule = strip.querySelector('[data-slot="tab-indicator"]')!;
      return Math.round(
        strip.getBoundingClientRect().bottom -
          rule.getBoundingClientRect().bottom,
      );
    });
  expect(await room()).toBe(0);
  const active = page.locator(`${PAGE} [role="tab"][aria-selected="true"]`);
  await active.focus();
  // A focus set by a script shows its ring once a key was used.
  await page.keyboard.press("Shift");
  await expect.poll(room).toBe(4);
  await active.blur();
  await expect.poll(room).toBe(0);
});
