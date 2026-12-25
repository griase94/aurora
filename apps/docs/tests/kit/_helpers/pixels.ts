/**
 * Painted pixels, for what computed styles do not show: a fade, a shadow that
 * tints, a gradient under a mask.
 */
import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

export type Rgb = [number, number, number];

/** The painted colours of a 1px wide column, top to bottom. */
export async function column(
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

/**
 * The mean colour of every row of a band, top to bottom. For faint stripes: a
 * gradient is dithered, so single pixels of two equal ones differ by 1 or 2,
 * and only a row that is off as a whole can be seen.
 */
export async function rows(
  page: Page,
  x: number,
  y: number,
  width: number,
  height: number,
): Promise<Rgb[]> {
  const png = await page.screenshot({
    clip: { x: Math.round(x), y: Math.round(y), width, height },
    animations: "disabled",
  });
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Array.from({ length: info.height }, (_, row) => {
    const sum: Rgb = [0, 0, 0];
    for (let px = 0; px < info.width; px++)
      for (const c of [0, 1, 2] as const)
        sum[c] += data[(row * info.width + px) * info.channels + c]!;
    return sum.map((c) => c / info.width) as Rgb;
  });
}

/** The largest difference of one channel anywhere in two columns, or in two bands' rows. */
export function apart(a: Rgb[], b: Rgb[]): number {
  expect(a.length).toBe(b.length);
  return Math.max(
    ...a.flatMap((rgb, row) => rgb.map((c, i) => Math.abs(c - b[row]![i]!))),
  );
}

/**
 * Does the page show through pinned chrome? Lays a page that fills its whole
 * box and goes on for 3000px under it, scrolls, and says how far the painted
 * pixels of a part of the window move between a white page and a black one:
 * 0 where nothing shows, 255 where the page lies bare. The arcs of a sheet's
 * two lower corners are counted apart: there the smoothed edges of the chrome
 * and of the ground meet, each covers a part of the pixel, and at most a
 * quarter of what lies beneath is left (64).
 */
export async function beneath(page: Page) {
  const main = page.locator('[data-slot="app-shell-main"]');
  /** The ground under the sheet (0 without one) and the round of its corners. */
  const [ground, round] = await main.evaluate((el: HTMLElement) => {
    const block = document.createElement("div");
    block.dataset["testid"] = "beneath";
    block.style.cssText = "position: absolute; inset: 0 0 auto; height: 3000px";
    el.style.position = "relative";
    el.append(block);
    // One of the two scrolls.
    window.scrollTo(0, 200);
    el.scrollTop = 200;
    const style = getComputedStyle(el);
    return [
      parseFloat(style.marginBottom),
      parseFloat(style.getPropertyValue("--au-radius-stage")),
    ] as const;
  });
  const box = (await main.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  const [left, right] = [box.x + round, box.x + box.width - round];
  const middle = height - ground - round;
  const onArc = (x: number, y: number) =>
    ground > 0 &&
    y > middle &&
    (x < left || x > right) &&
    Math.abs(Math.hypot(x - (x < left ? left : right), y - middle) - round) <=
      1.5;
  const shot = async (fill: string, y: number, to: number) => {
    await page
      .getByTestId("beneath")
      .evaluate((el, value) => (el.style.background = value), fill);
    const png = await page.screenshot({
      clip: { x: 0, y, width, height: to - y },
      animations: "disabled",
    });
    return sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  };
  /** Over the window's whole width, over the rows from `y` to `to`. */
  return async (y: number, to = height) => {
    const [white, black] = [
      await shot("#fff", y, to),
      await shot("#000", y, to),
    ];
    const { width: across, channels } = white.info;
    const worst = { flat: 0, arcs: 0 };
    for (const [i, value] of white.data.entries()) {
      const off = Math.abs(value - black.data[i]!);
      if (off === 0) continue;
      const px = Math.floor(i / channels);
      const arc = onArc((px % across) + 0.5, y + Math.floor(px / across) + 0.5);
      const part = arc ? "arcs" : "flat";
      worst[part] = Math.max(worst[part], off);
    }
    return worst;
  };
}
