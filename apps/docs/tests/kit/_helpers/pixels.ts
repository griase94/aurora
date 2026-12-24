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
