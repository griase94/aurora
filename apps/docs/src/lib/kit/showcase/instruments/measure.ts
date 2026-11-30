// Measurement: tokens resolved through two hidden probes (Day and Night),
// colours read back as canvas pixels (so oklch, color-mix and P3 all land
// as the sRGB the screen shows), WCAG contrast, and OKLab lightness.
export type RGBA = { r: number; g: number; b: number; a: number };
export type ThemeId = "day" | "night";

let ctx: CanvasRenderingContext2D | null = null;
function canvas(): CanvasRenderingContext2D {
  if (!ctx) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    ctx = c.getContext("2d", { willReadFrequently: true })!;
  }
  return ctx;
}

/** Any CSS colour string → the sRGB pixel a canvas paints for it. */
export function toRgba(css: string): RGBA | null {
  if (!css || css === "transparent" || css === "none")
    return { r: 0, g: 0, b: 0, a: 0 };
  const c = canvas();
  c.clearRect(0, 0, 1, 1);
  c.fillStyle = "#000";
  c.fillStyle = css;
  c.fillRect(0, 0, 1, 1);
  const d = c.getImageData(0, 0, 1, 1).data;
  const a = d[3]! / 255;
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
  // getImageData returns un-premultiplied values.
  return { r: d[0]!, g: d[1]!, b: d[2]!, a };
}

export function over(fg: RGBA, bg: RGBA): RGBA {
  const a = fg.a + bg.a * (1 - fg.a);
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = (f: number, b: number) => (f * fg.a + b * bg.a * (1 - fg.a)) / a;
  return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b), a };
}

function lin(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
export function luminance(c: RGBA): number {
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}
export function contrast(a: RGBA, b: RGBA): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** OKLab L (0..1) of an sRGB colour. */
export function oklabL(c: RGBA): number {
  const r = lin(c.r),
    g = lin(c.g),
    b = lin(c.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
}
export function hex(c: RGBA): string {
  const h = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${h(c.r)}${h(c.g)}${h(c.b)}${c.a < 1 ? h(c.a * 255) : ""}`;
}
export function mixRgb(a: RGBA, b: RGBA, t: number): RGBA {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
    a: 1,
  };
}

// ── Probes ──────────────────────────────────────────────────────────────
const probes: Partial<Record<ThemeId, HTMLElement>> = {};

/** A hidden element that carries one theme, for resolving tokens in it. */
export function probe(theme: ThemeId): HTMLElement {
  let p = probes[theme];
  if (p && p.isConnected) return p;
  p = document.createElement("div");
  p.setAttribute("data-theme", "aurora");
  p.setAttribute("data-kit-theme", theme);
  if (theme === "night") p.classList.add("dark");
  p.setAttribute("aria-hidden", "true");
  p.style.cssText =
    "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;left:-9999px;top:0";
  // No transitions on the probes, ever. app.css gives every element a 0.01 ms
  // transition under prefers-reduced-motion; with one running, a computed
  // colour read straight after a change returns the OLD value, and every
  // token resolved to the same colour (the loupe read 1.00:1). Inline
  // !important beats the stylesheet's !important.
  p.style.setProperty("transition", "none", "important");
  p.style.setProperty("forced-color-adjust", "none", "important");
  const inner = document.createElement("span");
  inner.style.setProperty("transition", "none", "important");
  inner.style.setProperty("forced-color-adjust", "none", "important");
  p.appendChild(inner);
  document.body.appendChild(p);
  probes[theme] = p;
  return p;
}

/**
 * Forced colours (Windows High Contrast and friends): the system paints its
 * own palette, so a contrast read off the page would describe the system,
 * not Aurora. Instruments show "not measured here" instead of a number.
 */
export function forcedColors(): boolean {
  return (
    typeof matchMedia !== "undefined" &&
    matchMedia("(forced-colors: active)").matches
  );
}

/** The computed value of a custom property in a theme (var() substituted). */
export function tokenValue(name: string, theme: ThemeId): string {
  return getComputedStyle(probe(theme)).getPropertyValue(name).trim();
}

/** A token (or any colour expression) resolved to a pixel in a theme. */
export function tokenColor(nameOrCss: string, theme: ThemeId): RGBA | null {
  const p = probe(theme);
  const inner = p.firstElementChild as HTMLElement;
  inner.style.color = "";
  inner.style.color = nameOrCss.startsWith("--")
    ? `var(${nameOrCss})`
    : nameOrCss;
  const c = getComputedStyle(inner).color;
  return toRgba(c);
}

/** Colour stops in a gradient string, resolved to pixels. */
export function gradientStops(
  css: string,
): { color: RGBA; pos: number | null }[] {
  const out: { color: RGBA; pos: number | null }[] = [];
  const re =
    /(rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8})\s*([\d.]+%)?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    const c = toRgba(m[1]!);
    if (c) out.push({ color: c, pos: m[2] ? parseFloat(m[2]) / 100 : null });
  }
  // Fill missing positions evenly.
  out.forEach((s, i) => {
    if (s.pos === null) s.pos = out.length === 1 ? 0 : i / (out.length - 1);
  });
  return out;
}

/** Sample a gradient at t (0..1), sRGB interpolation (CSS default). */
export function sampleGradient(
  stops: { color: RGBA; pos: number | null }[],
  t: number,
): RGBA {
  if (!stops.length) return { r: 0, g: 0, b: 0, a: 1 };
  if (t <= (stops[0]!.pos ?? 0)) return stops[0]!.color;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!,
      b = stops[i]!;
    if (t <= (b.pos ?? 1)) {
      const span = (b.pos ?? 1) - (a.pos ?? 0) || 1;
      return mixRgb(a.color, b.color, (t - (a.pos ?? 0)) / span);
    }
  }
  return stops[stops.length - 1]!.color;
}

/** Every custom property the live stylesheets declare, for ⌘K and the inspector. */
export function liveTokenNames(): string[] {
  const names = new Set<string>();
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSStyleRule) {
        for (const p of Array.from(r.style))
          if (p.startsWith("--") && !p.startsWith("--tw-")) names.add(p);
      }
      if ("cssRules" in r && (r as CSSGroupingRule).cssRules)
        walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const s of Array.from(document.styleSheets)) {
    try {
      walk(s.cssRules);
    } catch {
      /* cross-origin sheet: none here */
    }
  }
  return [...names].sort();
}

export function fmtRatio(n: number, lang: "en" | "de"): string {
  return n.toLocaleString(lang === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
