/**
 * The choice controls as a person reads them: a chip row that goes on says so,
 * wrapped chips keep one rhythm, and a switch that is off shows its thumb.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, id: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(storyUrl(id));
  await page
    .locator("#storybook-root [data-slot], #storybook-root [role=radio]")
    .first()
    .waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
}

for (const width of [320, 390]) {
  test(`Components/Choice/FilterChips · a scrolling row shows words of the next chip at ${width}`, async ({
    page,
  }) => {
    await open(page, "components-choice-filterchips--overflow", width);
    const row = page.locator('[data-slot="filter-chips"][data-mode="single"]');
    // Every resting place a finger can leave the row at.
    const max = await row.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(max).toBeGreaterThan(0);
    for (const at of [0, 0.25, 0.5, 0.75, 1]) {
      const blank = await row.evaluate(async (el, left) => {
        el.scrollLeft = left;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const cs = getComputedStyle(el);
        const px = (name: string) => {
          const v = cs.getPropertyValue(name).trim();
          return v ? parseFloat(v) : 12;
        };
        const state = el.getAttribute("data-overflow");
        return {
          state,
          start: state === "end" ? 0 : px("--hide-start"),
          end: state === "start" ? 0 : px("--hide-end"),
        };
      }, max * at);
      expect(blank.state, `at ${at}`).not.toBeNull();
      // Blanked at the end: the fade's own transparent edge, never a chip.
      expect(blank.end, `end at ${at}`).toBeLessThanOrEqual(12);
      // At the start at most a count and the last letters before it.
      expect(blank.start, `start at ${at}`).toBeLessThanOrEqual(90);
    }
  });
}

test("Components/Choice/FilterChips · wrapped lines stand 10px apart, and an app may widen them", async ({
  page,
}) => {
  await open(page, "components-choice-filterchips--wrapped-lines", 390);
  const gaps = (name: string) =>
    page.evaluate((gap) => {
      const caps = [
        ...document.querySelectorAll(
          `[data-row-gap="${gap}"] [data-slot="filter-chip-toggle"] > span`,
        ),
      ].map((el) => el.getBoundingClientRect());
      const tops = [...new Set(caps.map((r) => Math.round(r.top)))];
      return tops.slice(1).map((top, i) => top - tops[i]! - Math.round(caps[0]!.height));
    }, name);
  const shipped = await gaps("default");
  expect(shipped.length).toBeGreaterThan(0);
  for (const gap of shipped) expect(gap).toBe(10);
  for (const gap of await gaps("0.5rem")) expect(gap).toBe(18);
});

for (const scheme of ["light", "dark"] as const) {
  test(`Components/Choice/Switch · the thumb stands out while off, ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, "components-choice-switch--states", 390);
    const ratios = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      })!;
      const lum = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      return [
        ...document.querySelectorAll(
          '[data-slot="switch"][data-state="unchecked"]:not([data-disabled]) [data-slot="switch-track"]',
        ),
      ].map((track) => {
        const [a, b] = [track, track.querySelector('[data-slot="switch-thumb"]')!]
          .map((el) => lum(getComputedStyle(el).backgroundColor))
          .sort((x, y) => y - x);
        return (a! + 0.05) / (b! + 0.05);
      });
    });
    expect(ratios.length).toBeGreaterThan(0);
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(3);
  });
}
