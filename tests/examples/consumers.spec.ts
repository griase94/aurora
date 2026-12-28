/**
 * The three consumers against each other, and the hostile consumer's
 * layer contract.
 *
 * The SvelteKit fixture is the reference: Aurora's own theme on an app that
 * adds nothing. The hostile consumer must compute the same look for every
 * kit element, its legacy base and component CSS notwithstanding (the kit
 * fence, aurora.base after `base`); the plain Vite fixture the same shape
 * under its own brand, which must reach the Button's fill. The hostile
 * consumer's own utilities win on a kit component, a documented state
 * still beats them, and an unlayered rule beats even the state
 * (packages/svelte/src/lib/styles/layers.ts).
 *
 * These run once, in the hostile project (playwright.examples.config.ts),
 * against all three previews.
 */
import { expect, test, type Page } from "@playwright/test";
import { fixtureUrl } from "./fixtures";
import { kitLook, LOOK, openDialog, openFixture, SHAPE, styleOf } from "./look";

/** Every kit element of the specimens and of the open Dialog. */
async function lookOf(page: Page, url: string, props: readonly string[]) {
  await openFixture(page, url);
  const specimens = await kitLook(page, "[data-specimens]", props);
  await openDialog(page);
  const dialog = await kitLook(page, '[data-specimen="dialog"]', props);
  return { ...specimens, ...dialog };
}

test("the hostile consumer computes the reference look for every kit element", async ({
  browser,
}) => {
  const a = await browser.newPage();
  const b = await browser.newPage();
  const reference = await lookOf(a, fixtureUrl("sveltekit"), LOOK);
  const hostile = await lookOf(b, fixtureUrl("hostile"), LOOK);
  // The same specimens, so the same elements in the same order.
  expect(Object.keys(hostile)).toEqual(Object.keys(reference));
  expect(Object.keys(reference).length).toBeGreaterThan(20);
  const diffs: string[] = [];
  for (const [el, look] of Object.entries(reference))
    for (const [prop, value] of Object.entries(look))
      if (hostile[el]![prop] !== value)
        diffs.push(`${el} ${prop}: ${value} → ${hostile[el]![prop]}`);
  expect(diffs).toEqual([]);
  await a.close();
  await b.close();
});

test("a consumer's own brand keeps the kit's shape and reaches its fill", async ({
  browser,
}) => {
  const a = await browser.newPage();
  const b = await browser.newPage();
  const reference = await lookOf(a, fixtureUrl("sveltekit"), SHAPE);
  const branded = await lookOf(b, fixtureUrl("vite"), SHAPE);
  expect(branded).toEqual(reference);
  // The brand reaches the primary Button (examples/vite/src/brand.css).
  await openFixture(a, fixtureUrl("sveltekit"));
  await openFixture(b, fixtureUrl("vite"));
  const fill = (p: Page) =>
    styleOf(p, '[data-specimen="button"]', ["background-image"]);
  const [aurora, demo] = [await fill(a), await fill(b)];
  expect(aurora["background-image"]).toContain("rgb(214, 17, 111)");
  expect(demo["background-image"]).toContain("rgb(51, 80, 196)");
  await a.close();
  await b.close();
});

test.describe("the hostile consumer's own CSS on kit components", () => {
  test.beforeEach(async ({ page }) => {
    await openFixture(page);
  });

  test("its utilities layer wins over the kit's own rules", async ({
    page,
  }) => {
    const s = await styleOf(page, '[data-specimen="consumer-utility"]', [
      "padding-left",
      "border-top-left-radius",
      "background-color",
      "background-image",
    ]);
    expect(s).toEqual({
      "padding-left": "2px",
      "border-top-left-radius": "0px",
      "background-color": "rgb(0, 100, 0)",
      "background-image": "none",
    });
  });

  test("its own Tailwind utilities win over the Button's", async ({ page }) => {
    const s = await styleOf(page, '[data-specimen="tailwind-utility"]', [
      "padding-left",
      "border-top-left-radius",
    ]);
    expect(s).toEqual({
      "padding-left": "4px",
      "border-top-left-radius": "0px",
    });
  });

  test("a documented state keeps its look under the same utility", async ({
    page,
  }) => {
    const gated = await styleOf(page, '[data-specimen="state"]', [
      "background-color",
      "background-image",
    ]);
    expect(gated["background-image"]).toBe("none");
    // --gate-ground: a hint of the primary, not the consumer's forest.
    expect(gated["background-color"]).not.toBe("rgb(0, 100, 0)");
    expect(gated["background-color"]).toMatch(/^(rgba|oklab|color)\(/);
  });

  test("an unlayered rule beats every layer", async ({ page }) => {
    const s = await styleOf(page, '[data-specimen="unlayered"]', [
      "background-color",
      "background-image",
    ]);
    expect(s).toEqual({
      "background-color": "rgb(0, 70, 160)",
      "background-image": "none",
    });
  });

  test("its Tailwind config still builds its own classes", async ({ page }) => {
    const h1 = await styleOf(page, "main > h1", ["font-family", "color"]);
    // Not the legacy base's Georgia and maroon: the config's own theme.
    expect(h1["font-family"]).toMatch(/^Palatino/);
    expect(h1["color"]).toBe("rgb(74, 20, 140)");
  });
});
