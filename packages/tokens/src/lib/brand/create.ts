/**
 * `createBrand`: a complete, contrast-checked theme from two seed colours.
 *
 * Pure and isomorphic: no DOM, no clock, no randomness. The same input gives
 * the same CSS and the same hash on one JavaScript engine, so a server can
 * cache a tenant's brand by its hash. Across engines (Node, an edge runtime,
 * a browser) `Math.cos`, `Math.sin` and `**` may differ in the last bit; a
 * solver decision that sits exactly on a boundary could then land one 8-bit
 * step apart. Serve the stylesheet the server built rather than rebuilding
 * it in the client and trusting the hash to match.
 *
 * How it works
 * 1. Ramps. Each hue (neutral, primary, accent) becomes twelve OKLCH steps
 *    for Light and twelve for Dark. Lightness follows a fixed curve per mode
 *    (Dark is its own curve, not Light upside down) and the seed takes the
 *    step whose lightness is nearest its own, so every ramp is monotone in
 *    lightness. Chroma is a share of what sRGB can show at that lightness
 *    and hue, so a ramp is equally vivid from end to end and never leaves
 *    the gamut. Yellows turn toward amber as they darken (`warmHue`), so a
 *    dark yellow step is never olive. The ramps are data (`brand.ramps`):
 *    the stylesheet carries the roles, not the ramps.
 * 2. Roles. Every slot of the brand contract is filled from the neutral ramp
 *    and from the seeds: the seed stays the identity colour, the button fill
 *    is the seed moved just far enough for its label and to stand off the
 *    card, text tiers are solved against the surfaces they sit on.
 * 3. The contract. Every text and UI pair (contract.ts) is measured on the
 *    colours a browser will paint. A pair that misses WCAG AA moves the
 *    lightness of the role that may move, and the move is reported. A pair
 *    that still fails after the last round is an `error` diagnostic.
 *
 * Status tones are not the brand's: critical stays red in every brand. Where
 * a status text would miss its ratio on a brand surface, the surface moves.
 */
import { renderBrandCss } from "../generate.js";
import {
  AURORA_TOKENS,
  BRAND_SLOT_NAMES,
  DEFAULT_BRAND_VALUES,
} from "../tokens/index.js";
import {
  LOOK_AXES,
  type BrandValue,
  type BrandValues,
} from "../tokens/types.js";
import {
  alphaOf,
  contrast,
  deltaE,
  hex,
  hueDistance,
  inSrgb,
  maxChroma,
  mixOklab,
  parseColor,
  rgbUnit,
  round,
  withAlpha,
  type Lch,
} from "./color.js";
import {
  MINIMUM,
  brandTokenMaps,
  checkContrast,
  colorStops,
  groundName,
  toneSetName,
  type PairResult,
} from "./contract.js";
import { flatten, resolveColor, toHex, type Mode } from "./resolve.js";

/** Typefaces a brand may choose: stacks of installed faces, nothing to load. */
export const BRAND_FONTS = {
  inter:
    '"Inter Variable", "Inter Fallback", ui-sans-serif, system-ui, sans-serif',
  system:
    'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
  humanist:
    'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif',
  geometric:
    'Avenir, Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif',
  rounded:
    'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", Calibri, source-sans-pro, sans-serif',
  serif: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, serif',
  slab: 'Rockwell, "Rockwell Nova", "Roboto Slab", "DejaVu Serif", "Sitka Small", serif',
} as const;

export type BrandFont = keyof typeof BRAND_FONTS;
export type BrandRadius = "sharp" | "default" | "round";
export type BrandGround = "flat" | "wash";
export type BrandMode = "system" | "light" | "dark";

export interface BrandLogo {
  /** URL of the logo on a light ground. */
  light: string;
  /** URL of the logo on a dark ground; the light one when absent. */
  dark?: string;
  /** URL of the square mark, for narrow places. */
  mark?: string;
  /** What a screen reader says for it. */
  alt: string;
}

/**
 * What a tenant may choose: an id and at most eight inputs.
 *
 * @experimental The list of inputs is not final: the owner still rules on
 * how much a tenant may change.
 */
export interface BrandInput {
  /** The brand's id: the value of `data-aurora-brand`. Letters, digits, `-`, `_`. */
  id: string;
  /** The seed: any CSS colour. It stays the brand's identity colour. */
  primary: string;
  /**
   * A second seed for the button duo, the brand ramp and the selection ink.
   * Without it the button is one flat fill and a neighbouring hue is derived.
   */
  accent?: string;
  /** How the greys lean: a hue (default: the primary's) and a chroma 0 to 0.04. */
  neutral?: { hue?: number; chroma?: number };
  /** The corner scale. */
  radius?: BrandRadius;
  /** A typeface from the curated list. */
  font?: BrandFont;
  /** The page ground: one flat surface, or a wash drawn from the seeds. */
  ground?: BrandGround;
  /** Light and Dark by system preference, or pinned to one. */
  mode?: BrandMode;
  /** The logo. Not part of the stylesheet; handed on for the app's mark. */
  logo?: BrandLogo;
}

export type DiagnosticCode =
  | "fill-moved"
  | "on-colour"
  | "light-fill-deepened"
  | "dark-fill-lifted"
  | "text-moved"
  | "surface-moved"
  | "edge-strengthened"
  | "partner-moved"
  | "tint-moved"
  | "ink-ladder-kept"
  | "ground-moved"
  | "gamut-mapped"
  | "accent-derived"
  | "identity-low-contrast"
  | "status-collision"
  | "alpha-dropped"
  | "contract-failed";

export interface BrandDiagnostic {
  code: DiagnosticCode;
  /**
   * `adjusted`: the generator moved a value. `advisory`: it only says so.
   * `error`: a pair of the contract still fails; do not ship the brand.
   */
  level: "adjusted" | "advisory" | "error";
  /** The role it concerns, with dashes: `--au-primary-fill`. */
  role: string;
  mode: Mode | "both";
  /** One English sentence a settings screen can show. */
  message: string;
  /** The value before the generator's first move. */
  from?: string;
  /**
   * The value the brand ships: `brand.roles[mode][role]` (both modes for
   * `"both"`). A role the solver moves in several rounds has one diagnostic,
   * from its first value to its last.
   */
  to?: string;
}

/** Solid colours of one mode, for a mail template. */
export interface BrandMailColors {
  /** Every colour role, `--au-…` to `#rrggbb`, translucent ones flattened over the card. */
  tokens: Record<string, string>;
  /** The colour stops of the page ground. */
  wash: string[];
  /** One solid colour for the page ground: the mean of its stops in OKLab. */
  washMean: string;
}

/** A colour as 0..1 channels. */
export type Rgb01 = [number, number, number];

/** Colours and the typeface for a PDF renderer (paper is always light). */
export interface BrandPdfColors {
  paper: Rgb01;
  ink: Rgb01;
  muted: Rgb01;
  rule: Rgb01;
  primary: Rgb01;
  onPrimary: Rgb01;
  primaryText: Rgb01;
  tint: Rgb01;
  /**
   * The curated typeface's key (`inter`, `serif` …): a PDF renderer cannot
   * resolve a CSS family name, so it maps the key to a font file it embeds.
   */
  font: BrandFont;
}

export interface Brand {
  id: string;
  /** The mode policy the tenant chose; the app stamps `data-aurora-mode`. */
  mode: BrandMode;
  logo?: BrandLogo;
  /** One stylesheet: `[data-aurora-brand="id"] { … }`, unlayered. */
  css: string;
  /** A hash of the stylesheet: the cache key and the name of an immutable URL. */
  hash: string;
  /** The brand's value for every slot of the brand contract. */
  values: BrandValues;
  /**
   * The twelve steps of each hue, `#rrggbb`, monotone in lightness. Data,
   * not CSS: the stylesheet carries the roles only (`brandRefs` turns the
   * ramps into `--au-ref-*` values for a tool that wants them).
   */
  ramps: Record<"neutral" | "primary" | "accent", Record<Mode, string[]>>;
  /** Every colour role resolved per mode: `--au-…` to `#rrggbb` or `rgb(… / a)`. */
  roles: Record<Mode, Record<string, string>>;
  mail: Record<Mode, BrandMailColors>;
  pdf: BrandPdfColors;
  /**
   * What the generator moved and why, what it only warns about, and (level
   * `error`) any pair of the contract that still fails.
   */
  diagnostics: BrandDiagnostic[];
  /** Every pair of the contrast contract with its measured ratio. */
  contrast: PairResult[];
}

