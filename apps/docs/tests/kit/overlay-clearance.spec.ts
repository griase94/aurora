/**
 * Sticky surfaces and what they cover.
 *
 * - Focus Not Obscured (WCAG 2.4.11): tabbing down a long form inside a
 *   Dialog or a Sheet, the focused field must never sit under the sticky
 *   footer. A footer pinned inside its scroller gives it
 *   `scroll-padding-bottom` (edges.ts scrollEdge); a footer after its
 *   scroller covers nothing. This measures the result, the focused rect
 *   against the footer rect, not the class.
 * - The close X of a tall docked dialog stays in its corner while the body
 *   scrolls (sticky anchor).
 * - StickyActionBar `desktop="inset"`: raised over the rows that run under it
 *   at 1440, and its count clears the frame by the bar's own 1rem gutter.
 *   `desktop="static"` at 1440 is a toolbar row: no lift, no glass.
 * - A scroll region that grows without a scroll (a child added) raises the
 *   footer's edge at once.
 *
 * Runs in the desktop `chromium` project with its own viewports.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function story(page: Page, id: string) {
  await page.goto(storyUrl(id), {
    waitUntil: "load",
  });
  await page.locator("#storybook-root").waitFor();
}

/** Two frames: a focus scroll or a scrollTop write has been laid out. */
async function frames(page: Page) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(null))),
      ),
  );
}

/** The surface's entrance has finished (no running animation on it). */
async function settled(page: Page, sel: string) {
  await page.locator(sel).first().waitFor();
  await page.waitForFunction(
    (sel) =>
      document
        .querySelector(sel)!
        .getAnimations({ subtree: true })
        .every((a) => a.playState !== "running"),
    sel,
  );
}

/** Insert `n` labelled inputs before `beforeSel` inside `rootSel`. */
async function inject(page: Page, rootSel: string, beforeSel: string, n = 14) {
  await page.evaluate(
    ({ rootSel, beforeSel, n }) => {
      const root = document.querySelector(rootSel)!;
      // An empty selector appends to the root.
      const before = beforeSel ? root.querySelector(beforeSel)! : null;
      for (let i = 0; i < n; i++) {
        const label = document.createElement("label");
        label.style.display = "flex";
        label.style.flexDirection = "column";
        label.textContent = `Feld ${i + 1}`;
        const input = document.createElement("input");
        input.setAttribute("data-probe", String(i));
        input.style.height = "40px";
        label.append(input);
        if (before) before.parentElement!.insertBefore(label, before);
        else root.append(label);
      }
    },
    { rootSel, beforeSel, n },
  );
}

/** Tab through every probe; return the probes the footer covered at all. */
async function coveredProbes(page: Page, footerSel: string) {
  const hidden: string[] = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    await frames(page);
    const hit = await page.evaluate((footerSel) => {
      const el = document.activeElement as HTMLElement | null;
      if (!el?.hasAttribute("data-probe")) return null;
      const f = document.querySelector(footerSel)!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const overlap = Math.max(
        0,
        Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top),
      );
      return { probe: el.getAttribute("data-probe")!, overlap };
    }, footerSel);
    if (hit && hit.overlap > 0.5)
      hidden.push(`f${hit.probe}: ${hit.overlap}px`);
  }
  return hidden;
}

for (const width of [390, 1440]) {
  test(`Dialog at ${width}: a field reached with Tab never sits under the footer`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await story(page, "components-overlays-dialog--playground");
    await page.getByRole("button", { name: "Create customer" }).click();
    const content = page.locator('[data-slot="dialog-content"]');
    await settled(page, '[data-slot="dialog-content"]');
    await inject(
      page,
      '[data-slot="dialog-content"]',
      '[data-slot="dialog-footer"]',
    );
    await page.locator('[data-probe="0"]').focus();
    expect(await coveredProbes(page, '[data-slot="dialog-footer"]')).toEqual(
      [],
    );
    const padding = await content.evaluate(
      (el) => getComputedStyle(el).scrollPaddingBottom,
    );
    expect(Number.parseFloat(padding)).toBeGreaterThan(40);
  });

  test(`Sheet at ${width}: a field reached with Tab never sits under the footer`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await story(page, "components-overlays-sheet--playground");
    await page.getByRole("button", { name: "Filter" }).click();
    await settled(page, '[data-slot="sheet-content"]');
    await inject(page, "[data-scroll-region]", "");
    // The probes go after the region's last field, so tab from there.
    await page.locator("#sheet-pg-to").focus();
    expect(await coveredProbes(page, '[data-slot="sheet-footer"]')).toEqual([]);
  });
}

