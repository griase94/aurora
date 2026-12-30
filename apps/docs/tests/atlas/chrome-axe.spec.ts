/**
 * Atlas's own chrome passes axe (WCAG 2.2 A and AA) in Day and Night at
 * 1440 and 390: contrast, names,
 * landmarks, focusable controls. The specimens are the kit's and are checked
 * by the Handbuch's axe specs, so every live specimen and its twins are
 * excluded here. One page of each template: Home, the wall, Status, Adopt,
 * every Foundations chapter, both patterns, and component pages of an inline,
 * a frame and a chart specimen.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { go, trackRequests } from "./_helpers/route";

const ROUTES = [
  "#/",
  "#/all",
  "#/status",
  "#/adopt",
  "#/c/button",
  "#/c/dialog",
  "#/c/stat-tile",
  "#/p/auslage-review",
  "#/p/compose-kasse",
  "#/t",
  "#/t/public-submission",
  "#/t/import",
  "#/t/index-list",
  "#/t/record-detail",
  "#/t/form-sectioned",
  "#/t/overview",
  "#/t/period-close",
  "#/t/review-queue",
  "#/t/settings",
];
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  // The reflow width: Adopt's override table once scrolled here unreachable.
  { width: 320, height: 720 },
];
const THEMES = ["day", "night"] as const;

for (const vp of VIEWPORTS)
  for (const theme of THEMES)
    test(`the chrome passes axe at ${vp.width} in ${theme}`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        viewport: vp,
        hasTouch: vp.width < 800,
      });
      const page = await ctx.newPage();
      const inflight = trackRequests(page);
      await page.goto("/#/");
      await page.waitForLoadState("networkidle");
      const chapters = await page.evaluate(() => [
        ...new Set(
          [
            ...document.querySelectorAll<HTMLAnchorElement>(
              'nav a[href^="#/f/"]',
            ),
          ].map((a) => a.getAttribute("href")!),
        ),
      ]);
      expect(chapters.length).toBeGreaterThan(3);
      const found: string[] = [];
      for (const r of [...ROUTES, ...chapters]) {
        expect(await go(page, r, theme, inflight), `${r} renders`).toBe(true);
        await page.waitForTimeout(300);
        const res = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .exclude("[data-specimen]")
          .exclude("[data-kit-theme]")
          .exclude("[data-dusk]")
          .exclude("[data-stage-canvas]")
          .analyze();
        for (const v of res.violations)
          for (const n of v.nodes.slice(0, 3))
            found.push(`${r}: ${v.id} at ${n.target.join(" ")}`);
      }
      expect(found).toEqual([]);
      await ctx.close();
    });

/**
 * Every chrome control shows a focus ring in ink, never the kit's pink
 * `--ring`. Each
 * focusable element outside the specimens is focused as the keyboard would
 * focus it; it must draw an outline or a ring shadow, and neither may be the
 * `--ring` colour.
 */
for (const theme of THEMES)
  test(`every chrome control shows an ink focus ring in ${theme}`, async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/");
    await page.waitForLoadState("networkidle");
    const bad: string[] = [];
    for (const r of ROUTES) {
      expect(await go(page, r, theme, inflight), `${r} renders`).toBe(true);
      const found = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--ring)";
        document.body.append(probe);
        const pink = getComputedStyle(probe).color;
        probe.remove();
        const out: string[] = [];
        const sel =
          'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
        for (const el of document.querySelectorAll<HTMLElement>(sel)) {
          if (
            el.closest(
              // [data-own-outline]: the dusk knob and the inspector draw
              // their own ring (behaviour.spec.ts checks their colours).
              "[data-specimen], [data-kit-theme], [data-stage-canvas], [inert], [hidden], [data-own-outline]",
            )
          )
            continue;
          const box = el.getBoundingClientRect();
          if (box.width < 1 || box.height < 1) continue;
          if (getComputedStyle(el).visibility === "hidden") continue;
          el.focus({ focusVisible: true } as FocusOptions);
          if (document.activeElement !== el) continue;
          const cs = getComputedStyle(el);
          const outline =
            cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
          const shadow = cs.boxShadow !== "none";
          const name = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}"`;
          if (!outline && !shadow) out.push(`${name}: no focus ring`);
          else if (
            (outline && cs.outlineColor === pink) ||
            (shadow && cs.boxShadow.includes(pink))
          )
            out.push(`${name}: pink focus ring`);
        }
        (document.activeElement as HTMLElement | null)?.blur();
        return out;
      });
      for (const f of new Set(found)) bad.push(`${r}: ${f}`);
    }
    expect(bad).toEqual([]);
  });

