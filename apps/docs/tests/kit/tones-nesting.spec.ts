/**
 * Which set of status tones an element reads when scopes of mode and tones are
 * nested: only a browser knows, on the built stylesheet, where a production
 * build has lowered `light-dark()`. Expected colours come from the token list.
 */
import { expect, test, type Page } from "@playwright/test";
import { TOKENS } from "@aurora/tokens/tokens";
import { storyUrl } from "./_helpers/story-url";

type Attributes = Record<string, string>;

const critical = TOKENS.find((t) => t.name === "au-tones-critical-11")!;
const PRESETS = critical.look!.presets as Readonly<Record<string, string>>;

/** The critical text a preset declares in a mode, as a browser computes it. */
function expected(preset: "classic" | "pop", mode: "light" | "dark"): string {
  const hex = PRESETS[preset]!.match(/#[0-9a-f]{6}/g)!;
  const colour = mode === "dark" ? hex.at(-1)! : hex[0]!;
  const channels = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  return `rgb(${channels.join(", ")})`;
}

const BRAND = { "data-aurora-brand": "aurora" };
const DARK = { ...BRAND, "data-aurora-mode": "dark" };

/** Nest one element per entry and read the critical text of the innermost. */
const criticalText = (page: Page, scopes: Attributes[]) =>
  page.evaluate((chain) => {
    let parent: HTMLElement = document.body;
    let outermost: HTMLElement | undefined;
    for (const attributes of chain) {
      const element = document.createElement("div");
      for (const [name, value] of Object.entries(attributes))
        element.setAttribute(name, value);
      parent.append(element);
      outermost ??= element;
      parent = element;
    }
    parent.style.color = "var(--au-critical-text)";
    const { color } = getComputedStyle(parent);
    outermost?.remove();
    return color;
  }, scopes);

test.beforeEach(async ({ page }) => {
  await page.goto(storyUrl("foundations-theming-and-brands--tones", "Light"), {
    waitUntil: "load",
  });
  await page.locator("#storybook-root *").first().waitFor();
});

test("a Dark island in a pop scope reads pop's Dark critical text", async ({
  page,
}) => {
  expect(
    await criticalText(page, [{ ...BRAND, "data-aurora-tones": "pop" }, DARK]),
  ).toBe(expected("pop", "dark"));
});

test("classic inside pop reads classic's critical text", async ({ page }) => {
  expect(
    await criticalText(page, [
      { ...BRAND, "data-aurora-tones": "pop" },
      { "data-aurora-tones": "classic" },
    ]),
  ).toBe(expected("classic", "light"));
});

test("a Dark island with a named preset inside custom reads that preset's Dark value", async ({
  page,
}) => {
  expect(
    await criticalText(page, [
      { ...BRAND, "data-aurora-tones": "custom" },
      { ...DARK, "data-aurora-tones": "pop" },
    ]),
  ).toBe(expected("pop", "dark"));
});