// ── ramps ──────────────────────────────────────────────────────────────────

// Lightness per step. 1–2 grounds, 3–5 component fills, 6–8 edges, 9–10
// solids, 11–12 text. Dark is its own curve. Both are strictly monotone.
const LIGHT_L = [
  0.995, 0.982, 0.968, 0.94, 0.915, 0.885, 0.84, 0.77, 0.64, 0.58, 0.5, 0.21,
];
const DARK_L = [
  0.165, 0.21, 0.245, 0.275, 0.305, 0.34, 0.39, 0.46, 0.56, 0.62, 0.78, 0.94,
];
// Share of the seed's relative chroma per step: quiet grounds, full solids.
const CHROMA = [0.08, 0.16, 0.3, 0.42, 0.52, 0.6, 0.7, 0.85, 1, 1, 1, 0.6];

/**
 * The lightness of a hue's solid step: step 9 in Light, step 10 in Dark.
 * Tints, the brand edge and the text highlight mix from a colour here, so
 * they show on the card whether the seed is pale, mid or dark.
 */
const SOLID_L: Record<Mode, number> = { light: LIGHT_L[8]!, dark: DARK_L[9]! };

/**
 * How far the solver may move the tint's source toward the card before it
 * moves an ink instead: past this the tint would no longer show (ΔEok of the
 * tint from the card stays at or above about 0.025).
 */
const TINT_L_LIMIT: Record<Mode, number> = { light: 0.8, dark: 0.46 };

/** The least contrast between ink-2 and ink-3, so muted text reads as muted. */
export const INK_LADDER = 1.3;

/** Below this chroma a seed is a grey: it lends the neutrals no hue. */
const ACHROMATIC = 0.02;

/**
 * Below this chroma an ink does not carry a label by its hue. A chosen label
 * in it reads as a paler grey than the ones beside it, so as switched off: it
 * takes the strongest ink instead. Read off the solved ink of each mode, not
 * off the seed: a pale pink seed has a vivid ink in Light.
 */
const FAINT_HUE = 0.06;
const chosenInk = (p: { primaryText: Lch }): "ink1" | "primaryText" =>
  p.primaryText.c < FAINT_HUE ? "ink1" : "primaryText";

/**
 * How much of a colour is hue: none up to a chroma of 0.02, all from
 * FAINT_HUE. What a grey may not do (glow, stand as a link in the grey of
 * muted text) fades in between instead of turning over at one value. The
 * icon tile of EmptyState has the same share in CSS.
 */
const hueShare = (c: number): number =>
  Math.min(1, Math.max(0, (c - ACHROMATIC) / (FAINT_HUE - ACHROMATIC)));

/**
 * The lightness of links and brand text in an ink without a hue: near ink-1,
 * and with what hue it has. At the usual one it is the grey of muted text.
 */
const FAINT_TEXT_L: Record<Mode, number> = { light: 0.28, dark: 0.92 };

/** Closer than this (OKLab) a chosen ground and a row under a pointer look the same. */
const CHOSEN_STEP = 0.016;

/**
 * A yellow's hue at a darker lightness: it turns toward amber (70°) the
 * further it darkens, all the way after a drop of 0.45, because a yellow
 * held at its own hue goes olive in the dark. Only hues near yellow turn
 * (full weight from 85° to 115°, fading to none at 75° and 125°); lighter
 * steps keep the seed's hue. Deterministic: a function of the three inputs.
 */
export function warmHue(hue: number, fromL: number, toL: number): number {
  const weight =
    Math.min(1, Math.max(0, (hue - 75) / 10)) *
    Math.min(1, Math.max(0, (125 - hue) / 10));
  const drop = Math.max(0, fromL - toL);
  return hue - weight * (hue - 70) * Math.min(1, drop / 0.45);
}

/**
 * A seed's colour at another lightness: the same share of what sRGB can
 * show there, a yellow turned toward amber as it darkens.
 */
function tone(seed: Lch, l: number, chromaShare = 1): Lch {
  const share = Math.min(1, seed.c / Math.max(maxChroma(seed.l, seed.h), 1e-4));
  const h = warmHue(seed.h, seed.l, l);
  return inSrgb({ l, c: chromaShare * share * maxChroma(l, h), h });
}

/** The step whose curve lightness is nearest the seed's: where the seed sits. */
function seedStep(seed: Lch, ls: readonly number[]): number {
  let best = 0;
  ls.forEach((l, i) => {
    if (Math.abs(l - seed.l) < Math.abs(ls[best]! - seed.l)) best = i;
  });
  return best;
}

/**
 * Chroma rises to one peak and falls after it (a dip of `slack` is noise):
 * the shape that gives every step its meaning (quiet grounds, full solids).
 */
export function chromaIsUnimodal(chroma: readonly number[], slack = 0.004) {
  const peak = chroma.indexOf(Math.max(...chroma));
  return chroma.every((c, i) =>
    i === 0
      ? true
      : i <= peak
        ? c >= chroma[i - 1]! - slack
        : c <= chroma[i - 1]! + slack,
  );
}

/**
 * A hue's twelve steps. The seed takes the step nearest its lightness only
 * where its chroma fits the curve there; a pale but vivid seed (pure yellow
 * on a ground step) would break the chroma curve and the step's meaning, so
 * the curve keeps its value and the seed stays `--au-identity` alone.
 */
function ramp(seed: Lch, mode: Mode): Lch[] {
  const ls = mode === "light" ? LIGHT_L : DARK_L;
  const curve = ls.map((l, i) => tone(seed, l, CHROMA[i]!));
  const at = seedStep(seed, ls);
  const withSeed = curve.map((c, i) => (i === at ? inSrgb(seed) : c));
  return chromaIsUnimodal(
    withSeed.map((c) => c.c),
    0.002,
  )
    ? withSeed
    : curve;
}

function neutralRamp(hue: number, chroma: number, mode: Mode): Lch[] {
  const ls = mode === "light" ? LIGHT_L : DARK_L;
  return ls.map((l, i) => {
    // The palest and the darkest steps carry less of the tint.
    const fade = i < 2 || i === 11 ? 0.6 : 1;
    return inSrgb({ l, c: chroma * fade, h: hue });
  });
}

// ── solving ────────────────────────────────────────────────────────────────

/**
 * Above this lightness a fill takes dark ink: the crossover where white text
 * stops scoring higher than dark text on a neutral ground.
 */
const LIGHT_FILL_FROM = 0.73;

/** A little above the bar, so 8-bit rounding never lands a pair below it. */
const MARGIN = 0.08;

/**
 * Move a colour's lightness in one direction, as little as needed, until it
 * holds `min` against every ground. Chroma is kept as a share of the gamut.
 * With `family` (a seed), every candidate is that seed's `tone`, so a yellow
 * turns toward amber as the solver darkens it.
 */
function solve(
  start: Lch,
  grounds: readonly string[],
  min: number,
  direction: "darker" | "lighter",
  family?: Lch,
): Lch {
  const ok = (v: Lch) =>
    grounds.every((g) => contrast(hex(v), g) >= min + MARGIN);
  if (ok(start)) return inSrgb(start);
  const share = Math.min(
    1,
    start.c / Math.max(maxChroma(start.l, start.h), 1e-4),
  );
  const at = (l: number): Lch =>
    family
      ? tone(family, l)
      : inSrgb({ l, c: share * maxChroma(l, start.h), h: start.h });
  const end = direction === "darker" ? 0 : 1;
  if (!ok(at(end))) return at(end);
  let near = start.l;
  let far = end;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    if (ok(at(mid))) far = mid;
    else near = mid;
  }
  return at(far);
}

/** Which way a foreground must move to gain contrast against a ground. */
const away = (ground: string): "darker" | "lighter" =>
  contrast("#ffffff", ground) > contrast("#000000", ground)
    ? "lighter"
    : "darker";

// ── the model ──────────────────────────────────────────────────────────────

