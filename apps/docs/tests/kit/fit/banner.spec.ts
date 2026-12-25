/**
 * The robustness sweep for Banner, and what only a layout can show: one line is
 * as high as a row of controls, the words stand in the middle of the band and
 * at its edge where they should, the glyph and the cross stand on the first
 * line, a finger reaches the act, the notch is cleared once, and closing it by
 * keyboard keeps the place.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openStory } from "../_helpers/open-story";
import { fitCases, pickFitStories, runFitCase } from "./sweep";

const BANNER = "components-feedback-banner";

const stories = [
  ...new Set([
    `${BANNER}--widths`,
    `${BANNER}--long-content`,
    ...pickFitStories([BANNER]),
  ]),
];

for (const c of fitCases("banner", stories, {
  parts: ['[data-slot="banner-text"]', '[data-slot="close-button"]'],
})) {
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, ({ page }, info) => runFitCase(page, info, c));
  });
}

const slot = (within: Page | Locator, name: string) =>
  within.locator(`[data-slot="${name}"]`);
const box = async (at: Locator) => (await at.boundingBox())!;
/** The first line of the words, as it is drawn. */
const firstLine = (at: Locator) =>
  at.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { x, y, width, height } = range.getClientRects()[0]!;
    return { x, y, width, height };
  });
const middle = (r: { y: number; height: number }) => r.y + r.height / 2;

test("one line is as high as a row of controls, whatever the variant", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${BANNER}--variants`);
  const heights = await slot(page, "banner").evaluateAll((all) =>
    all.map((el) => el.getBoundingClientRect().height),
  );
  expect(heights.length).toBeGreaterThan(0);
  for (const height of heights) expect(Math.abs(height - 40)).toBeLessThan(0.6);
});

test("auto: one line in the middle, two lines at the start edge, and never under the cross", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${BANNER}--align`);
  const one = page.getByRole("region", { name: "One line, auto" });
  const band = await box(one);
  const icon = await slot(one, "banner-icon").count();
  expect(icon).toBe(0);
  const words = await box(slot(one, "banner-words"));
  expect(
    Math.abs(words.x + words.width / 2 - (band.x + band.width / 2)),
  ).toBeLessThan(1);

  // Two lines, in a band narrower than the measure.
  await page.setViewportSize({ width: 720, height: 900 });
  const two = page.getByRole("region", { name: "Two lines, auto" });
  const narrow = await box(two);
  const line = await firstLine(slot(two, "banner-words"));
  expect(Math.abs(line.x - narrow.x - 24)).toBeLessThan(1);
  const text = await box(slot(two, "banner-text"));
  const cross = await box(slot(two, "close-button"));
  expect(text.x + text.width).toBeLessThanOrEqual(cross.x);
});

test("on a phone the words begin at the edge, and the act stands under them on it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openStory(page, `${BANNER}--with-action`);
  const first = slot(page, "banner").first();
  const line = await firstLine(slot(first, "banner-words"));
  const act = await box(first.getByRole("button", { name: "Go to April" }));
  expect(Math.abs(act.x - line.x)).toBeLessThan(0.6);
  expect(act.y).toBeGreaterThanOrEqual(line.y + line.height - 1);
});

