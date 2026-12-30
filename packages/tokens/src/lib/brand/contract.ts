/**
 * The contrast contract: every text and UI pair a brand must hold, in both
 * modes. WCAG 2 AA: 4.5:1 for text, 3:1 for marks, edges and the focus ring.
 *
 * `createBrand` walks it while it builds a theme and again when it is done;
 * the tests walk it for every brand the package ships. A pair names roles,
 * never colours, so it measures whatever a brand puts into them.
 *
 * The annotated pair table of the tests (component names, APCA pins) is
 * the richer list: tests/unit/helpers/aurora-contrast-pairs.ts.
 */
import { AURORA_TOKENS, withRenamedSlots } from "../tokens/index.js";
import { axisRoles, cssValue, splitLightDark } from "../generate.js";
import {
  LOOK_AXES,
  type BrandValues,
  type LookAxisName,
  type LookPreset,
  type TokenDef,
} from "../tokens/types.js";
import { apca, contrast } from "./color.js";
import {
  flatten,
  resolveColor,
  splitArgs,
  substitute,
  toHex,
  type Mode,
  type TokenMap,
} from "./resolve.js";

export type PairKind = "text" | "ui";

export interface ContrastPair {
  /** Foreground role, without dashes: `au-ink-3`. */
  fg: string;
  /** Background role. A gradient role is measured at each of its stops. */
  bg: string;
  kind: PairKind;
  /**
   * A role that lays a film over the ground, `au-elev-4-surface`: the white
   * step of a lifted plane in Dark. The pair is measured on the film.
   */
  film?: string;
}

/** The ratio a pair must reach. */
export const MINIMUM: Readonly<Record<PairKind, number>> = { text: 4.5, ui: 3 };

const SURFACES = [
  "au-surface",
  "au-surface-raised",
  "au-surface-overlay",
  "au-surface-sunken",
  "au-surface-hover",
] as const;

/** The page grounds a control may sit on outside a card. */
const GROUNDS = ["au-shell-ground", "au-surface-hero"] as const;

const text = (fg: string, ...bgs: string[]): ContrastPair[] =>
  bgs.map((bg) => ({ fg, bg, kind: "text" }));
const ui = (fg: string, ...bgs: string[]): ContrastPair[] =>
  bgs.map((bg) => ({ fg, bg, kind: "ui" }));
/** The same pairs on a menu and on a dialog, which lift the overlay surface. */
const lifted = (pairs: ContrastPair[]): ContrastPair[] =>
  ["au-elev-3-surface", "au-elev-4-surface"].flatMap((film) =>
    pairs.map((p) => ({ ...p, film })),
  );

