/**
 * The edge of the chosen segment, as painted: the lift draws one faint
 * hairline by itself, `edged` a second one over it, `plain` and a hook set to
 * `transparent` leave the first alone. Only the computed shadow can tell.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl, type KitThemeGlobal } from "./_helpers/story-url";

const STORY = "components-choice-segmentedcontrol--the-chosen-segment";

/** How many 1px inset rings with a visible colour the first chip has. */
async function rings(page: Page) {
  return page
    .locator('[data-slot="segment-indicator"]')
    .first()
    .evaluate((chip) => {
      const context = document.createElement("canvas").getContext("2d")!;
      const seen = (colour: string) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data[3]! > 0;
      };
      return getComputedStyle(chip)
        .boxShadow.split(/,(?![^(]*\))/)
        .map((layer) => /^(.*?) 0px 0px 0px 1px inset$/.exec(layer.trim()))
        .filter((hit) => hit !== null && seen(hit[1]!)).length;
    });
}

for (const theme of ["Light", "Dark"] satisfies KitThemeGlobal[]) {
  test(`${theme}: edged draws a second hairline, plain and the CSS recipe one`, async ({
    page,
  }) => {
    const open = async (look: string) => {
      await page.goto(`${storyUrl(STORY, theme)}&args=look:${look}`, {
        waitUntil: "load",
      });
      await page.locator('[data-indicator="ready"]').first().waitFor();
    };
    await open("plain");
    expect(await rings(page)).toBe(1);
    await open("edged");
    expect(await rings(page)).toBe(2);
    await page.addStyleTag({
      content: ":root { --segment-chip-edge: transparent; }",
    });
    expect(await rings(page)).toBe(1);
    // `plain` does not read the hook.
    await open("plain");
    await page.addStyleTag({ content: ":root { --segment-chip-edge: red; }" });
    expect(await rings(page)).toBe(1);
  });
}
