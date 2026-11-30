// Which row of the guarded contrast table (kit-contrast.json, written by
// kit:gen from tests/unit/helpers/aurora-contrast-pairs.ts) proves a colour
// chip. A row proves a chip when it was measured in the same theme and its
// foreground and ground are the chip's colours, compared as pixels rather than
// by name: the table's names are shorthand ("warn-tint") and were renamed once
// already, which silently switched every chip's proof off. Pure and DOM-free,
// so the unit test runs the same function the page does.

export interface ContrastRow {
  name: string;
  mode: string;
  fg: string;
  bg: string;
  floor: number;
  measured: number;
}

export type Rgb = readonly [number, number, number];

/** `#rrggbb` (or `#rgb`) to its channels; anything else is null. */
export function hexRgb(hex: string): Rgb | null {
  const h = hex.trim().replace(/^#/, "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/**
 * Channels may differ by `tol`: the browser converts oklch() on a canvas and
 * the guard with its own maths, and the two round differently by a unit or two.
 */
function near(a: Rgb, b: Rgb, tol: number): boolean {
  return a.every((v, i) => Math.abs(v - b[i]!) <= tol);
}

/** The table's theme name for Atlas's Day and Night. */
export const MODE = { day: "Light", night: "Dark" } as const;

export function findProof(
  rows: readonly ContrastRow[],
  mode: "Light" | "Dark",
  fg: Rgb,
  bg: Rgb,
  tol = 3,
): ContrastRow | undefined {
  return rows.find((r) => {
    if (r.mode !== mode) return false;
    const f = hexRgb(r.fg);
    const b = hexRgb(r.bg);
    return !!f && !!b && near(f, fg, tol) && near(b, bg, tol);
  });
}
