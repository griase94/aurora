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

/** The largest difference of one channel anywhere in two columns. */
export function apart(a: Rgb[], b: Rgb[]): number {
  expect(a.length).toBe(b.length);
  return Math.max(
    ...a.flatMap((rgb, row) => rgb.map((c, i) => Math.abs(c - b[row]![i]!))),
  );
}
