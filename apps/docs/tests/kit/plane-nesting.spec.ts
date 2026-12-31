/**
 * What a tint is mixed into when an overlay is nested with scopes of mode,
 * brand and look: only a browser knows, on the built stylesheet, where every
 * formula has been resolved on the element that declares it.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

type Attributes = Record<string, string>;

const BRAND = { "data-aurora-brand": "aurora" };
const DARK = { ...BRAND, "data-aurora-mode": "dark" };
const OVERLAY = { "data-aurora-plane": "overlay" };
const POP = { "data-aurora-tones": "pop" };

/** Nest one element per entry and read a colour of the innermost, as sRGB bytes. */
const paint = (page: Page, token: string, scopes: Attributes[]) =>
  page.evaluate(
    ({ chain, token }) => {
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
      parent.style.backgroundColor = `var(--${token})`;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = getComputedStyle(parent).backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      outermost?.remove();
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
    },
    { chain: scopes, token },
  );

test.beforeEach(async ({ page }) => {
  await page.goto(storyUrl("foundations-theming-and-brands--tones", "Light"), {
    waitUntil: "load",
  });
  await page.locator("#storybook-root *").first().waitFor();
});

test("Light: a tint is the same on a card and on an overlay", async ({
  page,
}) => {
  expect(await paint(page, "au-warn-tint", [BRAND, OVERLAY])).toEqual(
    await paint(page, "au-warn-tint", [BRAND]),
  );
});

test("Dark: a tint on an overlay is darker than the overlay and than on a card", async ({
  page,
}) => {
  const sum = (rgb: number[]) => rgb.reduce((a, b) => a + b, 0);
  const well = sum(await paint(page, "au-warn-tint", [DARK, OVERLAY]));
  expect(well).toBeLessThan(sum(await paint(page, "au-warn-tint", [DARK])));
  // What a person sees of an overlay is its surface under a 6 % white step
  // (`--au-elev-3-surface`, `--au-elev-4-surface`).
  const surface = await paint(page, "au-surface-overlay", [DARK]);
  const seen = surface.slice(0, 3).map((c) => c + (255 - c) * 0.06);
  expect(well).toBeLessThan(sum(seen));
});

for (const token of ["au-figure-negative-tint", "au-chart-positive-tint"])
  test(`Dark: ${token} is a well on an overlay, and the card's again on a page plane`, async ({
    page,
  }) => {
    const sum = (rgb: number[]) => rgb.reduce((a, b) => a + b, 0);
    const card = await paint(page, token, [DARK]);
    const well = await paint(page, token, [DARK, OVERLAY]);
    expect(sum(well)).toBeLessThan(sum(card));
    expect(await paint(page, token, [DARK, OVERLAY, DARK])).toEqual(well);
    expect(
      await paint(page, token, [
        DARK,
        OVERLAY,
        { "data-aurora-plane": "page" },
      ]),
    ).toEqual(card);
    expect(await paint(page, token, [BRAND, OVERLAY])).toEqual(
      await paint(page, token, [BRAND]),
    );
  });

test("a set of tones named inside an overlay keeps the well", async ({
  page,
}) => {
  const inside = await paint(page, "au-warn-tint", [DARK, OVERLAY, POP]);
  expect(inside).toEqual(
    await paint(page, "au-warn-tint", [{ ...DARK, ...POP }, OVERLAY]),
  );
  expect(inside).not.toEqual(
    await paint(page, "au-warn-tint", [{ ...DARK, ...POP }]),
  );
});

test("a brand scope inside an overlay keeps the well", async ({ page }) => {
  expect(await paint(page, "au-warn-tint", [DARK, OVERLAY, DARK])).toEqual(
    await paint(page, "au-warn-tint", [DARK, OVERLAY]),
  );
});

test("a chosen pill under tint lies on the overlay's tint", async ({
  page,
}) => {
  const chosen = { "data-aurora-chosen": "tint" };
  expect(
    await paint(page, "au-pill-on-ground", [DARK, OVERLAY, chosen]),
  ).toEqual(await paint(page, "au-selected-tint", [DARK, OVERLAY]));
});

test("a plane named inside an overlay goes back to the card's tint", async ({
  page,
}) => {
  expect(
    await paint(page, "au-warn-tint", [
      DARK,
      OVERLAY,
      { "data-aurora-plane": "page" },
    ]),
  ).toEqual(await paint(page, "au-warn-tint", [DARK]));
});

test("the current page in a rail's flyout lies in the flyout's well", async ({
  page,
}) => {
  await page.goto(
    storyUrl("components-page-frames-sidenav--rail-flyout", "Dark"),
    { waitUntil: "load" },
  );
  const row = page.locator(
    '[data-slot="side-nav-flyout"]:not([hidden]) [data-slot="side-nav-link"][data-current]',
  );
  await expect(row).toBeVisible();
  const { ground, tint, card } = await row.evaluate((el) => {
    const colour = (on: Element) => {
      const probe = document.createElement("i");
      probe.style.backgroundColor = "var(--au-selected-tint)";
      on.append(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    };
    return {
      ground: getComputedStyle(el).backgroundColor,
      tint: colour(el.closest('[data-slot="side-nav-flyout"]')!),
      card: colour(document.body),
    };
  });
  expect(ground).toBe(tint);
  expect(ground).not.toBe(card);
});

test("a rail's flyout follows its own mark, not the one of a shell around it", async ({
  page,
}) => {
  await page.goto(
    storyUrl("components-page-frames-sidenav--rail-flyout", "Light"),
    { waitUntil: "load" },
  );
  const flyout = page.locator('[data-slot="side-nav-flyout"]:not([hidden])');
  await expect(flyout).toBeVisible();
  const [alone, inShell] = await flyout.evaluate((el) => {
    const nav = el.closest<HTMLElement>("[data-nav-mark]")!;
    const shell = nav.parentElement!;
    const active = () => getComputedStyle(el).getPropertyValue("--_active");
    nav.dataset.navMark = "bar";
    const alone = active();
    shell.dataset.navMark = "tint";
    const inShell = active();
    return [alone, inShell];
  });
  expect(inShell).toBe(alone);
});