test("a tall docked dialog keeps its close X in the corner while the body scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await story(page, "components-overlays-dialog--playground");
  await page.getByRole("button", { name: "Create customer" }).click();
  const content = page.locator('[data-slot="dialog-content"]');
  await settled(page, '[data-slot="dialog-content"]');
  await inject(
    page,
    '[data-slot="dialog-content"]',
    '[data-slot="dialog-footer"]',
    20,
  );
  const before = await page
    .locator('[data-overlay-close="dialog"]')
    .boundingBox();
  await content.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await frames(page);
  const after = await page
    .locator('[data-overlay-close="dialog"]')
    .boundingBox();
  const box = (await content.boundingBox())!;
  expect(after, "the X is still on screen").not.toBeNull();
  expect(Math.abs(after!.y - before!.y)).toBeLessThan(1);
  expect(after!.y).toBeGreaterThanOrEqual(box.y);
  // Nothing moved the header: it still starts at the content's padding.
  await content.evaluate((el) => (el.scrollTop = 0));
  const title = (await page
    .locator('[data-slot="dialog-title"]')
    .boundingBox())!;
  expect(title.y - box.y).toBeLessThan(26);
});

test("StickyActionBar inset at 1440: raised over the rows, count clears the frame by 1rem", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await story(page, "components-page-frames-stickyactionbar--playground");
  const bar = page.locator('[data-slot="sticky-action-bar"]').first();
  await expect(bar).toHaveAttribute("data-scrolled", "");
  const gutter = await bar.evaluate((el) => {
    const count = el
      .querySelector('[data-slot="sticky-action-bar-note"]')!
      .getBoundingClientRect();
    return count.left - el.getBoundingClientRect().left;
  });
  expect(gutter).toBeGreaterThanOrEqual(16);
});

test("StickyActionBar static at 1440 is a toolbar row: no lift, no glass", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await story(page, "components-page-frames-stickyactionbar--states");
  const bar = page.locator(
    '[data-slot="sticky-action-bar"][data-desktop="static"]',
  );
  await expect(bar).toHaveCount(1);
  const look = await bar.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      position: cs.position,
      scrolled: el.hasAttribute("data-scrolled"),
      shadow: cs.boxShadow,
      ground: cs.backgroundColor,
      isolation: cs.isolation,
    };
  });
  expect(look.position).toBe("static");
  expect(look.scrolled).toBe(false);
  // A menu opened inside it is not held under what follows.
  expect(look.isolation).toBe("auto");
  // No painted layer: Tailwind composes its shadow stack from transparent
  // layers, so every layer must be fully transparent (or none at all).
  const layers =
    look.shadow === "none" ? [] : look.shadow.split(/,(?![^(]*\))/);
  for (const l of layers) expect(l.trim()).toMatch(/^rgba\(0, 0, 0, 0\)/);
  // The ground is the specimen's own toolbar row (`md:bg-card`), never the
  // bar's glass.
  expect(look.ground).toBe("rgb(255, 255, 255)");
});

test("a Sheet footer raises its edge when the region grows without a scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await story(page, "components-overlays-sheet--playground");
  await page.getByRole("button", { name: "Filter" }).click();
  await settled(page, '[data-slot="sheet-content"]');
  const footer = page.locator('[data-slot="sheet-footer"]');
  // At the end of the region the edge lies flat.
  await page.evaluate(() => {
    const r = document.querySelector<HTMLElement>("[data-scroll-region]")!;
    r.scrollTop = r.scrollHeight;
  });
  await expect(footer).not.toHaveAttribute("data-scrolled", "");
  // Content arrives below without a scroll: the edge rises at once.
  await page.evaluate(() => {
    const tall = document.createElement("div");
    // min-height: the region is a flex column, which would shrink a bare
    // height back to fit.
    tall.style.minHeight = "1200px";
    document.querySelector("[data-scroll-region]")!.append(tall);
  });
  await expect(footer).toHaveAttribute("data-scrolled", "");
});

// An Abbrechen wrapped in Dialog.Close carries bits-ui's
// data-slot="dialog-close", and the docked ground keyed on data-slot=button
// missed it in six app dialogs. The kit now keys on [data-button-size].
test("docked at 390, an Abbrechen wrapped in Dialog.Close rests on the neutral ink well", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await story(page, "foundations-overlay-motion--dialog-curves");
  await page.getByRole("button", { name: "Öffnen" }).first().click();
  const cancel = page
    .locator('[data-slot="dialog-footer"]')
    .first()
    .getByRole("button", { name: "Abbrechen" });
  await cancel.waitFor();
  await settled(page, '[data-slot="dialog-content"]');
  const m = await cancel.evaluate((el) => {
    const probe = document.createElement("div");
    probe.style.background =
      "color-mix(in oklab, var(--color-ink-900) 6%, transparent)";
    document.body.append(probe);
    const well = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return {
      slot: el.getAttribute("data-slot"),
      ground: getComputedStyle(el).backgroundColor,
      well,
    };
  });
  expect(m.slot, "bits-ui renamed the slot").toBe("dialog-close");
  expect(m.ground).toBe(m.well);
});