export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  // Ink on every surface and on the page ground.
  ...["au-ink-1", "au-ink-2", "au-ink-3"].flatMap((ink) =>
    text(ink, ...SURFACES, "au-surface-hero", "au-shell-ground"),
  ),
  ...ui("au-ink-4", "au-surface-raised", "au-surface-hover"),

  // The primary: its label, its text tier, its tint.
  ...text(
    "au-primary-on",
    "au-primary-fill",
    "au-primary-partner",
    "au-gradient-brand-strong",
    "au-pill-fill-on",
  ),
  ...text("au-primary-text", ...SURFACES),
  ...text("au-primary-on-tint", "au-primary-tint", "au-primary-tint-hover"),
  // Ink on a brand-toned surface and on a chosen one: a checked option card is
  // the chosen tint with its sub-label in ink-3 (ink-2 for the label beside
  // it), and a chosen tab, page or quick pick writes the chosen ink on it.
  ...["au-ink-2", "au-ink-3"].flatMap((ink) =>
    text(ink, "au-primary-tint", "au-primary-tint-hover", "au-selected-tint"),
  ),
  ...text(
    "au-selected-text",
    // The chip of a chosen segment is the card.
    "au-surface-raised",
    "au-selected-tint",
    "au-primary-tint",
    "au-primary-tint-hover",
  ),
  ...ui("au-selected-edge", "au-surface-raised", "au-selected-tint"),
  ...text("au-pill-count-on-ink", "au-pill-count-on"),
  ...text("au-selection", "au-surface-raised"),

  // The focus ring, wherever a control can sit. An outset ring sits on the
  // ground around the control; `focus-ring-inset` (tabs, segments, menu
  // rows, entity rows) sits on the control's own ground: a surface, the
  // segment track (sunken in Light, the page surface in Dark) or a selected
  // row's brand tint.
  ...ui(
    "au-focus-ring",
    ...SURFACES,
    "au-surface-hero",
    "au-shell-ground",
    "au-primary-tint",
    "au-primary-tint-hover",
    "au-selected-tint",
  ),

  // Edges that are a control's only boundary, on the card and on the page
  // ground (a search field in a toolbar on the wash). The field edge is
  // measured at full strength, which is what a brand fills. The role a field
  // wears, --au-field-edge, is the share of it that the app picks with
  // data-aurora-edges: the `strong` preset, and every preset under
  // prefers-contrast: more, is this 3:1 edge; a quieter preset is the app's
  // choice, not the brand's.
  ...ui("au-field-edge-strong", "au-surface-raised", ...GROUNDS),
  ...ui("au-control-edge", "au-surface-raised"),
  // The primary button stands off the page grounds, not only the card.
  ...ui("au-primary-fill", ...GROUNDS),

  // Status tones on the brand's surfaces, on the page ground and on their
  // own tints (a severity chip writes its text tier on the tint, a Callout
  // its on-tint ink).
  ...["critical", "warn", "info", "success"].flatMap((tone) => [
    ...text(`au-${tone}-text`, ...SURFACES, ...GROUNDS, `au-${tone}-tint`),
    ...text(`au-${tone}-on-tint`, `au-${tone}-tint`),
    ...ui(`au-${tone}-mark`, "au-surface-raised", "au-surface-hover"),
  ]),
  ...text("au-critical-on-tint", "au-critical-tint-hover"),
  ...text("au-critical-text", "au-critical-tint-hover"),
  ...text("au-critical-on-fill", "au-critical-fill", "au-critical-fill-hover"),
  ...text("au-success-on-fill", "au-success-fill", "au-success-fill-hover"),
  ...text("au-info-on-fill", "au-info-fill", "au-info-fill-hover"),
  ...text("au-warn-on-fill", "au-warn-fill"),
  ...text("au-neutral-on-tint", "au-neutral-tint"),
  ...text("au-open-on-tint", "au-open-tint"),
  ...text("au-ink-3", "au-open-tint"),
  // A balance as a figure, wherever one stands; its curve, dot or bar on the
  // card and the plain page.
  ...["au-figure-negative", "au-figure-positive"].flatMap((fg) =>
    text(fg, "au-surface-raised", "au-surface", "au-shell-ground"),
  ),
  ...text("au-figure-negative", "au-figure-negative-tint"),
  ...["au-figure-negative-mark", "au-figure-positive-mark"].flatMap((fg) =>
    ui(fg, "au-surface-raised", "au-surface"),
  ),
  // The placeholder on the ground of every field, and in the hero fields'
  // well on a card.
  ...text("au-field-placeholder", "au-surface-raised", "au-surface-hero"),
  ...ui("au-open-mark", "au-surface-raised", "au-surface-hover"),
  // What a menu, a popover and a dialog write on their lifted ground. Two
  // roles miss 3:1 there in Dark and are not held to it: the primary fill,
  // whose label names the button without its edge, and the strong field edge,
  // a known gap of the page ground too.
  ...lifted([
    ...[
      "au-ink-1",
      "au-ink-2",
      "au-ink-3",
      "au-primary-text",
      "au-critical-text",
      "au-warn-text",
      "au-info-text",
      "au-success-text",
    ].flatMap((ink) => text(ink, "au-surface-overlay")),
    ...[
      "au-ink-4",
      "au-focus-ring",
      "au-control-edge",
      "au-critical-mark",
      "au-warn-mark",
      "au-info-mark",
      "au-success-mark",
      "au-open-mark",
    ].flatMap((mark) => ui(mark, "au-surface-overlay")),
  ]),
];

/** The set of status tones a pair was measured under, in words, when it is not the default one. */
export const toneSetName = (p: Pick<PairResult, "tones">): string =>
  p.tones ? ` under data-aurora-tones="${p.tones}"` : "";

/** The ground of a pair in words, its film included: `--a under --b`. */
export const groundName = (
  p: Pick<PairResult, "bg" | "film" | "tones">,
): string =>
  (p.film ? `--${p.bg} under --${p.film}` : `--${p.bg}`) + toneSetName(p);

