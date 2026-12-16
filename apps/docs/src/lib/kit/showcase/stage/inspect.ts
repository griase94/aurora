// The token inspector's reading of one element: size, padding, radius, type,
// and fill/text/edge/shadow mapped to token NAMES. A token utility class on
// the element wins (bg-primary-strong → --primary-strong); otherwise the
// value is matched against every live token, ranked; nothing matching reads
// as "derived". Contrast is text over the effective surface beneath it.
import {
  contrast,
  gradientStops,
  hex,
  liveTokenNames,
  over,
  toRgba,
  tokenColor,
  tokenValue,
  type RGBA,
  type ThemeId,
} from "../instruments/measure";

export interface Reading {
  label: string;
  size: string;
  padding: string;
  radius: { value: string; token: string | null };
  type: string;
  fill: TokenRead;
  text: TokenRead;
  edge: TokenRead;
  shadow: TokenRead;
  contrast: { ratio: number; min: boolean } | null;
}
export interface TokenRead {
  value: string;
  swatch: string | null;
  tokens: string[];
  from: "class" | "value" | "derived" | "none";
}

const cache: Partial<Record<ThemeId, Map<string, string[]>>> = {};
let names: string[] | null = null;
function tokenNames(): string[] {
  return (names ??= liveTokenNames().filter((n) => !n.startsWith("--sc-")));
}

