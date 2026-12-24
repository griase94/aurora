/**
 * Where a sticky FormFooter comes to rest in a padded scroller (`stickyFooter`,
 * edges.ts restPlaceOf).
 *
 * A sticky box stops at its scroller's padding edge, so the page would scroll
 * through the padding strip below the footer. The stuck footer moves down over
 * that strip at its own height, onto the scroller's bottom edge or onto the
 * fixed bar that stands there: no empty band of footer background under its
 * buttons, nothing scrolling below it. At the end of the content it rests in
 * the flow, above the padding.
 *
 * The specimen is FormFooter's "Sticky" story: two frames whose scrollers
 * pad their bottom, one 24px with no bar, one 80px over a 56px fixed bar.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

test.use({ viewport: { width: 1024, height: 800 } });

const FOOTER_PAD = 16; // max(env(safe-area-inset-bottom), 1rem) on a desktop browser

async function measure(page: Page, frame: string, at: "mid" | "end") {
  return page.evaluate(
    async ({ frame, at }) => {
      const root = document.querySelector<HTMLElement>(
        `[data-testid="${frame}"]`,
      )!;
      const scroller = root.querySelector<HTMLElement>(
        '[data-testid="sticky-scroller"]',
      )!;
      const footer = root.querySelector<HTMLElement>(
        '[data-testid="form-footer"]',
      )!;
      const bar = root.querySelector<HTMLElement>(
        '[data-testid="sticky-tab-bar"]',
      );
      const max = scroller.scrollHeight - scroller.clientHeight;
      scroller.scrollTop = at === "mid" ? Math.round(max / 2) : max;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const s = scroller.getBoundingClientRect();
      const f = footer.getBoundingClientRect();
      return {
        scrollable: max,
        pad: parseFloat(getComputedStyle(scroller).paddingBottom),
        scrollerBottom: s.top + scroller.clientTop + scroller.clientHeight,
        footerBottom: f.bottom,
        footerHeight: f.height,
        footerPad: parseFloat(getComputedStyle(footer).paddingBottom),
        barTop: bar ? bar.getBoundingClientRect().top : null,
      };
    },
    { frame, at },
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto(storyUrl("components-page-frames-formfooter--sticky"), {
    waitUntil: "load",
  });
  await page
    .locator('[data-testid="sticky-frame-bar"] [data-testid="form-footer"]')
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
});

test("without a bar the stuck footer sits flush on the scroller's edge at its own height", async ({
  page,
}) => {
  const mid = await measure(page, "sticky-frame", "mid");
  expect(mid.scrollable).toBeGreaterThan(100);
  expect(mid.pad).toBe(24);
  expect(Math.abs(mid.footerBottom - mid.scrollerBottom)).toBeLessThanOrEqual(
    1,
  );
  expect(mid.footerPad).toBe(FOOTER_PAD);

  const end = await measure(page, "sticky-frame", "end");
  // At the end it rests in the flow, above the scroller's own spacing.
  expect(
    Math.abs(end.footerBottom - (end.scrollerBottom - end.pad)),
  ).toBeLessThanOrEqual(1);
  expect(end.footerHeight).toBeCloseTo(mid.footerHeight, 0);
});

test("over a fixed bar the stuck footer comes down onto the bar and closes the gap", async ({
  page,
}) => {
  const mid = await measure(page, "sticky-frame-bar", "mid");
  expect(mid.scrollable).toBeGreaterThan(100);
  expect(mid.pad).toBe(80);
  expect(mid.barTop).not.toBeNull();
  expect(Math.abs(mid.footerBottom - mid.barTop!)).toBeLessThanOrEqual(1);
  // It moved over the 24px of padding the 56px bar does not cover: no room of its own for them.
  expect(mid.footerPad).toBe(FOOTER_PAD);

  const end = await measure(page, "sticky-frame-bar", "end");
  expect(
    Math.abs(end.footerBottom - (end.scrollerBottom - end.pad)),
  ).toBeLessThanOrEqual(1);
  expect(end.footerHeight).toBeCloseTo(mid.footerHeight, 0);
});

test("over the software keyboard the footer stands on the keyboard, whatever the scroller pads", async ({
  page,
}) => {
  const KEYBOARD = 140;
  // What `aboveKeyboard` writes when the visual viewport shrinks.
  await page.evaluate((kb) => {
    for (const footer of document.querySelectorAll<HTMLElement>(
      '[data-testid="form-footer"]',
    )) {
      footer.style.setProperty("--kb-inset", `${kb}px`);
      footer.toggleAttribute("data-keyboard", true);
    }
  }, KEYBOARD);
  for (const frame of ["sticky-frame", "sticky-frame-bar"]) {
    const mid = await measure(page, frame, "mid");
    expect(
      Math.abs(mid.scrollerBottom - KEYBOARD - mid.footerBottom),
      frame,
    ).toBeLessThanOrEqual(1);
  }
});

test("a form further down the page finds its bar when it comes into the window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () =>
      document.head.append(
        Object.assign(document.createElement("style"), {
          textContent: '[data-testid="sticky-frame-bar"] { margin-top: 480px }',
        }),
      ),
    ),
  );
  await page.reload({ waitUntil: "load" });
  const frame = page.getByTestId("sticky-frame-bar");
  await frame.waitFor();
  const gap = () =>
    frame.evaluate((el) => {
      const box = (id: string) =>
        el.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
      return Math.round(box("sticky-tab-bar").top - box("form-footer").bottom);
    });
  // Below the window at first; the form itself is never scrolled here.
  expect((await frame.boundingBox())!.y).toBeGreaterThan(480);
  await frame.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect.poll(gap).toBe(0);
});

for (const anchoring of ["auto", "none"])
  test(`a refused submit leaves the first gap in view, scroll anchoring ${anchoring}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(storyUrl("patterns-form--long-form"), {
      waitUntil: "load",
    });
    const footer = page.locator('[data-slot="form-footer"]');
    await footer.waitFor();
    // Safari does not follow what is put in above the window.
    await page.addStyleTag({
      content: `html, body { overflow-anchor: ${anchoring} }`,
    });
    // A submit no gate holds back: the guard refuses it.
    await page.locator("form").evaluate((form: HTMLFormElement) => {
      form.requestSubmit();
    });
    const gap = page.getByLabel("IBAN");
    await expect(gap).toBeFocused();
    await expect(page.locator('[data-slot="error-summary"]')).toBeAttached();
    await expect
      .poll(async () => {
        const field = (await gap.boundingBox())!;
        return (await footer.boundingBox())!.y - (field.y + field.height);
      })
      .toBeGreaterThan(24);
  });

test("in a page that scrolls as a whole the footer sits on AppShell's bar, clear of its raised action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto(
    `${storyUrl("components-page-frames-formfooter--playground")}&args=sticky:!true`,
    { waitUntil: "load" },
  );
  const footer = page.locator('[data-slot="form-footer"]');
  await footer.waitFor();
  const at = () =>
    footer.evaluate((el) => ({
      room: innerHeight - el.getBoundingClientRect().bottom,
      pad: parseFloat(getComputedStyle(el).paddingBottom),
    }));
  // A form longer than the window.
  await footer.evaluate((el) => {
    el.before(
      Object.assign(document.createElement("div"), { style: "height: 60rem" }),
    );
  });
  await expect.poll(at).toEqual({ room: 0, pad: FOOTER_PAD });
  // What AppShell writes for a bar of 64 px whose action stands 20 px above it.
  await page.evaluate(() => {
    const root = document.documentElement.style;
    root.setProperty("--au-app-shell-inset-bottom", "84px");
    root.setProperty("--fab-overhang", "20px");
  });
  await expect.poll(at).toEqual({ room: 64, pad: FOOTER_PAD + 20 });
});
