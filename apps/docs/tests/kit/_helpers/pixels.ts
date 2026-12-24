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
 * 0 where nothing shows, 255 where the page lies bare. The two lower corners of
 * a sheet are counted apart: along the arc the smoothed edges of the chrome and
 * of the ground meet, each covers a part of the pixel, and at most a quarter of
 * what lies beneath is left (64).
 */
export async function beneath(page: Page) {
  const main = page.locator('[data-slot="app-shell-main"]');
  await main.evaluate((el: HTMLElement) => {
    const block = document.createElement("div");
    block.dataset["testid"] = "beneath";
    block.style.cssText = "position: absolute; inset: 0 0 auto; height: 3000px";
    el.style.position = "relative";
    el.append(block);
    window.scrollTo(0, 200);
  });
  const box = (await main.boundingBox())!;
  const { x } = box;
  const { width, height } = page.viewportSize()!;
  /** The ground beside the sheet's end, as wide as the one under it; 0 without a sheet. */
  const ground = Math.round(width - x - box.width);
  const arc = await main.evaluate((el) =>
    parseFloat(getComputedStyle(el).getPropertyValue("--au-radius-stage")),
  );
  const shot = async (fill: string, y: number, to: number) => {
    await page
      .getByTestId("beneath")
      .evaluate((el, value) => (el.style.background = value), fill);
    const png = await page.screenshot({
      clip: { x, y, width: width - x, height: to - y },
      animations: "disabled",
    });
    return sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  };
  /** From the page's start edge to the window's end, over the rows from `y` to `to`. */
  return async (y: number, to = height) => {
    const [white, black] = [
      await shot("#fff", y, to),
      await shot("#000", y, to),
    ];
    const { width: across, channels } = white.info;
    const worst = { flat: 0, corners: 0 };
    for (const [i, value] of white.data.entries()) {
      const px = Math.floor(i / channels);
      const [column, row] = [px % across, y + Math.floor(px / across)];
      const onArc =
        ground > 0 &&
        row >= height - ground - arc &&
        row < height - ground &&
        (column < arc ||
          (column >= box.width - arc && column < Math.ceil(box.width)));
      const part = onArc ? "corners" : "flat";
      worst[part] = Math.max(worst[part], Math.abs(value - black.data[i]!));
    }
    return worst;
  };
}
