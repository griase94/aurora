/**
 * Colour maths for the brand generator: OKLCH in, sRGB out.
 *
 * Built on the tree-shakeable half of culori. Everything here is pure: the
 * same input gives the same output on one JavaScript engine. Across engines
 * `Math.cos`, `Math.sin` and `**` may differ in the last bit, which is far
 * below what an 8-bit hex channel can show.
 */
import {
  clampChroma,
  converter,
  formatHex,
  modeHsl,
  modeHwb,
  modeLab,
  modeLch,
  modeOklab,
  modeOklch,
  modeP3,
  modeRgb,
  parse,
  useMode,
  type Oklch,
  type Rgb,
} from "culori/fn";

// Every syntax a tenant may type: hex and names, rgb(), hsl(), hwb(), lab(),
// lch(), oklab(), oklch() and color(display-p3 …).
useMode(modeRgb);
useMode(modeHsl);
useMode(modeHwb);
useMode(modeLab);
useMode(modeLch);
useMode(modeOklab);
useMode(modeOklch);
useMode(modeP3);

const toOklch = converter("oklch");
const toRgb = converter("rgb");

/** A colour as the generator moves it: lightness 0..1, chroma, hue in degrees. */
export interface Lch {
  l: number;
  c: number;
  h: number;
}

/** Parse any CSS colour. Throws on text that is no colour. */
export function parseColor(input: string): Lch {
  const parsed = parse(input.trim());
  if (!parsed) throw new Error(`createBrand: "${input}" is not a CSS colour`);
  const o = toOklch(parsed);
  return { l: o.l, c: o.c ?? 0, h: o.h ?? 0 };
}

/** The alpha a CSS colour was written with: 1 when it has none. */
export function alphaOf(input: string): number {
  const parsed = parse(input.trim());
  if (!parsed) throw new Error(`createBrand: "${input}" is not a CSS colour`);
  return parsed.alpha ?? 1;
}

const oklch = (v: Lch): Oklch => ({ mode: "oklch", l: v.l, c: v.c, h: v.h });

/**
 * The colour inside sRGB: lightness and hue are kept, chroma gives way. This
 * is the gamut mapping every generated colour goes through, so a ramp never
 * drifts in hue the way a channel clip does.
 */
export function inSrgb(v: Lch): Lch {
  const l = Math.min(1, Math.max(0, v.l));
  const mapped = toOklch(clampChroma(oklch({ ...v, l }), "oklch", "rgb"));
  return { l, c: mapped.c ?? 0, h: v.c < 1e-4 ? v.h : (mapped.h ?? v.h) };
}

/** The most chroma sRGB can show at this lightness and hue. */
export function maxChroma(l: number, h: number): number {
  return inSrgb({ l, c: 0.5, h }).c;
}

/** `#rrggbb`, gamut-mapped. */
export function hex(v: Lch): string {
  return formatHex(oklch(inSrgb(v)));
}

/** A hex colour back as OKLCH. */
export function fromHex(value: string): Lch {
  return parseColor(value);
}

/** `rgb(r g b / a)` of a colour at an alpha, for shadows and edges. */
export function withAlpha(v: Lch, alpha: number): string {
  const { r, g, b } = rgb255(hex(v));
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}

/** The 8-bit channels of a hex colour. */
export function rgb255(value: string): { r: number; g: number; b: number } {
  const n = Number.parseInt(value.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** A hex colour as 0..1 channels: what a PDF renderer takes. */
export function rgbUnit(value: string): [number, number, number] {
  const { r, g, b } = rgb255(value);
  const unit = (c: number) => Math.round((c / 255) * 10000) / 10000;
  return [unit(r), unit(g), unit(b)];
}

/** WCAG 2 relative luminance of an opaque `#rrggbb`. */
export function luminance(value: string): number {
  const { r, g, b } = rgb255(value);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio of two opaque `#rrggbb` colours. */
export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * APCA lightness contrast (Lc) of text on a background, both opaque sRGB.
 * Reported as an advisory beside the WCAG ratio; it gates nothing.
 * The 0.0.98G-4g constants of the public APCA-W3 reference.
 */
export function apca(text: string, background: string): number {
  const y = (value: string) => {
    const { r, g, b } = rgb255(value);
    const lin = (c: number) => (c / 255) ** 2.4;
    return 0.2126729 * lin(r) + 0.7151522 * lin(g) + 0.072175 * lin(b);
  };
  const soft = (v: number) => (v > 0.022 ? v : v + (0.022 - v) ** 1.414);
  const txt = soft(y(text));
  const bg = soft(y(background));
  if (Math.abs(bg - txt) < 0.0005) return 0;
  if (bg > txt) {
    const s = (bg ** 0.56 - txt ** 0.57) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (bg ** 0.65 - txt ** 0.62) * 1.14;
  return s > -0.1 ? 0 : (s + 0.027) * 100;
}

/** Distance of two colours in OKLab (ΔEok). */
export function deltaE(a: Lch, b: Lch): number {
  const lab = (v: Lch) => ({
    l: v.l,
    a: v.c * Math.cos((v.h * Math.PI) / 180),
    b: v.c * Math.sin((v.h * Math.PI) / 180),
  });
  const x = lab(a);
  const y = lab(b);
  return Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b);
}

/** `share` of `a` mixed into `b` in OKLab, as `color-mix(in oklab, …)` does. */
export function mixOklab(a: Lch, b: Lch, share: number): Lch {
  const ab = (v: Lch): [number, number] => [
    v.c * Math.cos((v.h * Math.PI) / 180),
    v.c * Math.sin((v.h * Math.PI) / 180),
  ];
  const [a1, b1] = ab(a);
  const [a2, b2] = ab(b);
  const x = a1 * share + a2 * (1 - share);
  const y = b1 * share + b2 * (1 - share);
  const c = Math.hypot(x, y);
  return inSrgb({
    l: a.l * share + b.l * (1 - share),
    c,
    h: c < 1e-4 ? a.h : ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
  });
}

/** Flatten a translucent colour over an opaque one, in sRGB. */
export function over(top: Rgb, bottom: string): string {
  const a = top.alpha ?? 1;
  const b = toRgb(parse(bottom)!);
  return formatHex({
    mode: "rgb",
    r: top.r * a + b.r * (1 - a),
    g: top.g * a + b.g * (1 - a),
    b: top.b * a + b.b * (1 - a),
  });
}

/** The smallest signed distance between two hue angles, in degrees. */
export function hueDistance(a: number, b: number): number {
  return ((((a - b) % 360) + 540) % 360) - 180;
}

export const round = (n: number, digits = 3) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};
