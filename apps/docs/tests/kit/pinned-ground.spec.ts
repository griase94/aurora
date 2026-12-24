/**
 * Pinned chrome inside an overlay has the overlay's own colour, in both
 * themes: a bar laid over bare surface, with its fade, changes no pixel.
 *
 * In Dark a raised surface paints its ground and, as an inset shadow, a step
 * on it (`--elev-3-surface`, `--elev-4-surface`). A bar that takes only the
 * ground is visibly darker than the surface around it, and computed styles do
 * not show that, so this reads the painted pixels. In Light page and overlay
 * are one white: those runs hold that a fade leaves no trace.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { storyUrl } from "./_helpers/story-url";

test.use({ viewport: { width: 1280, height: 900 } });

const DIALOG = '[data-slot="dialog-content"]';
const PRESENTATIONS = "components-overlays-dialog--presentations";

const SURFACES = [
  {
    name: "a centred dialog",
    story: PRESENTATIONS,
    selector: `${DIALOG}[data-presentation="centered"]`,
  },
  {
    name: "a docked dialog",
    story: PRESENTATIONS,
    selector: `${DIALOG}[data-presentation="docked"]`,
  },
  {
    name: "a fullscreen dialog",
    story: PRESENTATIONS,
    selector: `${DIALOG}[data-presentation="fullscreen"]`,
  },
  {
    name: "a sheet",
    story: "components-overlays-sheet--long-form",
    selector: '[data-slot="sheet-content"]',
  },
  {
    name: "a popover",
    story: "components-overlays-popover--states",
    selector: '[data-slot="popover-content"]',
  },
] as const;

type Rgb = [number, number, number];

async function openSurface(
  page: Page,
  story: string,
  selector: string,
  theme: "Light" | "Dark",
): Promise<Locator> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(storyUrl(story, theme), { waitUntil: "load" });
  const surface = page.locator(selector).first();
  await surface.waitFor();
  await surface.scrollIntoViewIfNeeded();
  await surface.evaluate((el) =>
    Promise.allSettled(el.getAnimations().map((a) => a.finished)),
  );
  return surface;
}

/** The painted colours of a 1px wide column, top to bottom. */
async function column(
  page: Page,
  x: number,
  y: number,
  height: number,
): Promise<Rgb[]> {
  const png = await page.screenshot({
    clip: { x: Math.round(x), y: Math.round(y), width: 1, height },
    animations: "disabled",
  });
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Array.from({ length: info.height }, (_, row) => {
    const at = row * info.width * info.channels;
    return [data[at]!, data[at + 1]!, data[at + 2]!];
  });
}

/** The largest difference of one channel anywhere in two columns. */
function apart(a: Rgb[], b: Rgb[]): number {
  expect(a.length).toBe(b.length);
  return Math.max(
    ...a.flatMap((rgb, row) => rgb.map((c, i) => Math.abs(c - b[row]![i]!))),
  );
}

/**
 * Lays a pinned bar with its fade across the middle of the surface, over
 * whatever is there. It falls back to the page's colour, as FormFooter does.
 */
async function layBar(surface: Locator) {
  return surface.evaluate((el) => {
    const bar = document.createElement("div");
    bar.dataset.probe = "bar";
    bar.dataset.scrolled = "";
    bar.className = "chrome-pinned pinned-fade-above";
    bar.style.cssText =
      "position:absolute;inset-inline:0;top:50%;height:24px;z-index:60;--_pinned-page:var(--background)";
    el.append(bar);
    const box = bar.getBoundingClientRect();
    return { left: box.left, top: box.top };
  });
}

const probe = (page: Page) => page.locator('[data-probe="bar"]');

for (const theme of ["Light", "Dark"] as const) {
  for (const { name, story, selector } of SURFACES) {
    test(`${theme}: a pinned bar and its fade are the colour of ${name}`, async ({
      page,
    }) => {
      const surface = await openSurface(page, story, selector, theme);
      const at = await layBar(surface);
      // 8px in: past the surface's ring, before its padding ends.
      const look = () => column(page, at.left + 8, at.top - 24, 48);
      const withBar = await look();
      await probe(page).evaluate((el) => (el.style.visibility = "hidden"));
      const bare = await look();
      // 1 of 255 is the rounding of the fade's steps.
      expect(apart(withBar, bare)).toBeLessThanOrEqual(1);
    });
  }
}

