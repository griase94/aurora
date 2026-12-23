/**
 * The press of a Button that only the cascade decides: the tint layer on
 * `::before`, the darker step of a critical look, a popup trigger that tints
 * without moving, and reduced motion, which keeps the tint and drops the scale.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-actions-button--states-by-emphasis";

async function open(page: Page) {
  await page.goto(storyUrl(STORY), { waitUntil: "load" });
  await page.locator('[data-slot="button"]').first().waitFor();
}

const paint = (button: Locator) =>
  button.evaluate((el) => {
    const layer = getComputedStyle(el, "::before");
    return {
      content: layer.content,
      ground: layer.backgroundColor,
      scale: getComputedStyle(el).scale,
    };
  });

/** Hold the pointer on a button and read how it is painted. */
async function held(page: Page, button: Locator) {
  await button.hover();
  await page.mouse.down();
  // Longer than the press transition: the end state is what counts.
  await page.waitForTimeout(400);
  const read = await paint(button);
  await page.mouse.up();
  return read;
}

/** The first button of a look is its resting cell. */
const look = (page: Page, name: string) =>
  page.locator(`[data-slot="button"][data-look="${name}"]`).first();

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`a held Button tints and shrinks (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page);
    const scale = reducedMotion === "reduce" ? "none" : "0.98";

    const neutral = look(page, "secondary");
    expect((await paint(neutral)).content).toBe("none");
    const pressed = await held(page, neutral);
    expect(pressed.content).toBe('""');
    expect(pressed.ground).not.toBe("rgba(0, 0, 0, 0)");
    expect(pressed.scale).toBe(scale);

    // A step towards black, whatever the label's colour.
    const critical = await held(page, look(page, "critical"));
    expect(critical.ground).toMatch(/^oklch\(0 0 /);
    expect(critical.scale).toBe(scale);

    // A popup trigger tints and stays where it is.
    const popup = look(page, "ghost");
    await popup.evaluate((el) => el.setAttribute("aria-haspopup", "menu"));
    const trigger = await held(page, popup);
    expect(trigger.content).toBe('""');
    expect(trigger.ground).not.toBe("rgba(0, 0, 0, 0)");
    expect(trigger.scale).toBe("none");
  });
}
