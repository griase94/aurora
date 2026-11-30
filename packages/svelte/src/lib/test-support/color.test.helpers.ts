/**
 * Colour measurement for the token guards: sRGB <-> OKLab/OKLCH, WCAG 2, APCA,
 * and color-mix() in both spaces. No dependencies and no DOM, so a contrast
 * test never has to render.
 */

// ── sRGB ⇄ OKLab ──────────────────────────────────────────────────────────
const srgbToLin = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const linToSrgb = (c: number) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

export type Rgb = [number, number, number];
export type Oklch = { L: number; C: number; H: number };

export function hexToRgb(hex: string): Rgb {
  let h = hex.trim().replace("#", "");
  if (h.length === 3)
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

export function rgbToHex([r, g, b]: Rgb): string {
  const f = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  return "#" + f(r) + f(g) + f(b);
}

export function rgbToOklab([r, g, b]: Rgb): Rgb {
  const R = srgbToLin(r);
  const G = srgbToLin(g);
  const B = srgbToLin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb([L, a, bb]: Rgb): Rgb {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * bb;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * bb;
  const s_ = L - 0.0894841775 * a - 1.291485548 * bb;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  return [
    linToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function hexToOklch(hex: string): Oklch {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H: C < 1e-6 ? 0 : H };
}

export function oklchToHex({ L, C, H }: Oklch): string {
  const h = (H * Math.PI) / 180;
  return rgbToHex(oklabToRgb([L, C * Math.cos(h), C * Math.sin(h)]));
}

/** The highest chroma that still fits sRGB at this L/H. */
export function maxChroma(L: number, H: number): number {
  let lo = 0;
  let hi = 0.45;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const rgb = oklabToRgb([
      L,
      mid * Math.cos((H * Math.PI) / 180),
      mid * Math.sin((H * Math.PI) / 180),
    ]);
    if (rgb.every((v) => v >= -0.0005 && v <= 1.0005)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Perzeptueller Abstand zweier Farben im OKLab-Raum. */
export function deltaEok(a: string, b: string): number {
  const A = rgbToOklab(hexToRgb(a));
  const B = rgbToOklab(hexToRgb(b));
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}

/**
 * OKLab distance between two colours as a protanope, deuteranope or
 * tritanope sees them: the Machado, Oliveira & Fernandes (2009) severity-1.0
 * transforms in linear RGB, the model the dataviz skill's validate_palette.js
 * is calibrated to (its CVD floor of 8 is ΔE ×100, so 0.08 here). The
 * validator checks protan and deutan only; tritan is ours.
 */
export const MACHADO = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
} as const;

export function deltaEokCvd(
  a: string,
  b: string,
  kind: keyof typeof MACHADO,
): number {
  const sim = (hex: string): Rgb => {
    const lin = hexToRgb(hex).map(srgbToLin) as Rgb;
    const m = MACHADO[kind];
    return m.map((row) =>
      linToSrgb(
        Math.min(
          1,
          Math.max(0, row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]),
        ),
      ),
    ) as Rgb;
  };
  const A = rgbToOklab(sim(a));
  const B = rgbToOklab(sim(b));
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}

/** Signed hue distance in degrees, normalised to ±180. */
export function deltaHue(a: number, b: number): number {
  let d = b - a;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

// ── WCAG 2 ────────────────────────────────────────────────────────────────
export function relLum([r, g, b]: Rgb): number {
  return 0.2126 * srgbToLin(r) + 0.7152 * srgbToLin(g) + 0.0722 * srgbToLin(b);
}

export function wcag(fgHex: string, bgHex: string): number {
  const a = relLum(hexToRgb(fgHex));
  const b = relLum(hexToRgb(bgHex));
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

// ── APCA (W3 0.1.9 / Lc) ──────────────────────────────────────────────────
const AP = {
  mainTRC: 2.4,
  Rco: 0.2126729,
  Gco: 0.7151522,
  Bco: 0.072175,
  normBG: 0.56,
  normTXT: 0.57,
  revTXT: 0.62,
  revBG: 0.65,
  blkThrs: 0.022,
  blkClmp: 1.414,
  scale: 1.14,
  offset: 0.027,
  deltaYmin: 0.0005,
};

function apcaY(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  let y =
    AP.Rco * r ** AP.mainTRC +
    AP.Gco * g ** AP.mainTRC +
    AP.Bco * b ** AP.mainTRC;
  if (y < AP.blkThrs) y += (AP.blkThrs - y) ** AP.blkClmp;
  return y;
}

/** Signed Lc. Positive = dark text on light, negative = the reverse. */
export function apca(fgHex: string, bgHex: string): number {
  const txtY = apcaY(fgHex);
  const bgY = apcaY(bgHex);
  if (Math.abs(bgY - txtY) < AP.deltaYmin) return 0;
  let sapc: number;
  let out: number;
  if (bgY > txtY) {
    sapc = (bgY ** AP.normBG - txtY ** AP.normTXT) * AP.scale;
    out = sapc < AP.offset ? 0 : sapc - AP.offset;
  } else {
    sapc = (bgY ** AP.revBG - txtY ** AP.revTXT) * AP.scale;
    out = sapc > -AP.offset ? 0 : sapc + AP.offset;
  }
  return out * 100;
}

/** The magnitude of Lc; the guards ignore its polarity. */
export const lc = (fg: string, bg: string) => Math.abs(apca(fg, bg));

// ── color-mix() ───────────────────────────────────────────────────────────
export function mixOklch(aHex: string, pct: number, bHex: string): string {
  const A = hexToOklch(aHex);
  const B = hexToOklch(bHex);
  const p = pct / 100;
  const q = 1 - p;
  let H: number;
  if (A.C < 1e-4) H = B.H;
  else if (B.C < 1e-4) H = A.H;
  else H = A.H + q * deltaHue(A.H, B.H);
  return oklchToHex({
    L: A.L * p + B.L * q,
    C: A.C * p + B.C * q,
    H: (H + 360) % 360,
  });
}

/** color-mix(in oklab, A pct%, B): a straight line in OKLab, no hue turn. */
export function mixOklab(aHex: string, pct: number, bHex: string): string {
  const A = rgbToOklab(hexToRgb(aHex));
  const B = rgbToOklab(hexToRgb(bHex));
  const p = pct / 100;
  const q = 1 - p;
  return rgbToHex(
    oklabToRgb([A[0] * p + B[0] * q, A[1] * p + B[1] * q, A[2] * p + B[2] * q]),
  );
}

export function mixSrgb(aHex: string, pct: number, bHex: string): string {
  const A = hexToRgb(aHex);
  const B = hexToRgb(bHex);
  const p = pct / 100;
  const q = 1 - p;
  return rgbToHex([
    A[0] * p + B[0] * q,
    A[1] * p + B[1] * q,
    A[2] * p + B[2] * q,
  ]);
}

/** `rgb(r g b / a)` or `#rrggbb` over a surface, for hairlines and scrims. */
export function overSurface(value: string, bgHex: string): string {
  const m = value
    .trim()
    .match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)\s*\)$/);
  if (!m) return value;
  const [, r, g, b, a] = m;
  const fg = rgbToHex([Number(r) / 255, Number(g) / 255, Number(b) / 255]);
  return mixSrgb(fg, Number(a) * 100, bgHex);
}