test("Dark: a colour the bar names itself covers the surface's step", async ({
  page,
}) => {
  const surface = await openSurface(
    page,
    "components-overlays-sheet--long-form",
    '[data-slot="sheet-content"]',
    "Dark",
  );
  const at = await layBar(surface);
  const look = () => column(page, at.left + 8, at.top + 4, 16);
  const onTheSurface = await look();
  await probe(page).evaluate((el) =>
    el.style.setProperty("--au-pinned-fill", "var(--background)"),
  );
  const named = await look();
  await probe(page).evaluate((el) => {
    el.className = "";
    el.style.background = "var(--background)";
  });
  const plain = await look();
  expect(apart(named, plain)).toBe(0);
  // The two colours differ here, so the checks above can tell them apart.
  expect(apart(named, onTheSurface)).toBeGreaterThan(8);
});

test("Dark: a colour named around an overlay does not reach into it", async ({
  page,
}) => {
  const surface = await openSurface(
    page,
    "components-overlays-sheet--long-form",
    '[data-slot="sheet-content"]',
    "Dark",
  );
  // A sheet rendered in place, inside a bar with a colour of its own.
  await surface.evaluate((el) =>
    el.parentElement!.style.setProperty(
      "--au-pinned-fill",
      "var(--background)",
    ),
  );
  const at = await layBar(surface);
  const look = () => column(page, at.left + 8, at.top - 24, 48);
  const withBar = await look();
  await probe(page).evaluate((el) => (el.style.visibility = "hidden"));
  expect(apart(withBar, await look())).toBeLessThanOrEqual(1);
});

test("Dark: a secondary button is lighter than its overlay, on a card it is the card", async ({
  page,
}) => {
  const surface = await openSurface(
    page,
    "components-overlays-bottomsheet--states",
    '[data-slot="sheet-content"]',
    "Dark",
  );
  const button = surface.locator('[data-look="secondary"]').first();
  const box = (await button.boundingBox())!;
  const [around] = await column(page, box.x + 12, box.y - 5, 1);
  const [ground] = await column(page, box.x + 12, box.y + box.height / 2, 1);
  for (const i of [0, 1, 2])
    expect(ground![i]! - around![i]!).toBeGreaterThan(6);
  await button.evaluate((el) => {
    el.parentElement!.style.setProperty("--au-button-ground", "initial");
    el.parentElement!.style.background = "var(--card)";
  });
  await expect(async () => {
    const [onCard] = await column(page, box.x + 12, box.y + box.height / 2, 1);
    const [card] = await column(page, box.x + 12, box.y - 5, 1);
    expect(apart([onCard!], [card!])).toBeLessThanOrEqual(1);
  }).toPass();
});

for (const side of ["above", "below"] as const) {
  test(`the fade ${side} a bar meets it without a gap, also on part of a pixel`, async ({
    page,
  }) => {
    const surface = await openSurface(
      page,
      "components-overlays-sheet--long-form",
      '[data-slot="sheet-content"]',
      "Light",
    );
    await layBar(surface);
    // Black beneath: whatever the bar or its fade does not cover shows.
    await probe(page).evaluate((el, side) => {
      el.className = `chrome-pinned pinned-fade-${side}`;
      const beneath = document.createElement("div");
      beneath.style.cssText =
        "position:absolute;inset-inline:0;top:100px;height:200px;z-index:59;background:#000";
      el.before(beneath);
    }, side);
    for (const part of [0, 0.25, 0.5, 0.75]) {
      const at = await probe(page).evaluate((el, part) => {
        el.style.top = `${180 + part}px`;
        el.style.height = "24.5px";
        const box = el.getBoundingClientRect();
        return { left: box.left, top: box.top, bottom: box.bottom };
      }, part);
      // From the fade's far end into the middle of the bar.
      const rows =
        side === "above"
          ? await column(page, at.left + 8, at.top - 24, 34)
          : (await column(page, at.left + 8, at.bottom - 10, 34)).reverse();
      const light = rows.map(([r]) => r);
      expect(light.at(-1), "the bar is opaque").toBe(255);
      expect(light[1], "the fade starts on black").toBeLessThan(40);
      for (let row = 1; row < light.length; row += 1)
        expect(
          light[row]!,
          `offset ${part}, row ${row} of ${light.join(" ")}`,
        ).toBeGreaterThanOrEqual(light[row - 1]! - 1);
    }
  });
}

test("Dark: a form's pinned footer stands on the sheet's own colour", async ({
  page,
}) => {
  const surface = await openSurface(
    page,
    "components-overlays-sheet--pinned-form-footer",
    '[data-slot="sheet-content"]',
    "Dark",
  );
  const footer = surface.getByTestId("form-footer");
  await expect(footer).toHaveAttribute("data-scrolled", "");
  const box = await footer.evaluate((el) => {
    const { left, top } = el.getBoundingClientRect();
    return { left, top };
  });
  // Its top padding is empty; the sheet's own padding lies beside it.
  const inside = await column(page, box.left + 2, box.top + 4, 8);
  const beside = await column(page, box.left - 8, box.top + 4, 8);
  expect(apart(inside, beside)).toBeLessThanOrEqual(1);
});