/** hex → token names that resolve to it in a theme, best first. */
function byValue(theme: ThemeId): Map<string, string[]> {
  const hit = cache[theme];
  if (hit) return hit;
  const m = new Map<string, string[]>();
  for (const n of tokenNames()) {
    const v = tokenValue(n, theme);
    if (!/^(#|rgb|hsl|oklch|oklab|color\(|color-mix)/i.test(v)) continue;
    const c = tokenColor(n, theme);
    if (!c || c.a === 0) continue;
    const k = hex(c);
    const list = m.get(k) ?? [];
    list.push(n);
    m.set(k, list);
  }
  const rank = (n: string) =>
    (n.startsWith("--color-") ? 20 : 0) +
    (n.startsWith("--sidebar") ? 15 : 0) +
    (n.includes("pill") ? 5 : 0) +
    n.length / 10;
  for (const [k, v] of m)
    m.set(
      k,
      v.sort((a, b) => rank(a) - rank(b)),
    );
  cache[theme] = m;
  return m;
}

/**
 * What a `rounded-*` class names, by step: the kit's role token, with the
 * Tailwind step in parentheses where it aliases one. Mirrors app.css's
 * `@theme` radius lines; atlas-inspect-radius.test.ts holds the two
 * together, so a retuned step cannot leave the inspector naming a stale token.
 */
export const RADIUS_LADDER: Record<string, string> = {
  inner: "--au-radius-inner",
  control: "--au-radius-control",
  surface: "--au-radius-surface",
  stage: "--au-radius-stage",
  nested: "--radius-nested",
  sm: "--au-radius-inner (sm)",
  md: "--radius-md (nested corners)",
  lg: "--au-radius-control (lg)",
  xl: "--au-radius-surface (xl)",
  "2xl": "--au-radius-surface (2xl)",
  "3xl": "--au-radius-stage (3xl)",
  "4xl": "full",
  full: "full",
};

export function themeOf(el: Element): ThemeId {
  const t = el.closest("[data-kit-theme]")?.getAttribute("data-kit-theme");
  if (t === "night" || t === "day") return t;
  return document.documentElement.classList.contains("dark") ? "night" : "day";
}

/** Classes with no variant prefix (hover:, md:, dark: …). */
function baseClasses(el: Element): string[] {
  const all = (el.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
  return all.filter((c) => {
    let depth = 0;
    for (const ch of c) {
      if (ch === "[" || ch === "(") depth++;
      else if (ch === "]" || ch === ")") depth--;
      else if (ch === ":" && depth === 0) return false;
    }
    return true;
  });
}

const SIZE_WORDS =
  /^(xs|sm|base|lg|xl|\d?xl|\d+xl|left|right|center|justify|start|end|wrap|nowrap|balance|pretty|clip|ellipsis)$/;

function tokenFor(word: string, known: Set<string>): string | null {
  const w = word.replace(/\/\d+$/, "");
  if (known.has(`--${w}`)) return `--${w}`;
  if (known.has(`--color-${w}`)) return `--color-${w}`;
  return null;
}

function fromClasses(el: Element) {
  const known = new Set(tokenNames());
  const out = {
    fill: [] as string[],
    text: [] as string[],
    edge: [] as string[],
    shadow: [] as string[],
    radius: null as string | null,
  };
  for (const c of baseClasses(el)) {
    const vars = c.match(/--[a-z0-9-]+/g) ?? [];
    const alpha = /\/(\d+)$/.exec(c)?.[1];
    const tag = (n: string) => (alpha ? `${n} @ ${alpha} %` : n);
    if (/^bg-|^\[background/.test(c)) {
      if (vars.length) out.fill.push(...vars.map(tag));
      else {
        const t = tokenFor(c.slice(3), known);
        if (t) out.fill.push(tag(t));
      }
    } else if (/^text-|^\[color/.test(c)) {
      if (vars.length) out.text.push(...vars.map(tag));
      else if (!SIZE_WORDS.test(c.slice(5)) && !/^text-\[/.test(c)) {
        const t = tokenFor(c.slice(5), known);
        if (t) out.text.push(tag(t));
      }
    } else if (/^(border|ring|outline)-/.test(c)) {
      if (vars.length) out.edge.push(...vars.map(tag));
      else {
        const t = tokenFor(c.replace(/^(border|ring|outline)-/, ""), known);
        if (t) out.edge.push(tag(t));
      }
    } else if (/^shadow-/.test(c)) {
      if (vars.length) out.shadow.push(...vars);
      else {
        const t =
          tokenFor(c.slice(7), known) ??
          (known.has(`--shadow-${c.slice(7)}`)
            ? `--shadow-${c.slice(7)}`
            : null);
        if (t) out.shadow.push(t);
      }
    } else if (/^rounded/.test(c)) {
      // The kit's radius roles (foundations.css) and the Tailwind steps
      // app.css maps onto them; a side or corner prefix reads the same.
      const k =
        c.replace(
          /^rounded-?(?:(?:t|r|b|l|s|e|tl|tr|bl|br|ss|se|es|ee)-)?/,
          "",
        ) || "DEFAULT";
      out.radius = RADIUS_LADDER[k] ?? vars[0] ?? null;
    }
  }
  // One row per token: a class may name one twice (the primary's own-fill
  // layer is `linear-gradient(var(--x), var(--x))`), and the card keys rows by name.
  for (const k of ["fill", "text", "edge", "shadow"] as const)
    out[k] = [...new Set(out[k])];
  return out;
}

/**
 * The theme tokens a rendered specimen reaches through its utility classes
 * (fill, text, edge, shadow), in first-seen order. For components whose
 * Handbook page lists no tokens: what the code paints with, read from the
 * code as rendered, never typed (polish: "names no tokens of its own" was
 * false on AgingRail, Badge and ChevronSlide).
 */
export function tokensIn(root: Element): string[] {
  const seen = new Set<string>();
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (el.closest("[data-chrome]")) continue;
    const r = fromClasses(el);
    for (const t of [...r.fill, ...r.text, ...r.edge, ...r.shadow]) {
      const name = t.replace(/ @ \d+ %$/, "");
      if (!name.startsWith("--sc-")) seen.add(name);
    }
  }
  return [...seen];
}

function colorRead(
  css: string,
  theme: ThemeId,
  classTokens: string[],
): TokenRead {
  const c = toRgba(css);
  if (!c || c.a === 0)
    return {
      value: "",
      swatch: null,
      tokens: classTokens,
      from: classTokens.length ? "class" : "none",
    };
  const h = hex(c);
  if (classTokens.length)
    return { value: h, swatch: h, tokens: classTokens, from: "class" };
  const opaque = c.a >= 1 ? h : hex({ ...c, a: 1 });
  const hits = byValue(theme).get(h) ?? byValue(theme).get(opaque) ?? [];
  return {
    value: h,
    swatch: h,
    tokens: hits.slice(0, 2),
    from: hits.length ? "value" : "derived",
  };
}

/** The surface under an element: a flat colour, or a gradient's stops. */
function surfaceUnder(el: Element): RGBA[] {
  const stack: RGBA[] = [];
  let grad: RGBA[] | null = null;
  for (let n: Element | null = el; n; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (
      !grad &&
      cs.backgroundImage &&
      cs.backgroundImage.includes("gradient")
    ) {
      const stops = gradientStops(cs.backgroundImage).map((s) => s.color);
      if (stops.length) grad = stops;
      if (stops.every((s) => s.a >= 1)) break;
    }
    const c = toRgba(cs.backgroundColor);
    if (c && c.a > 0) {
      stack.push(c);
      if (c.a >= 1) break;
    }
  }
  let base: RGBA = { r: 255, g: 255, b: 255, a: 1 };
  const opaque = stack.findIndex((c) => c.a >= 1);
  if (opaque >= 0) base = stack[opaque]!;
  for (let i = (opaque >= 0 ? opaque : stack.length) - 1; i >= 0; i--)
    base = over(stack[i]!, base);
  if (grad) return grad.map((g) => over(g, base));
  return [base];
}

export function read(el: Element): Reading {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const theme = themeOf(el);
  const cls = fromClasses(el);
  const px = (v: string) => String(Math.round(parseFloat(v) || 0));
  const pad = [
    cs.paddingTop,
    cs.paddingRight,
    cs.paddingBottom,
    cs.paddingLeft,
  ].map(px);
  const padding = pad.every((p) => p === pad[0])
    ? `${pad[0]}`
    : pad[0] === pad[2] && pad[1] === pad[3]
      ? `${pad[0]} ${pad[1]}`
      : pad.join(" ");

  const fillCss =
    cs.backgroundImage !== "none" && cs.backgroundImage.includes("gradient")
      ? null
      : cs.backgroundColor;
  const fill: TokenRead = fillCss
    ? colorRead(fillCss, theme, cls.fill)
    : {
        value: "gradient",
        swatch: null,
        tokens: cls.fill,
        from: cls.fill.length ? "class" : "derived",
      };
  if (!fillCss) {
    const stops = gradientStops(cs.backgroundImage);
    fill.swatch = `linear-gradient(90deg, ${stops.map((s) => hex(s.color)).join(", ")})`;
  }
  const text = colorRead(cs.color, theme, cls.text);
  const bw = parseFloat(cs.borderTopWidth) || 0;
  const edge: TokenRead =
    bw > 0 && toRgba(cs.borderTopColor)?.a
      ? colorRead(cs.borderTopColor, theme, cls.edge)
      : cls.edge.length
        ? { value: "", swatch: null, tokens: cls.edge, from: "class" }
        : { value: "", swatch: null, tokens: [], from: "none" };
  const shadow: TokenRead =
    cs.boxShadow && cs.boxShadow !== "none"
      ? {
          value:
            cs.boxShadow.length > 44
              ? cs.boxShadow.slice(0, 42) + "…"
              : cs.boxShadow,
          swatch: null,
          tokens: cls.shadow,
          from: cls.shadow.length ? "class" : "derived",
        }
      : { value: "", swatch: null, tokens: [], from: "none" };

  // Contrast: only where the element itself carries text.
  let ratio: Reading["contrast"] = null;
  const hasText = Array.from(el.childNodes).some(
    (n) => n.nodeType === 3 && n.textContent?.trim(),
  );
  if (hasText) {
    const fg = toRgba(cs.color);
    if (fg) {
      const surf = surfaceUnder(el);
      const ratios = surf.map((s) => contrast(over(fg, s), s));
      ratio = { ratio: Math.min(...ratios), min: surf.length > 1 };
    }
  }

  // Named as a builder writes it: "Button · primary · cta", from the kit's
  // own data attributes, never "button · button".
  const tag = el.tagName.toLowerCase();
  const slot = el.getAttribute("data-slot");
  const pascal = (s: string) =>
    s.replace(/(^|-)([a-z])/g, (_, __, ch: string) => ch.toUpperCase());
  const facets = ["data-variant", "data-tone", "data-size", "data-button-size"]
    .map((a) => el.getAttribute(a))
    .filter((v): v is string => !!v);
  const label = slot
    ? [pascal(slot), ...facets].join(" · ")
    : facets.length
      ? [tag, ...facets].join(" · ")
      : tag;
  // The type role the size comes from: the nearest text-<role> class, or the
  // Tailwind size it was written with and no role (Button's text-sm).
  const ROLES =
    /^text-(micro|meta|body|lead|title-s|title|display|figure-s|figure|figure-xl)$/;
  const SIZES = /^text-(xs|sm|base|lg|xl|[2-9]xl)$/;
  let typeClass = "";
  let roleName = "";
  for (let a: Element | null = el; a && !typeClass; a = a.parentElement) {
    for (const c of a.classList) {
      const k = c.replace(/^.*:/, "");
      if (ROLES.test(k)) {
        typeClass = k;
        roleName = k;
        break;
      }
      if (SIZES.test(k)) {
        typeClass = k;
        break;
      }
    }
    if (a.hasAttribute("data-specimen")) break;
  }
  const role = typeClass
    ? roleName
      ? typeClass
      : `${typeClass} · no role`
    : "";
  return {
    label,
    size: `${Math.round(r.width)} × ${Math.round(r.height)}`,
    padding,
    // A radius of half the short side or more draws a pill: the number
    // (33554400 px for a `full` class) says nothing, the word does.
    radius:
      parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2 &&
      r.width > 0
        ? {
            value: "full",
            token: cls.radius && cls.radius !== "full" ? cls.radius : null,
          }
        : { value: `${px(cs.borderTopLeftRadius)}\u00a0px`, token: cls.radius },
    type: `${px(cs.fontSize)}/${cs.lineHeight === "normal" ? "normal" : px(cs.lineHeight)} · ${cs.fontWeight}${role ? ` · ${role}` : ""}`,
    fill,
    text,
    edge,
    shadow,
    contrast: ratio,
  };
}
