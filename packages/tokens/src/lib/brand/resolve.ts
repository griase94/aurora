/**
 * Resolves a token's CSS value to a colour without a browser: `var()` chains,
 * `light-dark()` and `color-mix()` in sRGB, OKLab and OKLCH, with CSS's own
 * rules for percentages and premultiplied alpha. A percentage may be a product
 * (`calc(55% * 1)`): two look axes that share one role.
 *
 * The generator needs it to measure what a browser will paint: a tint is a
 * `color-mix()` over two other tokens, and its contrast pair can only be
 * checked on the resolved colour.
 */
import {
  converter,
  formatHex,
  parse,
  type Oklab,
  type Oklch,
  type Rgb,
} from "culori/fn";
import "./color.js";

const toRgb = converter("rgb");
const toOklab = converter("oklab");
const toOklch = converter("oklch");

export type Mode = "light" | "dark";

/** Names with their two dashes, to authored CSS values of one mode. */
export type TokenMap = Readonly<Record<string, string>>;

/** Split at each comma, or each `at`, that is not inside brackets. */
export function splitArgs(text: string, at = ","): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === at && depth === 0) {
      out.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out;
}

/** The index of the bracket that closes the one at `open`. */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  }
  throw new Error(`unbalanced brackets: ${text}`);
}

/** Replace every `var(--x)` and `light-dark()` by what it stands for in `mode`. */
export function substitute(
  value: string,
  tokens: TokenMap,
  mode: Mode,
  depth = 0,
): string {
  if (depth > 24) throw new Error(`var() cycle at ${value}`);
  let out = value;
  for (const fn of ["var(", "light-dark("] as const) {
    let at = out.indexOf(fn);
    while (at >= 0) {
      const end = closing(out, at + fn.length - 1);
      const args = splitArgs(out.slice(at + fn.length, end));
      let replacement: string;
      if (fn === "var(") {
        const declared = tokens[args[0]!];
        if (declared === undefined && args.length < 2)
          throw new Error(`token not declared: ${args[0]}`);
        replacement = declared ?? args.slice(1).join(", ");
      } else {
        replacement = (mode === "light" ? args[0] : args[1])!;
      }
      out =
        out.slice(0, at) +
        substitute(replacement, tokens, mode, depth + 1) +
        out.slice(end + 1);
      at = out.indexOf(fn);
    }
  }
  return out;
}

/** `calc(55% * 0.5)` or `calc(0.5 * 55%)` as the percentage it stands for. */
function products(text: string): string {
  return text.replace(
    /calc\(\s*([\d.]+)(%?)\s*\*\s*([\d.]+)(%?)\s*\)/g,
    (whole, a: string, pa: string, b: string, pb: string) =>
      pa === pb ? whole : `${Number(a) * Number(b)}%`,
  );
}

const TRANSPARENT: Rgb = { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 };

function mix(text: string): Rgb {
  const args = splitArgs(text);
  const space = /^in\s+(srgb|oklab|oklch)\b/.exec(args[0]!)?.[1];
  if (!space || args.length !== 3)
    throw new Error(`unsupported color-mix(): ${text}`);
  const part = (arg: string) => {
    const m = /^(.*?)(?:\s+(-?[\d.]+)%)?$/.exec(arg)!;
    return {
      color: colorOf(m[1]!.trim()),
      pct: m[2] === undefined ? undefined : Number(m[2]),
    };
  };
  const a = part(args[1]!);
  const b = part(args[2]!);
  let p1 = a.pct ?? (b.pct === undefined ? 50 : 100 - b.pct);
  let p2 = b.pct ?? 100 - p1;
  const sum = p1 + p2;
  if (sum <= 0) throw new Error(`color-mix() percentages sum to 0: ${text}`);
  const alphaScale = sum < 100 ? sum / 100 : 1;
  p1 /= sum;
  p2 /= sum;
  const a1 = a.color.alpha ?? 1;
  const a2 = b.color.alpha ?? 1;
  const alpha = a1 * p1 + a2 * p2;
  // Premultiplied: a channel weighs by its colour's alpha.
  const blend = (x: number, y: number) =>
    alpha === 0 ? 0 : (x * a1 * p1 + y * a2 * p2) / alpha;
  let out: Rgb;
  if (space === "srgb") {
    out = {
      mode: "rgb",
      r: blend(a.color.r, b.color.r),
      g: blend(a.color.g, b.color.g),
      b: blend(a.color.b, b.color.b),
    };
  } else if (space === "oklab") {
    const x = toOklab(a.color) as Oklab;
    const y = toOklab(b.color) as Oklab;
    out = toRgb({
      mode: "oklab",
      l: blend(x.l, y.l),
      a: blend(x.a, y.a),
      b: blend(x.b, y.b),
    });
  } else {
    const x = toOklch(a.color) as Oklch;
    const y = toOklch(b.color) as Oklch;
    // A hue is powerless without chroma or without alpha: take the other's.
    const hx = a1 === 0 || (x.c ?? 0) < 1e-5 ? undefined : x.h;
    const hy = a2 === 0 || (y.c ?? 0) < 1e-5 ? undefined : y.h;
    const h1 = hx ?? hy ?? 0;
    let h2 = hy ?? hx ?? 0;
    if (h2 - h1 > 180) h2 -= 360;
    else if (h2 - h1 < -180) h2 += 360;
    out = toRgb({
      mode: "oklch",
      l: blend(x.l, y.l),
      c: blend(x.c ?? 0, y.c ?? 0),
      h: (((h1 * p1 + h2 * p2) % 360) + 360) % 360,
    });
  }
  return { ...out, alpha: alpha * alphaScale };
}

/** A var-free CSS colour expression as sRGB with alpha. */
function colorOf(text: string): Rgb {
  const value = text.trim();
  if (value === "transparent") return TRANSPARENT;
  if (value.startsWith("color-mix(")) {
    const end = closing(value, "color-mix".length);
    if (end !== value.length - 1)
      throw new Error(`unsupported colour expression: ${value}`);
    return mix(value.slice("color-mix(".length, end));
  }
  const parsed = parse(value);
  if (!parsed) throw new Error(`not a colour: ${value}`);
  const rgb = toRgb(parsed);
  return { ...rgb, alpha: rgb.alpha ?? 1 };
}

/** The colour a value resolves to in a mode: sRGB channels 0..1 and alpha. */
export function resolveColor(value: string, tokens: TokenMap, mode: Mode): Rgb {
  return colorOf(products(substitute(value, tokens, mode)));
}

/** `#rrggbb` of an opaque colour, channels clipped to sRGB. */
export function toHex(color: Rgb): string {
  return formatHex({ ...color, alpha: undefined });
}

/** `#rrggbb` of a colour laid over an opaque ground (sRGB compositing). */
export function flatten(color: Rgb, ground: Rgb): string {
  const a = color.alpha ?? 1;
  return formatHex({
    mode: "rgb",
    r: color.r * a + ground.r * (1 - a),
    g: color.g * a + ground.g * (1 - a),
    b: color.b * a + ground.b * (1 - a),
  });
}
