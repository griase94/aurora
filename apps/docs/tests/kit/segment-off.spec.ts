/**
 * What only a layout can tell about a segmented control that is off: the lock
 * stands where the word has room for it and gives way where it has not, a
 * control with nothing to choose loses its well, and two lines keep clear of
 * the focus ring.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const OFF = "components-choice-segmentedcontrol--off";

async function open(page: Page, story: string) {
  await page.goto(storyUrl(story), { waitUntil: "load" });
  await page.locator('[data-indicator="ready"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** The well and the chip of the first control of a specimen. */
const look = (page: Page, specimen: string) =>
  page
    .getByTestId(`off-${specimen}`)
    .locator('[data-slot="segmented-control"]')
    .first()
    .evaluate((track) => {
      const chip = getComputedStyle(
        track.querySelector('[data-slot="segment-indicator"]')!,
      );
      const probe = document.createElement("span");
      probe.style.cssText =
        "background: var(--card); color: var(--au-disabled-fill)";
      track.append(probe);
      const role = getComputedStyle(probe);
      const out = {
        well:
          getComputedStyle(track).backgroundColor === "rgba(0, 0, 0, 0)"
            ? "none"
            : "filled",
        chip:
          chip.backgroundColor === role.backgroundColor
            ? "card"
            : chip.backgroundColor === role.color
              ? "off"
              : chip.backgroundColor,
      };
      probe.remove();
      return out;
    });

/** The lines a label takes, with its lock and without, and whether that lock is there, or the one in the corner. */
const lines = (segment: Locator) =>
  segment.evaluate((button) => {
    const range = document.createRange();
    range.selectNodeContents(
      button.querySelector('[data-slot="segment-label"]')!,
    );
    const count = () =>
      new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    const lock = button.querySelector<SVGElement>(
      '[data-slot="segment-lock"]',
    )!;
    const out = {
      lock: lock.getBoundingClientRect().width > 0,
      corner:
        button
          .querySelector('[data-slot="segment-lock-corner"]')!
          .getBoundingClientRect().width > 0,
      withLock: count(),
      without: 0,
    };
    lock.style.display = "none";
    out.without = count();
    lock.style.display = "";
    return out;
  });

test("the lock stands where the word has room beside it, and never costs the word its line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await open(page, OFF);
  const one = page.getByTestId("off-one");
  const seen: string[] = [];
  // The specimen decides the width of a segment, not the window.
  for (const width of [200, 240, 280, 336, 420, 560, 720]) {
    await one.evaluate((el, w) => {
      el.parentElement!.style.width = `${w}px`;
    }, width);
    for (const name of ["Vereinskonto", "Vierteljährlich"]) {
      const found = await lines(one.getByRole("radio", { name }));
      expect(found.withLock, `${name} at ${width}`).toBe(found.without);
      expect(found.corner, `${name} at ${width}`).toBe(!found.lock);
      seen.push(`${name} ${width} ${found.lock}`);
    }
  }
  expect(seen).toContain("Vereinskonto 200 false");
  expect(seen).toContain("Vereinskonto 336 true");
  expect(seen).toContain("Vierteljährlich 336 false");
  expect(seen).toContain("Vierteljährlich 720 true");
});

test("a control as wide as its words does not shrink for the lock", async ({
  page,
}) => {
  await open(page, OFF);
  const widths = await page
    .getByTestId("off-one")
    .locator('[data-slot="segmented-control"]')
    .first()
    .evaluate((track) => {
      track.parentElement!.style.width = "max-content";
      const width = () => track.getBoundingClientRect().width;
      const out = { withLock: width(), without: 0 };
      track.querySelector<SVGElement>(
        '[data-slot="segment-lock"]',
      )!.style.display = "none";
      out.without = width();
      return out;
    });
  expect(widths.withLock).toBeGreaterThanOrEqual(widths.without);
});

test("with nothing to choose the well is gone and the chip lies on the ground of off", async ({
  page,
}) => {
  await open(page, OFF);
  expect(await look(page, "one")).toEqual({ well: "filled", chip: "card" });
  expect(await look(page, "all")).toEqual({ well: "none", chip: "off" });
  expect(await look(page, "fieldset")).toEqual({ well: "none", chip: "off" });
});

test("two lines in a stretched segment keep clear of the focus ring", async ({
  page,
}) => {
  await open(page, OFF);
  const segment = page
    .getByTestId("off-one")
    .getByRole("radio", { name: "Vierteljährlich" });
  await page.getByTestId("off-one").evaluate((el) => {
    el.parentElement!.style.width = "280px";
  });
  expect((await lines(segment)).withLock).toBe(2);
  const rooms = await segment.evaluate((button) => {
    const box = button.getBoundingClientRect();
    const label = button
      .querySelector('[data-slot="segment-label"]')!
      .getBoundingClientRect();
    return [label.top - box.top, box.bottom - label.bottom].map(Math.round);
  });
  // The ring is 2px, drawn inside the edge.
  for (const room of rooms) expect(room).toBeGreaterThanOrEqual(5);
});

test("one line does not grow a compact row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await open(page, OFF);
  const height = await page
    .getByTestId("off-one")
    .locator('[data-slot="segmented-control"]')
    .first()
    .evaluate((track) => {
      track.parentElement!.dataset.controlScope = "row";
      track.parentElement!.dataset.auroraDensity = "compact";
      const row = document.createElement("div");
      row.style.height = "var(--au-control-h-row)";
      track.append(row);
      const wanted = row.getBoundingClientRect().height;
      row.remove();
      return [track.getBoundingClientRect().height, wanted].map(Math.round);
    });
  expect(height[1]).toBe(32);
  expect(height[0]).toBe(height[1]);
});

test("the chip takes its shadow from its part of the page, not from the root", async ({
  page,
}) => {
  const shadow = () =>
    page
      .getByTestId("off-one")
      .locator('[data-slot="segment-indicator"]')
      .first()
      .evaluate((chip) => getComputedStyle(chip).boxShadow);
  const mode = (on: string, value: string) =>
    page.evaluate(
      ([selector, mode]) => {
        const el = document.querySelector<HTMLElement>(selector!)!;
        el.classList.remove("dark");
        el.setAttribute("data-aurora-brand", "aurora");
        el.setAttribute("data-aurora-mode", mode!);
      },
      [on, value],
    );
  await open(page, OFF);
  await mode("html", "light");
  const light = await shadow();
  await mode("html", "dark");
  const dark = await shadow();
  expect(dark).not.toBe(light);
  await mode('[data-testid="off-one"]', "light");
  expect(await shadow()).toBe(light);
  await mode("html", "light");
  await mode('[data-testid="off-one"]', "dark");
  expect(await shadow()).toBe(dark);
});