/** The lightness of the overlay surface in Dark, at most. */
const OVERLAY_DARK_L = 0.255;

/** The colours the solver may still move, per mode. */
interface Palette {
  surface: Lch;
  raised: Lch;
  overlay: Lch;
  sunken: Lch;
  hover: Lch;
  hero: Lch;
  ink1: Lch;
  ink2: Lch;
  ink3: Lch;
  ink4: Lch;
  fill: Lch;
  on: string;
  partner: Lch;
  primaryText: Lch;
  selection: Lch;
  openMark: Lch;
  /** The lightness the brand tint's source is taken at from the ramps. */
  tintL: number;
  wash: Lch[];
  strong: Lch[];
  fieldEdge: number;
  fieldEdgeHover: number;
  controlEdge: number;
}

const SURFACE_KEYS = [
  "surface",
  "raised",
  "overlay",
  "sunken",
  "hover",
  "hero",
] as const;

const RADII: Record<BrandRadius, [string, string, string, string]> = {
  sharp: ["2px", "4px", "6px", "10px"],
  default: ["6px", "10px", "14px", "24px"],
  round: ["10px", "14px", "20px", "32px"],
};

/** The Light fill of every status tone, per set of status tones. */
const STATUS_HUES = LOOK_AXES.tones.presets.map((tones) => {
  const { light } = brandTokenMaps({}, AURORA_TOKENS, { tones });
  return {
    tones,
    hues: ["critical", "warn", "success", "info"].map((tone): [string, Lch] => [
      tone,
      parseColor(toHex(resolveColor(`var(--au-${tone}-fill)`, light, "light"))),
    ]),
  };
});

const FNV64_OFFSET = 0xcbf29ce484222325n;
const FNV64_PRIME = 0x100000001b3n;
const MASK64 = 0xffffffffffffffffn;

/**
 * 64-bit FNV-1a over the UTF-8 bytes: 16 hex characters, synchronous and
 * the same on every runtime. A cache key and the name of an immutable URL,
 * not a security hash.
 */
export function fnv1a64(text: string): string {
  let h = FNV64_OFFSET;
  const eat = (byte: number) => {
    h ^= BigInt(byte);
    h = (h * FNV64_PRIME) & MASK64;
  };
  // UTF-8 by hand: no TextEncoder, so no DOM or Node typings are needed.
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) eat(cp);
    else if (cp < 0x800) {
      eat(0xc0 | (cp >> 6));
      eat(0x80 | (cp & 63));
    } else if (cp < 0x10000) {
      eat(0xe0 | (cp >> 12));
      eat(0x80 | ((cp >> 6) & 63));
      eat(0x80 | (cp & 63));
    } else {
      eat(0xf0 | (cp >> 18));
      eat(0x80 | ((cp >> 12) & 63));
      eat(0x80 | ((cp >> 6) & 63));
      eat(0x80 | (cp & 63));
    }
  }
  return h.toString(16).padStart(16, "0");
}

/** A colour as `oklch()` text, for a wide-gamut value sRGB cannot hold. */
const oklchText = (v: Lch) =>
  `oklch(${round(v.l, 4)} ${round(v.c, 4)} ${round(v.h, 2)})`;

const ld = (light: string, dark: string): BrandValue =>
  light === dark ? { light } : { light, dark };

/**
 * A brand's ramps as primitives (`au-ref-primary-9` …). `createBrand` keeps
 * them out of the stylesheet (no role reads them); a tool that wants them as
 * CSS passes these to `renderBrandCss({ refs })`.
 */
export function brandRefs(brand: Pick<Brand, "ramps">): BrandValues {
  const refs: Record<string, BrandValue> = {};
  for (const name of ["neutral", "primary", "accent"] as const)
    brand.ramps[name].light.forEach((c, i) => {
      refs[`au-ref-${name}-${i + 1}`] = ld(c, brand.ramps[name].dark[i]!);
    });
  return refs;
}

const oneOf = (list: readonly string[]) => list.map((v) => `"${v}"`).join(", ");

/**
 * Check a tenant's input before anything is built: a row from a database
 * may hold anything. Every field that is wrong throws one English sentence
 * that names the field and what it may be.
 */
function validate(input: BrandInput): void {
  const fail = (message: string): never => {
    throw new Error(`createBrand: ${message}`);
  };
  if (typeof input !== "object" || input === null)
    fail("the input must be an object");
  if (typeof input.id !== "string" || !/^[a-z0-9][a-z0-9_-]*$/i.test(input.id))
    fail(`id "${String(input.id)}" must be letters, digits, "-" or "_"`);
  if (typeof input.primary !== "string")
    fail(`primary must be a CSS colour string, not ${typeof input.primary}`);
  if (input.accent !== undefined && typeof input.accent !== "string")
    fail(`accent must be a CSS colour string, not ${typeof input.accent}`);
  const enums: Array<[keyof BrandInput, unknown, readonly string[]]> = [
    ["radius", input.radius, Object.keys(RADII)],
    ["font", input.font, Object.keys(BRAND_FONTS)],
    ["ground", input.ground, ["flat", "wash"]],
    ["mode", input.mode, ["system", "light", "dark"]],
  ];
  for (const [field, value, allowed] of enums)
    if (value !== undefined && !allowed.includes(value as string))
      fail(`${field} "${String(value)}" is not one of ${oneOf(allowed)}`);
  if (input.neutral !== undefined) {
    if (typeof input.neutral !== "object" || input.neutral === null)
      fail("neutral must be an object { hue?, chroma? }");
    for (const key of ["hue", "chroma"] as const) {
      const v = input.neutral[key];
      if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v)))
        fail(`neutral.${key} must be a finite number, not ${String(v)}`);
    }
    const chroma = input.neutral.chroma;
    if (chroma !== undefined && (chroma < 0 || chroma > 0.04))
      fail(`neutral.chroma ${chroma} must be between 0 and 0.04`);
  }
  if (input.logo !== undefined) {
    const logo = input.logo as unknown as Record<string, unknown>;
    if (typeof logo !== "object" || logo === null)
      fail("logo must be an object { light, alt, dark?, mark? }");
    for (const key of ["light", "alt"])
      if (typeof logo[key] !== "string") fail(`logo.${key} must be a string`);
    for (const key of ["dark", "mark"])
      if (logo[key] !== undefined && typeof logo[key] !== "string")
        fail(`logo.${key} must be a string when given`);
  }
}