/**
 * Pairs of the contract that today's palette (the default brand, and the
 * first app's brand, which reproduces it) misses. Fixing them moves pixels
 * of the reference app, so they wait for the owner (L006, "Known gaps").
 * `createBrand` holds every pair; a hand-written brand is checked against
 * this list and nothing else, and the list only shrinks: a gap that starts
 * passing must leave it (the gate test fails otherwise).
 */
export const PALETTE_GAPS: ReadonlyArray<ContrastPair & { mode: Mode }> = [
  // #b45309 on the lilac wash: 4.42:1 (a status tone on the page ground).
  { fg: "au-warn-text", bg: "au-shell-ground", kind: "text", mode: "light" },
  // The 34 % white strong field edge on the near-black wash: 2.98:1.
  {
    fg: "au-field-edge-strong",
    bg: "au-shell-ground",
    kind: "ui",
    mode: "dark",
  },
];

/**
 * Whether a measured pair is one of today's palette's known gaps. They are
 * gaps of the default status tones: no other set may have one.
 */
export const isPaletteGap = (
  r: Pick<PairResult, "fg" | "bg" | "film" | "mode" | "tones">,
) =>
  r.tones === undefined &&
  PALETTE_GAPS.some(
    (g) =>
      g.fg === r.fg && g.bg === r.bg && g.film === r.film && g.mode === r.mode,
  );

export interface PairResult extends ContrastPair {
  mode: Mode;
  /**
   * The set of status tones (`data-aurora-tones`) it was measured under, when
   * that is not the default one.
   */
  tones?: LookPreset<"tones">;
  /** The measured colours, `#rrggbb`; a translucent one is flattened first. */
  fgHex: string;
  bgHex: string;
  ratio: number;
  /** APCA lightness contrast, an advisory. */
  lc: number;
  min: number;
  pass: boolean;
}

/** A preset per look axis; an axis left out stands at its default. */
export type LookChoice = { readonly [A in LookAxisName]?: LookPreset<A> };

/**
 * The token maps of both modes, a brand's values laid over the list. A look
 * axis stands at its default preset, or at the one `looks` names. A value under a slot's earlier name fills
 * the new slot too when the brand leaves that out, as in its stylesheet
 * (withRenamedSlots), so the contract measures what the browser reads.
 */
export function brandTokenMaps(
  values: BrandValues = {},
  tokens: readonly TokenDef[] = AURORA_TOKENS,
  looks: LookChoice = {},
): Record<Mode, TokenMap> {
  const light: Record<string, string> = {};
  const dark: Record<string, string> = {};
  const own = withRenamedSlots(values);
  for (const t of tokens) {
    const preset = t.look && looks[t.look.axis];
    const v =
      t.look && preset
        ? { light: (t.look.presets as Record<string, string>)[preset]! }
        : (own[t.name] ?? t);
    const css = cssValue(t.type, v.light, "dark" in v ? v.dark : undefined);
    const split = splitLightDark(css.base);
    light[`--${t.name}`] = split.light;
    dark[`--${t.name}`] =
      css.dark === undefined ? split.dark : splitLightDark(css.dark).dark;
  }
  return { light, dark };
}