/**
 * The inverse of the chrome rule: inside a frame there is no chrome, only the
 * specimen, so a focused control there wears the kit's own --ring. The
 * chrome's ink outline once reached into every portalled overlay.
 */
test("a focused control inside a frame wears the kit's ring", async ({
  page,
}) => {
  const inflight = trackRequests(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/");
  expect(await go(page, "#/c/sheet", "day", inflight)).toBe(true);
  await page.waitForTimeout(1200);
  // A frame's overlay is a picture until "Try it here": only then can a
  // control inside it take focus.
  await page.locator("[data-frame-try-btn]").first().click();
  await page.waitForTimeout(400);
  const frame = page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("sheet"));
  expect(frame, "the sheet renders in a frame").toBeTruthy();
  const res = await frame!.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--ring)";
    document.body.append(probe);
    const ring = getComputedStyle(probe).color;
    probe.remove();
    const el = document.querySelector<HTMLElement>(
      '[data-slot="sheet-content"] button, [data-slot="sheet-content"] [role="checkbox"], [data-slot="sheet-content"] input',
    );
    if (!el) return { ring, outline: "none" };
    el.focus({ focusVisible: true } as FocusOptions);
    // A control may draw its ring on the part that shows (the filter chip's
    // pill inside its 44 px hit area), so the focused element and its
    // descendants are all read.
    const outline = [el, ...el.querySelectorAll<HTMLElement>("*")]
      .map((n) => getComputedStyle(n))
      .map(
        (cs) =>
          `${cs.outlineStyle === "none" ? "" : cs.outlineColor} ${cs.boxShadow}`,
      )
      .join(" | ");
    return { ring, outline };
  });
  expect(res.outline).toContain(res.ring);
});

/** Shift+Tab never parks focus under the sticky top bar (WCAG 2.4.11). The
 *  bar's height is read from the page (--chrome-bar-h), not restated here. */
for (const [route, width, height] of [
  ["#/c/button", 1440, 900],
  ["#/c/button", 390, 844],
  ["#/all", 1440, 900],
] as const)
  test(`focus is never hidden under the top bar on the way up: ${route} at ${width}`, async ({
    page,
  }) => {
    const inflight = trackRequests(page);
    await page.setViewportSize({ width, height });
    await page.goto("/#/");
    expect(await go(page, route, "day", inflight)).toBe(true);
    const bar = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.height = "var(--chrome-bar-h)";
      document.body.append(probe);
      const h = probe.getBoundingClientRect().height;
      probe.remove();
      return h;
    });
    expect(bar).toBeGreaterThan(40);
    await page.evaluate(() =>
      scrollTo(0, document.documentElement.scrollHeight),
    );
    await page.locator("footer a, footer button").last().focus();
    const hidden: string[] = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Shift+Tab");
      const at = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (
          !el ||
          el === document.body ||
          el.closest("header, aside, [data-specimen], iframe, [role=dialog]")
        )
          return null;
        // The skip link is fixed over the bar on purpose, above it.
        if (getComputedStyle(el).position === "fixed") return null;
        const r = el.getBoundingClientRect();
        return {
          top: r.top,
          bottom: r.bottom,
          name: (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName)
            .trim()
            .slice(0, 30),
        };
      });
      // Hidden: under the bar with nothing of it below. A region taller than
      // the screen (a props table) is in view while any of it shows.
      if (at && at.top < bar && at.bottom < bar + 24)
        hidden.push(`${at.name} at ${Math.round(at.top)}`);
    }
    expect(hidden).toEqual([]);
  });