export function createBrand(input: BrandInput): Brand {
  validate(input);
  /**
   * A diagnostic of a role the solver may move again. `finish` writes the
   * message once the brand is solved, from the value it ships (`to`).
   */
  type Draft = BrandDiagnostic & { finish?: (to: string) => string };
  const diagnostics: Draft[] = [];
  // The first note of a code, role and mode keeps its `from` and its reason;
  // its `to` and message are written from the shipped value at the end.
  const note = (d: Draft) => {
    if (
      !diagnostics.some(
        (x) => x.code === d.code && x.role === d.role && x.mode === d.mode,
      )
    )
      diagnostics.push(d);
  };
  const lightnessOf = (value: string) => round(parseColor(value).l, 2);

  // ── seeds ──
  for (const [field, value] of [
    ["primary", input.primary],
    ["accent", input.accent],
  ] as const) {
    if (value === undefined) continue;
    const alpha = alphaOf(value);
    if (alpha === 0)
      throw new Error(
        `createBrand: ${field} "${value}" is fully transparent: a brand colour needs a colour`,
      );
    if (alpha < 1)
      note({
        code: "alpha-dropped",
        level: "adjusted",
        role: field === "primary" ? "--au-identity" : "--au-primary-partner",
        mode: "both",
        message: `The ${field} colour was given at ${round(alpha, 2)} alpha; a brand colour is opaque, so the alpha was dropped.`,
        from: value,
      });
  }
  const seedRaw = parseColor(input.primary);
  const seed = inSrgb(seedRaw);
  if (deltaE(seedRaw, seed) > 0.02)
    note({
      code: "gamut-mapped",
      level: "adjusted",
      role: "--au-identity",
      mode: "both",
      message: `The primary colour is outside sRGB; its chroma was reduced from ${round(seedRaw.c)} to ${round(seed.c)} at the same lightness and hue (screens that show Display-P3 keep the original identity).`,
      from: input.primary,
      to: hex(seed),
    });

  let accent: Lch;
  // A seed outside sRGB keeps its wide-gamut value for screens that show
  // it: the identity and the gradient stops get a Display-P3 block.
  const accentRaw = input.accent ? parseColor(input.accent) : undefined;
  const wide = (raw: Lch | undefined) =>
    raw !== undefined && deltaE(raw, inSrgb(raw)) > 0.02;
  if (accentRaw) {
    accent = inSrgb(accentRaw);
    if (wide(accentRaw))
      note({
        code: "gamut-mapped",
        level: "adjusted",
        role: "--au-gradient-brand",
        mode: "both",
        message: `The accent colour is outside sRGB; its chroma was reduced from ${round(accentRaw.c)} to ${round(accent.c)} at the same lightness and hue (screens that show Display-P3 keep the original in the gradient).`,
        from: input.accent,
      });
  } else {
    // A neighbouring hue, turned away from the critical red so the second
    // colour never reads as a warning.
    const turn =
      Math.abs(hueDistance(seed.h + 50, 27)) >=
      Math.abs(hueDistance(seed.h - 50, 27))
        ? 50
        : -50;
    const h = (seed.h + turn + 360) % 360;
    const share = Math.min(
      1,
      seed.c / Math.max(maxChroma(seed.l, seed.h), 1e-4),
    );
    accent = inSrgb({ l: seed.l, c: share * maxChroma(seed.l, h), h });
    note({
      code: "accent-derived",
      level: "advisory",
      role: "--au-selection",
      mode: "both",
      message:
        seed.c < ACHROMATIC
          ? `No accent was given and the primary is a grey, so the accent is the same grey (${hex(accent)}).`
          : `No accent was given; a neighbouring hue (${Math.round(h)}°, ${hex(accent)}) was derived from the primary.`,
    });
  }
  // A grey seed lends the greys no hue: parseColor gives an achromatic
  // colour hue 0 (pink), so without a hue of their own its neutrals take at
  // most the seed's own chroma.
  const achromatic = seed.c < ACHROMATIC;
  const neutralHue = input.neutral?.hue ?? seed.h;
  const neutralChroma = Math.min(
    0.04,
    Math.max(
      0,
      input.neutral?.chroma ??
        (achromatic && input.neutral?.hue === undefined
          ? Math.min(0.012, seed.c)
          : 0.012),
    ),
  );
  const duo = input.accent !== undefined;

  const ramps = {
    neutral: {
      light: neutralRamp(neutralHue, neutralChroma, "light"),
      dark: neutralRamp(neutralHue, neutralChroma, "dark"),
    },
    primary: { light: ramp(seed, "light"), dark: ramp(seed, "dark") },
    accent: { light: ramp(accent, "light"), dark: ramp(accent, "dark") },
  };

  // ── roles from the ramps ──
  const WHITE: Lch = { l: 1, c: 0, h: neutralHue };
  // The dark on-colour is fixed across modes: the ink of the Light ramp.
  const DARK_ON = hex(ramps.neutral.light[11]!);
  const washOf = (mode: Mode): Lch[] => {
    const n = ramps.neutral[mode];
    if ((input.ground ?? "wash") === "flat")
      return [mode === "light" ? n[1]! : n[0]!];
    const l = mode === "light" ? 0.967 : 0.125;
    // A stop is never more colourful than the seed it comes from: a grey
    // seed gives a grey wash.
    const stop = (h: number, dl: number, chroma: number) =>
      inSrgb({
        l: l + dl,
        c: Math.min(
          mode === "light" ? 0.028 : 0.035,
          maxChroma(l + dl, h),
          chroma,
        ),
        h,
      });
    const mid = (seed.h + hueDistance(accent.h, seed.h) / 2 + 360) % 360;
    return [
      stop(seed.h, 0, seed.c),
      stop(mid, mode === "light" ? -0.004 : -0.008, (seed.c + accent.c) / 2),
      stop(accent.h, mode === "light" ? 0.002 : -0.015, accent.c),
    ];
  };

  /** The fill must stand off the card at least this far, in Light and Dark. */
  const STANDOFF = MINIMUM.ui;

  function fillFor(
    mode: Mode,
    // `standOff`: the card and the page grounds a button can sit on.
    grounds: { standOff: readonly string[]; ink1: Lch },
  ): { fill: Lch; on: string } {
    // White on a fill up to the lightness where white still reads best,
    // dark ink above it: a pale seed keeps its colour instead of turning
    // into a muddy darkened one, and a vivid mid-tone keeps a white label.
    const white = solve(seed, ["#ffffff"], MINIMUM.text, "darker", seed);
    const ink = solve(seed, [DARK_ON], MINIMUM.text, "lighter", seed);
    const useWhite = seed.l <= LIGHT_FILL_FROM;
    let fill = useWhite ? white : ink;
    let on = useWhite ? "#ffffff" : DARK_ON;
    if (!useWhite)
      note({
        code: "on-colour",
        level: "adjusted",
        role: "--au-primary-on",
        mode,
        message: "",
        finish: (to) =>
          to === "#ffffff"
            ? "The primary is light, so its label started as dark ink; standing the fill off the card deepened it far enough for a white label."
            : `The primary is light, so its label is dark ink: white would have needed the fill darkened from lightness ${round(seed.l, 2)} to ${round(white.l, 2)}.`,
      });
    if (Math.abs(fill.l - seed.l) > 0.01)
      note({
        code: "fill-moved",
        level: "adjusted",
        role: "--au-primary-fill",
        mode,
        message: "",
        from: hex(seed),
        finish: (to) =>
          `The button fill was ${lightnessOf(to) < seed.l ? "darkened" : "lightened"} from lightness ${round(seed.l, 2)} to ${lightnessOf(to)} so its label holds 4.5:1; the seed stays the identity colour.`,
      });
    const standing = Math.min(
      ...grounds.standOff.map((g) => contrast(hex(fill), g)),
    );
    if (standing >= STANDOFF + MARGIN) return { fill, on };

    // The fill would melt into the card (a pale seed in Light, a dark one in
    // Dark): it moves away from the card until it stands 3:1 off it, and
    // its label follows. A grey seed takes the ink instead: near-black in
    // Light, near-white in Dark, the convention of a black brand.
    const out = mode === "light" ? "darker" : "lighter";
    const before = fill;
    if (achromatic) {
      fill = grounds.ink1;
      on = mode === "light" ? "#ffffff" : DARK_ON;
    } else {
      const stood = solve(fill, grounds.standOff, STANDOFF, out, seed);
      const holds = (c: Lch, label: string) =>
        contrast(hex(c), label) >= MINIMUM.text + MARGIN;
      // Moving away from the card, the label that matches the card loses
      // and the other one gains.
      const other = on === "#ffffff" ? DARK_ON : "#ffffff";
      if (holds(stood, on)) fill = stood;
      else if (holds(stood, other)) {
        fill = stood;
        on = other;
      } else {
        fill = solve(stood, [other], MINIMUM.text, out, seed);
        on = other;
      }
    }
    note({
      code: mode === "light" ? "light-fill-deepened" : "dark-fill-lifted",
      level: "adjusted",
      role: "--au-primary-fill",
      mode,
      message: "",
      from: hex(before),
      finish: (to) =>
        `In ${mode === "light" ? "Light" : "Dark"} the fill was ${mode === "light" ? "deepened" : "lifted"} from lightness ${round(before.l, 2)} to ${lightnessOf(to)}${achromatic ? " (the ink, for a grey seed)" : ""}: at ${round(standing, 1)}:1 it would not stand off the card and the page ground.`,
    });
    return { fill, on };
  }

  function paletteOf(mode: Mode): Palette {
    const n = ramps.neutral[mode];
    const light = mode === "light";
    const surfaces = light
      ? {
          surface: WHITE,
          raised: WHITE,
          overlay: WHITE,
          sunken: n[2]!,
          hover: n[2]!,
          hero: n[1]!,
        }
      : {
          surface: n[0]!,
          raised: n[1]!,
          // Not lighter than the default brand's: a menu and a dialog lay their
          // white step on it, and muted text has to read on that.
          overlay: { ...n[3]!, l: Math.min(n[3]!.l, OVERLAY_DARK_L) },
          sunken: n[2]!,
          hover: n[2]!,
          hero: n[2]!,
        };
    const wash = washOf(mode);
    const grounds = [
      ...SURFACE_KEYS.map((k) => hex(surfaces[k])),
      ...wash.map(hex),
    ];
    const raised = hex(surfaces.raised);
    const dir = light ? "darker" : "lighter";
    const inkChroma = Math.min(0.03, neutralChroma * 1.6);
    const ink = (l: number): Lch => inSrgb({ l, c: inkChroma, h: neutralHue });
    const ink1 = light ? n[11]! : ink(0.955);
    const { fill, on } = fillFor(mode, {
      standOff: [raised, hex(surfaces.hero), ...wash.map(hex)],
      ink1,
    });
    const onDir = on === "#ffffff" ? "darker" : "lighter";
    const partner = duo
      ? solve(tone(accent, fill.l), [on], MINIMUM.text, onDir, accent)
      : fill;
    const strong = [
      seed,
      { ...seed, h: (seed.h + hueDistance(accent.h, seed.h) / 2 + 360) % 360 },
      accent,
    ].map((c) =>
      solve(
        tone(c, Math.min(Math.max(c.l, 0.3), 0.8)),
        [on],
        MINIMUM.text,
        onDir,
        c,
      ),
    );
    const brandText = solve(
      tone(seed, light ? Math.min(seed.l, 0.55) : Math.max(seed.l, 0.72)),
      grounds.slice(0, 5),
      MINIMUM.text,
      dir,
      seed,
    );
    /** The less hue the ink has, the nearer to ink-1; never more colourful than it was. */
    const strongText = (): Lch => {
      const strongest = light
        ? Math.min(brandText.l, FAINT_TEXT_L.light)
        : Math.max(brandText.l, FAINT_TEXT_L.dark);
      const near = tone(
        seed,
        strongest + (brandText.l - strongest) * hueShare(brandText.c),
      );
      return inSrgb({ ...near, c: Math.min(near.c, brandText.c) });
    };
    return {
      ...surfaces,
      ink1,
      ink2: ink(light ? 0.34 : 0.84),
      ink3: solve(ink(light ? 0.52 : 0.69), grounds, MINIMUM.text, dir),
      ink4: solve(
        ink(light ? 0.64 : 0.58),
        [raised, hex(surfaces.hover)],
        MINIMUM.ui,
        dir,
      ),
      fill,
      on,
      partner,
      primaryText: brandText.c < FAINT_HUE ? strongText() : brandText,
      selection: solve(
        tone(
          accent,
          light ? Math.min(accent.l, 0.52) : Math.max(accent.l, 0.75),
        ),
        [raised],
        MINIMUM.text,
        dir,
        accent,
      ),
      openMark: solve(
        inSrgb({
          l: light ? 0.65 : 0.62,
          c: Math.min(0.04, neutralChroma * 2.2),
          h: neutralHue,
        }),
        [raised, hex(surfaces.hover)],
        MINIMUM.ui,
        dir,
      ),
      tintL: SOLID_L[mode],
      wash,
      strong,
      fieldEdge: light ? 0.48 : 0.34,
      fieldEdgeHover: light ? 0.72 : 0.55,
      controlEdge: light ? 0.5 : 0.45,
    };
  }

  const palette: Record<Mode, Palette> = {
    light: paletteOf("light"),
    dark: paletteOf("dark"),
  };

  // ── from the palette to the slots ──
  /**
   * The hue of the quiet surfaces: the greys' own hue at a chroma one can see.
   * Yellow and its neighbours go khaki when they are dark, so they share a
   * lighter amber; a brand without a hue takes a cool slate, since a plain
   * grey fill reads as switched off.
   */
  const quietSource = (mode: Mode): string => {
    const hueless =
      neutralChroma === 0 || (achromatic && input.neutral?.hue === undefined);
    const warm = !hueless && neutralHue > 55 && neutralHue < 125;
    const h = hueless ? 262 : warm ? 78 : neutralHue;
    const [l, c] =
      mode === "light"
        ? [warm ? 0.64 : 0.55, hueless ? 0.07 : 0.18]
        : [0.77, hueless ? 0.04 : 0.1];
    return hex(inSrgb({ l, c, h }));
  };
  /**
   * The brand tint's source: the seed's ramp at its solid step, not the raw
   * seed, so a white or pale seed in Light and a dark one in Dark still give
   * a tint that shows. Two seeds mix 30 % primary into the accent, as the
   * default brand's duo does.
   */
  const tintSource = (p: Palette, l = p.tintL): Lch =>
    duo ? mixOklab(tone(seed, l), tone(accent, l), 0.3) : tone(seed, l);
  /**
   * A brand colour in a gradient: itself where it shows on the card, else a
   * step of its ramp. In Dark a colour darker than the card never shows, a
   * black one included.
   */
  const shown = (c: Lch, mode: Mode): Lch =>
    deltaE(c, palette[mode].raised) >= 0.2 &&
    (mode === "light" || c.l > palette.dark.raised.l)
      ? c
      : tone(c, SOLID_L[mode]);
  /**
   * What the edge of a chosen row, the dot of the brand tone and the text
   * highlight mix from. They say something, so this colour stands 3:1 off the card: a
   * yellow in Light and a navy in Dark are a step of their ramp here.
   */
  const mixSource = (mode: Mode): Lch =>
    contrast(hex(seed), hex(palette[mode].raised)) >= MINIMUM.ui
      ? seed
      : tone(seed, SOLID_L[mode]);
  const wideMix = (mode: Mode): string =>
    mixSource(mode) === seed ? oklchText(seedRaw) : hex(mixSource(mode));

  function valuesOf(): Record<string, BrandValue> {
    const L = palette.light;
    const D = palette.dark;
    const edgeL = L.ink1;
    const white: Lch = { l: 1, c: 0, h: 0 };
    // In Dark a button and a chosen pill cast their own colour. A pale one
    // without a hue (a grey or near-black seed) would cast white smoke, so it
    // casts a shadow; its own colour comes in with its hue.
    const darkCast = (own: Lch): Lch =>
      own.l > LIGHT_FILL_FROM
        ? mixOklab(own, { l: 0, c: 0, h: 0 }, hueShare(own.c))
        : own;
    const chosenRole = (p: Palette) =>
      chosenInk(p) === "ink1" ? "var(--au-ink-1)" : "var(--au-primary-text)";
    const pair = (pick: (p: Palette) => Lch): BrandValue =>
      ld(hex(pick(L)), hex(pick(D)));
    const gradient = (
      angle: string,
      light: string[],
      dark: string[],
      stops?: string[],
    ) =>
      `linear-gradient(${angle}, ${light
        .map((c, i) => {
          const colour = c === dark[i] ? c : `light-dark(${c}, ${dark[i]})`;
          return stops?.[i] ? `${colour} ${stops[i]}` : colour;
        })
        .join(", ")})`;
    const washStops = L.wash.length === 1 ? undefined : ["0%", "52%", "100%"];
    const flatWash = (c: string[]) => (c.length === 1 ? [c[0]!, c[0]!] : c);
    const bottom = (p: Palette): Lch =>
      inSrgb({
        ...p.fill,
        l: p.fill.l + (p.on === "#ffffff" ? -0.035 : 0.035),
      });
    const deep = (p: Palette, l: number): Lch =>
      inSrgb({ l, c: Math.min(p.fill.c, 0.08), h: p.fill.h });
    const shade: Lch = inSrgb({
      l: 0.1,
      c: Math.min(0.02, neutralChroma * 1.5),
      h: neutralHue,
    });
    const [inner, control, surfaceRadius, stage] =
      RADII[input.radius ?? "default"];
    // The brand's gradients hold its exact colours. Only where the seed itself
    // would not show on the Dark card is what does not show a step of its ramp:
    // one stop lifted alone would run from a navy into a bright blue.
    const lifted = shown(seed, "dark") !== seed;
    const stop = (c: Lch, mode: Mode): Lch =>
      mode === "dark" && lifted ? shown(c, mode) : c;
    const brandStops = (mode: Mode) => [
      hex(stop(seed, mode)),
      hex(stop(L.strong[1]!, mode)),
      hex(stop(accent, mode)),
    ];
    const wideStops = (mode: Mode) => {
      const [from, middle, to] = brandStops(mode);
      // A lifted stop is the same colour on every screen.
      const exact = (raw: Lch, c: Lch) => wide(raw) && stop(c, mode) === c;
      return [
        exact(seedRaw, seed) ? oklchText(seedRaw) : from!,
        middle!,
        accentRaw && exact(accentRaw, accent) ? oklchText(accentRaw) : to!,
      ];
    };
    const softStops = (mode: Mode, alpha: number) =>
      [seed, L.strong[1]!, accent].map((c) => withAlpha(stop(c, mode), alpha));

    return {
      ...DEFAULT_BRAND_VALUES,
      "au-radius": { light: control },
      "au-radius-inner": { light: inner },
      "au-radius-control": { light: control },
      "au-radius-surface": { light: surfaceRadius },
      "au-radius-stage": { light: stage },
      "au-font-sans": { light: BRAND_FONTS[input.font ?? "inter"] },

      "au-surface": pair((p) => p.surface),
      "au-surface-raised": pair((p) => p.raised),
      "au-surface-overlay": pair((p) => p.overlay),
      "au-surface-sunken": pair((p) => p.sunken),
      "au-surface-hover": pair((p) => p.hover),
      "au-surface-hero": pair((p) => p.hero),
      "au-quiet-source": ld(quietSource("light"), quietSource("dark")),
      "au-surface-glass": ld(
        withAlpha(L.raised, 0.7),
        withAlpha(D.surface, 0.72),
      ),
      "au-surface-glass-bar": ld(
        withAlpha(L.raised, 0.88),
        withAlpha(D.surface, 0.9),
      ),
      "au-scrim": ld(withAlpha(L.ink1, 0.55), "rgb(0 0 0 / 0.66)"),
      "au-shell-ground": {
        light: gradient(
          "135deg",
          flatWash(L.wash.map(hex)),
          flatWash(D.wash.map(hex)),
          washStops,
        ),
      },

      "au-ink-1": pair((p) => p.ink1),
      "au-ink-2": pair((p) => p.ink2),
      "au-ink-3": pair((p) => p.ink3),
      "au-ink-4": pair((p) => p.ink4),

      "au-edge": ld(withAlpha(edgeL, 0.08), withAlpha(white, 0.1)),
      "au-edge-input": ld(withAlpha(edgeL, 0.1), withAlpha(white, 0.14)),
      "au-edge-hairline": ld(withAlpha(edgeL, 0.06), withAlpha(white, 0.07)),
      "au-field-edge-strong": ld(
        withAlpha(edgeL, L.fieldEdge),
        withAlpha(white, D.fieldEdge),
      ),
      "au-field-edge-hover-strong": ld(
        withAlpha(edgeL, L.fieldEdgeHover),
        withAlpha(white, D.fieldEdgeHover),
      ),
      "au-field-edge-readonly-strong": ld(
        withAlpha(edgeL, 0.2),
        withAlpha(white, 0.17),
      ),
      "au-control-edge": ld(
        withAlpha(edgeL, L.controlEdge),
        withAlpha(white, D.controlEdge),
      ),

      "au-identity": {
        light: hex(seed),
        ...(wide(seedRaw) ? { p3: { light: oklchText(seedRaw) } } : {}),
      },
      "au-primary-fill": pair((p) => p.fill),
      "au-primary-on": ld(L.on, D.on),
      "au-primary-text": pair((p) => p.primaryText),
      "au-primary-partner": pair((p) => p.partner),
      "au-primary-tint-source": pair(tintSource),
      "au-primary-mix-source": {
        ...ld(hex(mixSource("light")), hex(mixSource("dark"))),
        // The seed itself keeps its exact colour, a step of its ramp has none.
        ...(wide(seedRaw) && {
          p3: ld(wideMix("light"), wideMix("dark")),
        }),
      },
      // The chosen tint shares the brand tint's solved source: mixed from the
      // fill itself, it is a shade deeper, and mid-tone seeds left the chosen
      // label just under 4.5:1 on it. `withChosenGround` measures the result.
      "au-selected-tint-source": { light: "var(--au-primary-tint-source)" },
      "au-selected-text": ld(chosenRole(L), chosenRole(D)),
      "au-focus-ring": { light: "var(--au-primary-text)" },
      "au-selection": pair((p) => p.selection),
      "au-gradient-brand": {
        light: gradient("92deg", brandStops("light"), brandStops("dark"), [
          "",
          "55%",
          "",
        ]),
        ...(wide(seedRaw) || wide(accentRaw)
          ? {
              p3: {
                light: gradient(
                  "92deg",
                  wideStops("light"),
                  wideStops("dark"),
                  ["", "55%", ""],
                ),
              },
            }
          : {}),
      },
      "au-gradient-brand-strong": {
        light: gradient("92deg", L.strong.map(hex), D.strong.map(hex), [
          "",
          "55%",
          "",
        ]),
      },
      "au-gradient-brand-soft": {
        light: gradient(
          "92deg",
          softStops("light", 0.1),
          softStops("dark", 0.18),
        ),
      },
      "au-glow-brand": {
        light: `0 3px 10px ${withAlpha(seed, 0.3)}`,
        dark: `0 3px 14px ${withAlpha(darkCast(seed), 0.42)}`,
      },
      "au-button-primary-elev": {
        light: `var(--au-button-primary-lip), 0 1px 2px ${withAlpha(L.fill, 0.28)}, 0 6px 16px -6px ${withAlpha(L.partner, 0.34)}`,
        dark: `var(--au-button-primary-lip), 0 1px 2px rgb(0 0 0 / 0.5), 0 8px 20px -6px ${withAlpha(darkCast(D.fill), 0.44)}`,
      },
      "au-button-primary-elev-hover": {
        light: `var(--au-button-primary-lip), 0 2px 4px ${withAlpha(L.fill, 0.32)}, 0 12px 26px -8px ${withAlpha(L.partner, 0.46)}`,
        dark: `var(--au-button-primary-lip), 0 2px 4px rgb(0 0 0 / 0.55), 0 14px 30px -8px ${withAlpha(darkCast(D.fill), 0.58)}`,
      },
      "au-button-primary-press": {
        light: `0 1px 1px ${withAlpha(L.fill, 0.34)}, inset 0 2px 5px -1px ${withAlpha(deep(L, 0.22), 0.34)}`,
        dark: `0 1px 1px rgb(0 0 0 / 0.5), inset 0 2px 5px -1px ${withAlpha(deep(D, 0.12), 0.5)}`,
      },
      "au-pill-fill-on": {
        light: gradient(
          "180deg",
          [hex(L.fill), hex(bottom(L))],
          [hex(D.fill), hex(bottom(D))],
          ["0%", "100%"],
        ),
      },

      "au-tint-ground": {
        light: "var(--au-surface-raised)",
        dark: hex({ l: D.raised.l, c: 0, h: 0 }),
      },
      "au-open-mark": pair((p) => p.openMark),
      "au-chart-track": ld(withAlpha(edgeL, 0.06), withAlpha(white, 0.08)),
      "au-chart-baseline": ld(withAlpha(edgeL, 0.14), withAlpha(white, 0.14)),
      "au-chart-crosshair": ld(
        hex(ramps.neutral.light[6]!),
        hex(ramps.neutral.dark[7]!),
      ),

      ...Object.fromEntries(
        (
          [
            [1, "0 1px 2px", 0.55, "0 14px 32px -12px", 0.7],
            [2, "0 2px 4px", 0.55, "0 20px 44px -16px", 0.78],
            [3, "0 2px 6px", 0.6, "0 22px 48px -14px", 0.8],
            [4, "0 3px 8px", 0.6, "0 28px 64px -12px", 0.85],
          ] as const
        ).map(([n, key, a1, cast, a2]) => [
          `au-elev-${n}-drop`,
          {
            light: DEFAULT_BRAND_VALUES[`au-elev-${n}-drop`]!.light,
            dark: `${key} ${withAlpha(shade, a1)}, ${cast} ${withAlpha(shade, a2)}`,
          },
        ]),
      ),
    };
  }

  // ── the contract: measure, move, repeat ──
  /** Which palette entry a role is, when the solver may move it. */
  const MOVABLE: Record<string, keyof Palette> = {
    "au-ink-1": "ink1",
    "au-ink-2": "ink2",
    "au-ink-3": "ink3",
    "au-ink-4": "ink4",
    "au-field-placeholder": "ink3",
    "au-open-on-tint": "ink3",
    "au-neutral-on-tint": "ink2",
    "au-primary-text": "primaryText",
    "au-primary-on-tint": "primaryText",
    "au-focus-ring": "primaryText",
    "au-selection": "selection",
    "au-open-mark": "openMark",
  };
  const GROUND: Record<string, (typeof SURFACE_KEYS)[number]> = {
    "au-surface": "surface",
    "au-surface-raised": "raised",
    "au-surface-overlay": "overlay",
    "au-surface-sunken": "sunken",
    "au-surface-hover": "hover",
    "au-surface-hero": "hero",
  };
  const EDGE: Record<string, "fieldEdge" | "controlEdge"> = {
    "au-field-edge-strong": "fieldEdge",
    "au-control-edge": "controlEdge",
  };

  /** The modes whose chosen ground is a deeper step than the brand tint. */
  const deeper = new Set<Mode>();
  /**
   * The brand tint of a muted colour is nearly the grey a row takes under a
   * pointer, and of a grey exactly that: the chosen row and the pointed one
   * looked the same. There the chosen ground takes a stronger source, the
   * brand's own ramp further on until the two are told apart, so the ground
   * keeps the brand's hue. A brand with hardly any takes the muted ink.
   */
  function withChosenGround(
    all: Record<string, BrandValue>,
  ): Record<string, BrandValue> {
    const maps = brandTokenMaps(all);
    deeper.clear();
    const source = (mode: Mode): string => {
      const p = palette[mode];
      const ground = (name: string, from: string) => {
        const map = { ...maps[mode], "--au-selected-tint-source": from };
        const role = (n: string) => resolveColor(`var(--${n})`, map, mode);
        return parseColor(flatten(role(name), role("au-surface-raised")));
      };
      const pointed = ground("au-state-hover", "var(--au-primary-tint-source)");
      const apart = (from: string) =>
        deltaE(ground("au-selected-tint", from), pointed) >= CHOSEN_STEP;
      if (apart("var(--au-primary-tint-source)"))
        return "var(--au-primary-tint-source)";
      deeper.add(mode);
      if (tintSource(p).c >= FAINT_HUE)
        for (let n = 1; n <= 10; n++) {
          const l = p.tintL + n * (mode === "light" ? -0.02 : 0.02);
          const from = hex(tintSource(p, l));
          if (apart(from)) return from;
        }
      return "var(--au-ink-3)";
    };
    return {
      ...all,
      "au-selected-tint-source": ld(source("light"), source("dark")),
    };
  }

  let values = withChosenGround(valuesOf());
  const measureAll = (): PairResult[] =>
    checkContrast(values, { tones: LOOK_AXES.tones.presets });
  /** The modes whose muted ink sits too close to the secondary ink. */
  const flatLadders = () =>
    (["light", "dark"] as const).filter(
      (mode) =>
        contrast(hex(palette[mode].ink2), hex(palette[mode].ink3)) < INK_LADDER,
    );
  const TINTS = new Set([
    "au-primary-tint",
    "au-primary-tint-hover",
    "au-selected-tint",
  ]);
  for (let round_ = 0; round_ < 12; round_++) {
    // The default status tones first: another set asks for a move only where
    // it still misses a pair once they hold.
    const missed = measureAll().filter((r) => !r.pass);
    const standard = missed.filter((r) => r.tones === undefined);
    const failing = standard.length > 0 ? standard : missed;
    const flat = flatLadders();
    if (failing.length === 0 && flat.length === 0) break;
    const tintMoved = new Set<Mode>();
    for (const f of failing) {
      const p = palette[f.mode];
      const movable =
        f.fg === "au-selected-text" ? chosenInk(p) : MOVABLE[f.fg];
      const edge = EDGE[f.fg];
      const tintRoom =
        f.mode === "light"
          ? p.tintL < TINT_L_LIMIT.light - 1e-6
          : p.tintL > TINT_L_LIMIT.dark + 1e-6;
      // A deeper chosen ground does not follow the brand tint: there the ink moves.
      const follows = f.bg !== "au-selected-tint" || !deeper.has(f.mode);
      if (TINTS.has(f.bg) && tintRoom && follows) {
        // Ink on the brand tint: the tint gives way, not the ink tier, so
        // muted text stays muted everywhere else.
        if (tintMoved.has(f.mode)) continue;
        tintMoved.add(f.mode);
        const before = tintSource(p);
        p.tintL =
          f.mode === "light"
            ? Math.min(TINT_L_LIMIT.light, p.tintL + 0.03)
            : Math.max(TINT_L_LIMIT.dark, p.tintL - 0.03);
        note({
          code: "tint-moved",
          level: "adjusted",
          role: "--au-primary-tint-source",
          mode: f.mode,
          message: "",
          from: hex(before),
          finish: (to) =>
            `The brand tint's source was ${f.mode === "light" ? "lightened" : "darkened"} from lightness ${round(before.l, 2)} to ${lightnessOf(to)}: --${f.fg} measured ${f.ratio}:1 on ${groundName(f)}, under ${f.min}:1, and the ink tier stays where it is.`,
        });
      } else if (movable) {
        const before = p[movable] as Lch;
        const after = solve(
          inSrgb({
            ...before,
            l: before.l + (away(f.bgHex) === "darker" ? -0.012 : 0.012),
          }),
          [f.bgHex],
          f.min,
          away(f.bgHex),
        );
        (p[movable] as Lch) = after;
        note({
          code: "text-moved",
          level: "adjusted",
          role: `--${f.fg}`,
          mode: f.mode,
          message: "",
          from: hex(before),
          finish: (to) =>
            `--${f.fg} was ${lightnessOf(to) < before.l ? "darkened" : "lightened"} (lightness ${round(before.l, 2)} to ${lightnessOf(to)}): it measured ${f.ratio}:1 on ${groundName(f)}, under ${f.min}:1.`,
        });
      } else if (edge) {
        const before = p[edge];
        p[edge] = Math.min(1, before + 0.04);
        if (edge === "fieldEdge")
          p.fieldEdgeHover = Math.min(
            1,
            Math.max(p.fieldEdgeHover, p.fieldEdge + 0.12),
          );
        note({
          code: "edge-strengthened",
          level: "adjusted",
          role: `--${f.fg}`,
          mode: f.mode,
          message: "",
          finish: (to) =>
            `--${f.fg} was strengthened (alpha ${round(before, 2)} to ${round(alphaOf(to), 2)}): the edge measured ${f.ratio}:1 on ${groundName(f)}, under 3:1.`,
        });
      } else if (f.bg === "au-shell-ground") {
        // A fixed tone (a status text) on the page ground: the wash stops
        // move, all of them, so the gradient keeps its shape.
        const step = f.mode === "light" ? 0.006 : -0.006;
        p.wash = p.wash.map((c) =>
          inSrgb({ ...c, l: Math.min(1, Math.max(0, c.l + step)) }),
        );
        note({
          code: "ground-moved",
          level: "adjusted",
          role: "--au-shell-ground",
          mode: f.mode,
          message: `The page ground's wash was ${f.mode === "light" ? "lightened" : "darkened"}: --${f.fg}, which no brand may change, measured ${f.ratio}:1 on it${toneSetName(f)}, under ${f.min}:1.`,
        });
      } else if (GROUND[f.bg]) {
        // A fixed tone (a status text) on a brand surface: the surface moves.
        const key = GROUND[f.bg]!;
        const before = p[key];
        const step = f.mode === "light" ? 0.006 : -0.006;
        const after = inSrgb({
          ...before,
          l: Math.min(1, Math.max(0, before.l + step)),
        });
        p[key] = after;
        if (key === "sunken") p.hover = after;
        if (key === "hover") p.sunken = after;
        note({
          code: "surface-moved",
          level: "adjusted",
          role: `--${f.bg}`,
          mode: f.mode,
          message: "",
          from: hex(before),
          finish: (to) =>
            `--${f.bg} was ${f.mode === "light" ? "lightened" : "darkened"} (lightness ${round(before.l, 3)} to ${round(parseColor(to).l, 3)}): --${f.fg}, which no brand may change, measured ${f.ratio}:1 on ${f.film ? groundName(f) : `it${toneSetName(f)}`}, under ${f.min}:1.`,
        });
      } else if (f.fg === "au-primary-on" || f.fg === "au-pill-count-on-ink") {
        // The label on a fill, the partner or a stop of the strong ramp.
        const dir = p.on === "#ffffff" ? "darker" : "lighter";
        const nudge = (c: Lch) =>
          solve(
            inSrgb({ ...c, l: c.l + (dir === "darker" ? -0.012 : 0.012) }),
            [p.on],
            MINIMUM.text,
            dir,
          );
        if (f.bg === "au-primary-partner") {
          const before = p.partner;
          p.partner = nudge(before);
          note({
            code: "partner-moved",
            level: "adjusted",
            role: "--au-primary-partner",
            mode: f.mode,
            message: "",
            from: hex(before),
            finish: () =>
              `The button's second colour was ${dir === "darker" ? "darkened" : "lightened"} so the label holds 4.5:1 on it.`,
          });
        } else if (f.bg === "au-gradient-brand-strong")
          p.strong = p.strong.map(nudge);
        else p.fill = nudge(p.fill);
      }
    }
    // Muted ink pressed against the secondary ink: the secondary ink moves
    // away (darker in Light, lighter in Dark), which only gains it contrast.
    for (const mode of flat) {
      const p = palette[mode];
      const before = p.ink2;
      p.ink2 = solve(
        before,
        [hex(p.ink3)],
        INK_LADDER,
        mode === "light" ? "darker" : "lighter",
      );
      note({
        code: "ink-ladder-kept",
        level: "adjusted",
        role: "--au-ink-2",
        mode,
        message: "",
        from: hex(before),
        finish: (to) =>
          `--au-ink-2 was ${mode === "light" ? "darkened" : "lightened"} (lightness ${round(before.l, 2)} to ${lightnessOf(to)}) so it stays at least ${INK_LADDER}:1 apart from --au-ink-3: muted text must read as muted.`,
      });
    }
    values = withChosenGround(valuesOf());
  }
  const results = measureAll();
  // The solver gave up: say so, loudly, for every pair that still fails.
  for (const f of results.filter((r) => !r.pass))
    diagnostics.push({
      code: "contract-failed",
      level: "error",
      role: `--${f.fg}`,
      mode: f.mode,
      message: `--${f.fg} (${f.fgHex}) on ${groundName(f)} (${f.bgHex}) measures ${f.ratio}:1, under ${f.min}:1, after the solver's last round: do not ship this brand.`,
    });
  // ── advisories ──
  for (const mode of ["light", "dark"] as const) {
    const raised = hex(palette[mode].raised);
    const ratio = contrast(hex(seed), raised);
    if (ratio < MINIMUM.ui)
      note({
        code: "identity-low-contrast",
        level: "advisory",
        role: "--au-identity",
        mode,
        message: `The identity colour measures ${round(ratio, 2)}:1 on the card in ${mode === "light" ? "Light" : "Dark"}: use it for marks beside a label, never as the only cue.`,
      });
  }
  // One per set of status tones: the first tone the primary sits too close to.
  for (const { tones, hues } of STATUS_HUES) {
    const near = hues
      .map(([tone, colour]) => ({
        tone,
        d: deltaE(palette.light.fill, colour),
      }))
      .find(({ d }) => d < 0.1);
    const set =
      tones === LOOK_AXES.tones.default
        ? ""
        : ` of data-aurora-tones="${tones}"`;
    // Info is in no set: the default's report names it once.
    if (near && !(set && near.tone === "info"))
      diagnostics.push({
        code: "status-collision",
        level: "advisory",
        role: "--au-primary-fill",
        mode: "both",
        message: `The primary is ΔEok ${round(near.d, 2)} from the ${near.tone} tone${set}: a primary button may read as a ${near.tone} one.`,
      });
  }

  // ── the outputs ──
  const complete = Object.fromEntries(
    BRAND_SLOT_NAMES.map((name) => [name, values[name]!]),
  );
  // The ramps stay data (`brand.ramps`): no role reads a ref, so the
  // stylesheet carries the roles only.
  const css = renderBrandCss({
    id: input.id,
    values: complete,
    layer: false,
    // Served as it is, to any browser: no light-dark().
    lightDark: false,
    banner: `Aurora brand "${input.id}", generated by createBrand. Do not edit: change the brand's input.`,
  });

  const maps = brandTokenMaps(complete);
  const roles = {
    light: {} as Record<string, string>,
    dark: {} as Record<string, string>,
  };
  const mail = {} as Record<Mode, BrandMailColors>;
  for (const mode of ["light", "dark"] as const) {
    const raised = resolveColor("var(--au-surface-raised)", maps[mode], mode);
    const solid: Record<string, string> = {};
    for (const t of AURORA_TOKENS) {
      if (t.type !== "color") continue;
      const c = resolveColor(`var(--${t.name})`, maps[mode], mode);
      const alpha = c.alpha ?? 1;
      roles[mode][`--${t.name}`] =
        alpha < 1
          ? `rgb(${Math.round(c.r * 255)} ${Math.round(c.g * 255)} ${Math.round(c.b * 255)} / ${round(alpha)})`
          : toHex(c);
      solid[`--${t.name}`] = alpha < 1 ? flatten(c, raised) : toHex(c);
    }
    const wash = colorStops("var(--au-shell-ground)", maps[mode], mode).map(
      (s) => toHex(resolveColor(s, maps[mode], mode)),
    );
    const mean = wash
      .map(parseColor)
      .map((c) => ({
        l: c.l,
        a: c.c * Math.cos((c.h * Math.PI) / 180),
        b: c.c * Math.sin((c.h * Math.PI) / 180),
      }))
      .reduce(
        (s, c, _i, all) => ({
          l: s.l + c.l / all.length,
          a: s.a + c.a / all.length,
          b: s.b + c.b / all.length,
        }),
        { l: 0, a: 0, b: 0 },
      );
    mail[mode] = {
      tokens: solid,
      wash: [...new Set(wash)],
      washMean: hex({
        l: mean.l,
        c: Math.hypot(mean.a, mean.b),
        h: ((Math.atan2(mean.b, mean.a) * 180) / Math.PI + 360) % 360,
      }),
    };
  }
  // Each moved role's diagnostic ends at the value the brand ships.
  for (const d of diagnostics) {
    if (!d.finish || d.mode === "both") continue;
    const to = roles[d.mode][d.role]!;
    d.to = to;
    d.message = d.finish(to);
    delete d.finish;
  }
  const paper = mail.light.tokens;
  const pdf: BrandPdfColors = {
    paper: [1, 1, 1],
    ink: rgbUnit(paper["--au-ink-1"]!),
    muted: rgbUnit(paper["--au-ink-3"]!),
    rule: rgbUnit(paper["--au-edge"]!),
    primary: rgbUnit(paper["--au-primary-fill"]!),
    onPrimary: rgbUnit(paper["--au-primary-on"]!),
    primaryText: rgbUnit(paper["--au-primary-text"]!),
    tint: rgbUnit(paper["--au-primary-tint"]!),
    font: input.font ?? "inter",
  };

  return {
    id: input.id,
    mode: input.mode ?? "system",
    ...(input.logo ? { logo: input.logo } : {}),
    css,
    hash: fnv1a64(css),
    values: complete,
    ramps: {
      neutral: {
        light: ramps.neutral.light.map(hex),
        dark: ramps.neutral.dark.map(hex),
      },
      primary: {
        light: ramps.primary.light.map(hex),
        dark: ramps.primary.dark.map(hex),
      },
      accent: {
        light: ramps.accent.light.map(hex),
        dark: ramps.accent.dark.map(hex),
      },
    },
    roles,
    mail,
    pdf,
    diagnostics,
    contrast: results,
  };
}
