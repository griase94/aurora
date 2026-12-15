/**
 * Reduced motion keeps the fade and drops the travel, measured in the browser.
 *
 * An earlier version shipped a reduce rule that matched `.animate-in` while the
 * kit writes the variant class `data-open:animate-in`, so under reduce a
 * dropdown still zoomed from 95 % and slid 8px: a string test pinned the dead
 * selector and stayed green. This opens a real menu under reducedMotion and
 * reads how the surface transitions (the anchored menus moved from
 * tw-animate keyframes onto the OVERLAY_ANCHORED transitions).
 *
 * Each test sets the emulation it measures with page.emulateMedia, both ways.
 * The suite's own default is reduce too (apps/docs/playwright.kit.config.ts sets it
 * under `contextOptions`; the `use.reducedMotion` key it had before is no
 * Playwright Test option and never reached the page, app#779): the last test
 * holds that default.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-overlays-rowactionsmenu--playground";

/** Open the menu and read how its surface transitions (OVERLAY_ANCHORED). */
async function openAndProbe(page: import("@playwright/test").Page) {
  await page.goto(storyUrl(STORY), {
    waitUntil: "load",
  });
  await page.locator('[data-slot="row-actions-trigger"]').first().click();
  const content = page.locator('[data-slot="row-actions-content"]').first();
  await expect(content).toBeVisible();
  return content.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      className: el.className,
      property: cs.transitionProperty,
      from: cs.getPropertyValue("--overlay-anchored-from").trim(),
      scale: cs.scale,
    };
  });
}

test("an anchored menu opens without zoom under reduced motion", async ({
  page,
}) => {
  // Precondition: without reduce the menu DOES scale out of its trigger, so
  // the assertions below prove what reduce changes.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const moving = await openAndProbe(page);
  expect(moving.className).toMatch(/overlay-anchored/);
  expect(moving.property).toContain("scale");
  expect(Number(moving.from)).toBeCloseTo(0.97, 5);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await openAndProbe(page);
  // The fade stays, the scale goes: opacity is the only transitioned property
  // and the surface rests at full size.
  expect(still.property).toBe("opacity");
  expect(still.scale).toBe("none");
});

test("a spinner breathes instead of turning under reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(storyUrl(STORY), {
    waitUntil: "load",
  });
  const name = await page.evaluate(() => {
    const el = document.createElement("span");
    el.className = "animate-spin";
    document.body.append(el);
    return getComputedStyle(el).animationName;
  });
  expect(name).toBe("au-reduce-breathe");
});

test("the segment indicator swaps instead of sliding under reduced motion", async ({
  page,
}) => {
  // The selected chip slides on `translate` and width; under
  // reduce the transition is dropped, so a new pick lands at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(storyUrl("components-choice-segmentedcontrol--playground"), {
    waitUntil: "load",
  });
  const indicator = page.locator('[data-slot="segment-indicator"]').first();
  await expect(indicator).toBeAttached();
  // `motion-reduce:transition-none` drops the transitioned properties; the
  // duration token stays declared, so the property list is what to read.
  const still = await indicator.evaluate(
    (el) => getComputedStyle(el).transitionProperty,
  );
  expect(still).toBe("none");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const moving = await indicator.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { property: cs.transitionProperty, duration: cs.transitionDuration };
  });
  expect(moving.property).toContain("translate");
  expect(moving.duration.split(",").some((d) => Number.parseFloat(d) > 0)).toBe(
    true,
  );
});

test("a pressed Button does not shrink under reduced motion", async ({
  page,
}) => {
  // press-scale lives inside a no-preference block; a plain reduce branch
  // lost on specificity and left the 0.98 scale.
  const pressedScale = async () => {
    await page.goto(storyUrl("components-actions-button--playground"), {
      waitUntil: "load",
    });
    const btn = page.locator('[data-slot="button"]').first();
    await btn.hover();
    await page.mouse.down();
    await page.waitForTimeout(200);
    const scale = await btn.evaluate((el) => getComputedStyle(el).scale);
    await page.mouse.up();
    return scale;
  };
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await pressedScale()).toBe("0.98");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await pressedScale()).toBe("none");
});

test("every kit test runs with prefers-reduced-motion: reduce by default (app#779)", async ({
  page,
}) => {
  await page.setContent("<p>motion</p>");
  expect(
    await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
  ).toBe(true);
});

test("a nested dialog's parent steps back by brightness only under reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(storyUrl("components-overlays-dialog--nested"), {
    waitUntil: "load",
  });
  await page.getByRole("button", { name: "Edit customer" }).click();
  await page.getByRole("button", { name: "Delete customer…" }).click();
  const parent = page.locator('[data-slot="dialog-content"]').first();
  await expect(parent).toHaveAttribute("data-nested-open", "");
  const behind = await parent.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { property: cs.transitionProperty, scale: cs.scale };
  });
  // No travel: the step-back keeps no scale, and only opacity and filter move.
  expect(behind.scale).toBe("none");
  expect(behind.property).toBe("opacity, filter");
});
