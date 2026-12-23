/**
 * Pinned bars and what they stand on (styles/surfaces-chrome.css): a bar on a
 * page with a gradient is that gradient, at every width and wherever the bar
 * starts, so it cannot be seen at rest and its fade is no stripe; what runs
 * beneath it stays covered up to its edge; and of two bars that touch only the
 * lower one fades.
 * What every pinned surface owes (opaque, no blur) is in pinned-regions.spec.ts.
 */
import { expect, test, type Page } from "@playwright/test";
import { apart, column, rows } from "./_helpers/pixels";
import { storyUrl } from "./_helpers/story-url";

const GRADIENT = "foundations-pinned-regions--gradient";
const STACK = "foundations-pinned-regions--stack";

/**
 * A fade draws the page's colour over itself, half transparent. On x86 the
 * browser's raster rounds both halves up (Skia's `div255`: `(v + 255) / 256`),
 * so nearly every pixel of a dark fade comes out one level lighter; on ARM it
 * rounds exactly. Measured as below, the mean of the worst row: 1.01 on x86
 * (Dark, the head at 1440 and 3440 px), 0.08 at most on ARM (0 at 1440 and
 * 3440 px). One level cannot be seen; a fade that is a level off by itself
 * comes to nearly 2 on x86 and is red.
 */
const FADE_ROUNDING = 1.5;

const bar = (page: Page, name: string) =>
  page.locator(`[data-bar="${name}"]`).first();

/** Scrolled to the middle: content runs under the head and the foot. */
async function openGradient(page: Page, theme: "Light" | "Dark") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(storyUrl(GRADIENT, theme), { waitUntil: "load" });
  await page.locator("[data-scroller]").evaluate((el) => (el.scrollTop = 300));
  await expect(bar(page, "head")).toHaveAttribute("data-stuck", "");
  await expect(bar(page, "foot")).toHaveAttribute("data-scrolled", "");
}

const hide = (page: Page, selector: string, hidden = true) =>
  page.evaluate(
    ([sel, off]) => {
      for (const el of document.querySelectorAll<HTMLElement>(sel))
        el.style.visibility = off ? "hidden" : "";
    },
    [selector, hidden] as const,
  );

for (const [width, height] of [
  [390, 844],
  [1440, 900],
  [3440, 1440],
] as const) {
  for (const theme of ["Light", "Dark"] as const) {
    test(`${theme}, ${width} px: a bar and its fade are the page's own gradient`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openGradient(page, theme);
      await hide(page, "[data-rows]");
      const head = (await bar(page, "head").boundingBox())!;
      const foot = (await bar(page, "foot").boundingBox())!;
      // Clear of the title at the start and of the button at the end.
      const x = head.x + head.width * 0.35;
      const across = Math.round(head.width * 0.2);
      const look = async () => [
        await rows(page, x, head.y, across, head.height + 28),
        await rows(page, x, foot.y - 28, across, foot.height + 28),
      ];
      const withBars = await look();
      await hide(page, "[data-bar]");
      const bare = await look();
      for (const [i, seen] of withBars.entries()) {
        const off = seen.map((row, y) => apart([row], [bare[i]![y]!]));
        const fades = (y: number) =>
          i ? y < 28 : y >= Math.floor(head.height);
        for (const [part, most] of [
          ["bar", 1],
          ["fade", FADE_ROUNDING],
        ] as const) {
          const worst = Math.max(
            ...off.filter((_, y) => fades(y) === (part === "fade")),
          );
          // Soft: a red run names every part that is off, not only the first.
          expect
            .soft(
              worst,
              `the ${i ? "foot" : "head"}'s ${part}, row ${off.indexOf(worst)} of ${off.length}`,
            )
            .toBeLessThanOrEqual(most);
        }
      }
    });
  }
}

test("on a phone a bar further in says how far, down and across, and is the page's gradient there", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGradient(page, "Light");
  await hide(page, "[data-rows]");
  await bar(page, "head").evaluate((el) => {
    el.style.top = "200px";
    el.style.setProperty("--au-pinned-offset", "200px");
    el.style.marginLeft = "80px";
    el.style.setProperty("--au-pinned-offset-x", "80px");
  });
  await bar(page, "foot").evaluate((el) => {
    el.style.bottom = "200px";
    el.style.setProperty("--au-pinned-offset", "200px");
    el.style.marginLeft = "80px";
    el.style.setProperty("--au-pinned-offset-x", "80px");
  });
  const head = (await bar(page, "head").boundingBox())!;
  const foot = (await bar(page, "foot").boundingBox())!;
  expect([head.x, head.y]).toEqual([80, 200]);
  const x = head.x + head.width * 0.45;
  const across = Math.round(head.width * 0.1);
  const look = async () => [
    await rows(page, x, head.y, across, head.height + 28),
    await rows(page, x, foot.y - 28, across, foot.height + 28),
  ];
  const withBars = await look();
  await hide(page, "[data-bar]");
  const bare = await look();
  for (const [i, seen] of withBars.entries())
    expect(apart(seen, bare[i]!)).toBeLessThanOrEqual(1);
});

test("nothing that runs under a bar shows, up to its very edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGradient(page, "Light");
  // A height between two pixels, as large text or a zoomed page has it.
  await bar(page, "head").evaluate((el) => (el.style.height = "56.4px"));
  const head = (await bar(page, "head").boundingBox())!;
  const x = head.x + head.width * 0.6;
  const under = () => column(page, x, head.y, 56);
  const withRows = await under();
  await hide(page, "[data-rows]");
  expect(apart(await under(), withRows)).toBeLessThanOrEqual(1);
  // The rows are there to be covered: below the fade they show.
  const below = () => column(page, x, head.y + 90, 60);
  const empty = await below();
  await hide(page, "[data-rows]", false);
  expect(apart(await below(), empty)).toBeGreaterThan(4);
});

test("a bar drops its fade while a head is stuck right under it", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(storyUrl(STACK), { waitUntil: "load" });
  const fade = (name: string) =>
    bar(page, name).evaluate((el) => getComputedStyle(el, "::after").opacity);
  await page.locator("[data-scroller]").evaluate((el) => (el.scrollTop = 200));
  await expect(bar(page, "month")).toHaveAttribute("data-stuck", "");
  await expect.poll(() => fade("month")).toBe("1");
  await expect.poll(() => fade("title")).toBe("0");
  // Without the mark the bar above knows nothing of it.
  await bar(page, "month").evaluate((el) =>
    el.removeAttribute("data-pinned-under"),
  );
  await expect.poll(() => fade("title")).toBe("1");
});
