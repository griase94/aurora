/**
 * What only a layout can tell about a segmented control that is off: the lock
 * stands where the word has room for it and gives way where it has not, a
 * control with nothing to choose loses its well, and two lines keep clear of
 * the focus ring.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const OFF = "components-choice-segmentedcontrol--off";
const STATES = "components-choice-segmentedcontrol--states";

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

for (const width of [390, 1440]) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height: 1100 } });

    test("the lock stands beside a word that has the room, and never costs a word its line", async ({
      page,
    }) => {
      await open(page, OFF);
      const one = page.getByTestId("off-one");
      const two = one.getByRole("radio", { name: "Vereinskonto" });
      await expect(two.locator('[data-slot="segment-lock"]')).toBeVisible();
      const three = one.getByRole("radio", { name: "Vierteljährlich" });
      await expect(three.locator('[data-slot="segment-lock"]')).toBeHidden();
      for (const segment of [two, three]) {
        const lines = await segment
          .locator('[data-slot="segment-label"]')
          .evaluate((label) => {
            const range = document.createRange();
            range.selectNodeContents(label);
            return new Set(
              [...range.getClientRects()].map((r) => Math.round(r.top)),
            ).size;
          });
        expect(lines).toBe(1);
      }
    });
  });
}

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
  await page.setViewportSize({ width: 320, height: 900 });
  await open(page, STATES);
  const rooms = await page
    .getByRole("radio", { name: "Privat verauslagt" })
    .first()
    .evaluate((segment) => {
      const box = segment.getBoundingClientRect();
      const label = segment
        .querySelector('[data-slot="segment-label"]')!
        .getBoundingClientRect();
      return [label.top - box.top, box.bottom - label.bottom].map(Math.round);
    });
  // The ring is 2px, drawn inside the edge.
  for (const room of rooms) expect(room).toBeGreaterThanOrEqual(5);
});