/** The colour stops of a gradient value, or the value itself as one stop. */
export function colorStops(
  value: string,
  tokens: TokenMap,
  mode: Mode,
): string[] {
  const flat = substitute(value, tokens, mode);
  const open = flat.indexOf("gradient(");
  if (open < 0) return [flat];
  const inner = flat.slice(open + "gradient(".length, flat.lastIndexOf(")"));
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= inner.length; i++) {
    const ch = inner[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if ((ch === "," && depth === 0) || i === inner.length) {
      parts.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  return parts
    .filter((p) => !/^(?:to\s|-?[\d.]+(?:deg|turn|rad)\b)/.test(p))
    .map((p) => p.replace(/\s+-?[\d.]+%$/, ""));
}

/** An inset layer of a spread from here on fills its box; below it is a ring. */
const FILLS = 50;

/**
 * The colours a film role lays over a ground, the lowest first: the inset
 * layers of its shadow that fill the box. A ring (a small spread) and a drop
 * lie beside the text, not under it. A layer that cannot be read is an error:
 * left out, a brand would pass on a ground nobody sees.
 */
function filmColors(role: string, tokens: TokenMap, mode: Mode) {
  const layers = splitArgs(substitute(`var(--${role})`, tokens, mode));
  return layers.reverse().flatMap((layer) => {
    const parts = splitArgs(layer.replace(/\s+/g, " "), " ");
    if (!parts.includes("inset")) return [];
    const isLength = (part: string) => /^[+-]?[\d.]+[a-z]*$/i.test(part);
    const [, , , spread = "0"] = parts.filter(isLength);
    const rest = parts.filter((p) => p !== "" && p !== "inset" && !isLength(p));
    if (rest.length === 1 && parseFloat(spread) < FILLS) return [];
    try {
      if (rest.length !== 1) throw new Error("one colour expected");
      return [resolveColor(rest[0]!, tokens, mode)];
    } catch (cause) {
      throw new Error(`--${role} (${mode}): cannot read "${layer}"`, { cause });
    }
  });
}

/** Measure one pair in one mode. A gradient ground yields its weakest stop. */
export function measurePair(
  pair: ContrastPair,
  tokens: TokenMap,
  mode: Mode,
): PairResult {
  const raised = resolveColor("var(--au-surface-raised)", tokens, mode);
  let worst: PairResult | undefined;
  for (const stop of colorStops(`var(--${pair.bg})`, tokens, mode)) {
    const bg = resolveColor(stop, tokens, mode);
    // A translucent ground sits on the card; a translucent mark on its ground.
    const bare = (bg.alpha ?? 1) < 1 ? flatten(bg, raised) : toHex(bg);
    const films = pair.film ? filmColors(pair.film, tokens, mode) : [];
    const bgHex = films.reduce(
      (under, film) => flatten(film, resolveColor(under, {}, mode)),
      bare,
    );
    const fg = resolveColor(`var(--${pair.fg})`, tokens, mode);
    const fgHex =
      (fg.alpha ?? 1) < 1
        ? flatten(fg, resolveColor(bgHex, {}, mode))
        : toHex(fg);
    const ratio = Math.floor(contrast(fgHex, bgHex) * 100) / 100;
    const min = MINIMUM[pair.kind];
    const result: PairResult = {
      ...pair,
      mode,
      fgHex,
      bgHex,
      ratio,
      lc: Math.round(apca(fgHex, bgHex) * 10) / 10,
      min,
      pass: ratio >= min,
    };
    if (!worst || result.ratio < worst.ratio) worst = result;
  }
  return worst!;
}

/** The pairs with a role of the status tones: the ones `tones` can move. */
const TONE_PAIRS: readonly ContrastPair[] = (() => {
  const roles = new Set(
    axisRoles(AURORA_TOKENS)
      .filter((r) => r.attribute === LOOK_AXES.tones.attribute)
      .map((r) => r.token.name),
  );
  return CONTRAST_PAIRS.filter((p) => roles.has(p.fg) || roles.has(p.bg));
})();

/**
 * Every pair of the contract in both modes, for a brand's values. `tones`
 * names the sets of status tones (`data-aurora-tones`) the app uses, the
 * default one alone if left out: the status pairs are walked under each, so an
 * app that offers `pop` passes `["classic", "pop"]`.
 */
export function checkContrast(
  values: BrandValues = {},
  options: { readonly tones?: readonly LookPreset<"tones">[] } = {},
): PairResult[] {
  const walk = (pairs: readonly ContrastPair[], looks: LookChoice) => {
    const maps = brandTokenMaps(values, AURORA_TOKENS, looks);
    return (["light", "dark"] as const).flatMap((mode) =>
      pairs.map((pair) => measurePair(pair, maps[mode], mode)),
    );
  };
  const { presets, default: standard } = LOOK_AXES.tones;
  const sets = options.tones ?? [standard];
  // The pairs no set moves are walked once, whichever sets are asked for.
  const base = sets.includes(standard)
    ? CONTRAST_PAIRS
    : CONTRAST_PAIRS.filter((p) => !TONE_PAIRS.includes(p));
  return [
    ...walk(base, {}),
    ...presets
      .filter((tones) => tones !== standard && sets.includes(tones))
      .flatMap((tones) =>
        walk(TONE_PAIRS, { tones }).map((r) => ({ ...r, tones })),
      ),
  ];
}