test("on a wide band the act follows the words", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${BANNER}--with-action`);
  const first = slot(page, "banner").first();
  const words = await box(slot(first, "banner-words"));
  const act = await box(first.getByRole("button", { name: "Go to April" }));
  expect(Math.abs(middle(act) - middle(words))).toBeLessThan(1.5);
  const gap = act.x - (words.x + words.width);
  expect(gap).toBeGreaterThan(6);
  expect(gap).toBeLessThan(16);
});

test("glyph and cross stand on the first line of several", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openStory(page, `${BANNER}--long-content`);
  const root = slot(page, "banner");
  const line = middle(await firstLine(slot(root, "banner-words")));
  const glyph = await box(slot(root, "banner-icon").locator("svg"));
  const cross = await box(slot(root, "close-button").locator("svg"));
  expect(Math.abs(middle(glyph) - line)).toBeLessThan(1);
  expect(Math.abs(middle(cross) - line)).toBeLessThan(1);
});

test("an act is a text act, whatever Button it is", async ({ page }) => {
  await openStory(page, `${BANNER}--with-action`);
  for (const act of await slot(page, "banner-actions")
    .locator("a, button")
    .all()) {
    await expect(act).toHaveCSS("text-decoration-line", "underline");
    await expect(act).toHaveCSS("background-image", "none");
    await expect(act).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(act).toHaveCSS("padding-left", "0px");
  }
});

test("busy, disabled and gated acts read as text acts, on the tint and on the fill", async ({
  page,
}) => {
  await openStory(page, `${BANNER}--act-states`);
  for (const variant of ["tint", "solid"])
    for (const state of [
      "ready",
      "busy",
      "disabled",
      "gated",
      "disabled link",
    ]) {
      const root = page.getByRole("region", {
        name: `${variant}, ${state}`,
        exact: true,
      });
      const act = slot(root, "banner-actions").locator("a, button");
      await expect(act).toHaveCSS("background-image", "none");
      await expect(act).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(act).toHaveCSS("padding-left", "0px");
      await expect(act).toHaveCSS("border-top-width", "0px");
      await expect(act).toHaveCSS(
        "text-decoration-line",
        state === "ready" || state === "gated" ? "underline" : "none",
      );
      // The ink of the fill, of the tone, or the quieter ink of the page.
      const ink = await root.evaluate(
        (el, token) => {
          const probe = el.appendChild(document.createElement("i"));
          if (token) probe.style.color = token;
          const { color } = getComputedStyle(probe);
          probe.remove();
          return color;
        },
        variant === "solid"
          ? state.startsWith("disabled")
            ? "color-mix(in oklab, var(--_on-solid) 75%, var(--_solid))"
            : ""
          : state === "ready" || state === "busy"
            ? "var(--tone-on-tint)"
            : "var(--au-ink-2)",
      );
      await expect(act).toHaveCSS("color", ink);
    }
});

test("in forced colours the band has a line and a filled act no edge", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await openStory(page, `${BANNER}--act-states`);
  await expect(slot(page, "banner").first()).toHaveCSS(
    "border-bottom-width",
    "1px",
  );
  for (const act of await slot(page, "banner-actions").locator("button").all())
    await expect(act).toHaveCSS("border-top-width", "0px");
});

test("auto, right to left: at the right edge on a phone, in the middle of a wide band", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openStory(page, `${BANNER}--rtl`);
  const root = page.locator('[data-slot="banner"][data-align="auto"]');
  const phone = await box(root);
  const line = await box(slot(root, "banner-words"));
  expect(
    Math.abs(phone.x + phone.width - (line.x + line.width) - 16),
  ).toBeLessThan(1);
  const cross = await box(slot(root, "close-button"));
  expect(cross.x + cross.width).toBeLessThanOrEqual(line.x);

  await page.setViewportSize({ width: 1440, height: 900 });
  const band = await box(root);
  const words = await box(slot(root, "banner-words"));
  expect(
    Math.abs(words.x + words.width / 2 - (band.x + band.width / 2)),
  ).toBeLessThan(1);
});

test("the notch is cleared once: outside a shell, in its slot, and not elsewhere in it", async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: 59 },
  });
  await openStory(page, `${BANNER}--tones`);
  await expect(slot(page, "banner").first()).toHaveCSS("padding-top", "59px");

  await openStory(page, `${BANNER}--in-app-frame`);
  await expect(slot(page, "app-shell")).toHaveAttribute("data-banner", "");
  await expect(slot(page, "banner")).toHaveCSS("padding-top", "59px");
  await expect(slot(page, "app-shell-topbar")).toHaveCSS("padding-top", "0px");
  // The same band, on the page.
  const elsewhere = await slot(page, "app-shell-main").evaluate((main) => {
    const band = document.querySelector('[data-slot="banner"]')!;
    const copy = main.appendChild(band.cloneNode(true) as HTMLElement);
    const { paddingTop } = getComputedStyle(copy);
    copy.remove();
    return paddingTop;
  });
  expect(elsewhere).toBe("0px");
});

for (const reducedMotion of ["no-preference", "reduce"] as const)
  test(`the words ${reducedMotion === "reduce" ? "stand still" : "fade in"}: motion ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await openStory(page, `${BANNER}--dismiss`);
    await page.getByRole("button", { name: "Go offline" }).click();
    const name = await slot(page, "banner")
      .locator(":scope > div")
      .evaluate((row) => getComputedStyle(row).animationName);
    if (reducedMotion === "reduce") expect(name).toBe("none");
    else expect(name).toContain("banner-words-in");
  });

test("closed by keyboard, the focus is back where it was", async ({ page }) => {
  await openStory(page, `${BANNER}--dismiss`);
  const start = page.getByRole("button", { name: "Go offline" });
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(slot(page, "banner")).toBeVisible();
  await expect(start).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(slot(page, "close-button")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(slot(page, "banner")).toHaveCount(0);
  await expect(start).toBeFocused();
});

test("it is not printed", async ({ page }) => {
  await openStory(page, `${BANNER}--tones`);
  await page.emulateMedia({ media: "print" });
  await expect(slot(page, "banner").first()).toBeHidden();
});

test("a busy act keeps its words in place, its spinner behind them", async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await openStory(page, `${BANNER}--act-states`);
    const act = (state: string) =>
      slot(
        page.getByRole("region", { name: `tint, ${state}`, exact: true }),
        "banner-actions",
      ).locator("a, button");
    const words = (state: string) =>
      act(state).evaluate((el) => {
        const range = document.createRange();
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (text.nextNode())
          if (text.currentNode.textContent?.trim())
            range.selectNodeContents(text.currentNode);
        const r = range.getBoundingClientRect();
        return {
          start: r.left - el.getBoundingClientRect().left,
          end: r.right,
          left: r.left,
        };
      });
    const busy = await words("busy");
    expect(Math.abs(busy.start)).toBeLessThan(1);
    if (width === 390) {
      const ready = await words("ready");
      expect(Math.abs(busy.left - ready.left)).toBeLessThan(1);
    }
    const spinner = await box(
      slot(act("busy"), "button-spinner").locator("svg"),
    );
    expect(spinner.x).toBeGreaterThanOrEqual(busy.end);
  }
});

test("it leaves the phone form at 34rem of its own width, whatever the window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStory(page, `${BANNER}--with-action`);
  const root = slot(page, "banner").first();
  const act = slot(root, "banner-actions");
  for (const [width, display] of [
    [543, "flex"],
    [544, "inline-flex"],
  ] as const) {
    await root.evaluate((el, w) => {
      el.style.inlineSize = `${w}px`;
    }, width);
    await expect(act).toHaveCSS("display", display);
  }
});
