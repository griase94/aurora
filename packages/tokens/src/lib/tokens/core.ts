/**
 * Core tokens: the same in every brand.
 *
 * Three kinds live here. The knobs of the look axes hold a value per preset,
 * among them the literals of the status tones: a tenant cannot repaint
 * "critical", so those are the core's. Refs hold the other primitives, and
 * name each status tone as the step its knob holds. Roles hold
 * no literal at all: a role is a reference to a ref or a brand slot, or a
 * formula over them (the tint formula, the elevation ladder). A test fails
 * when a core role gains a colour literal.
 *
 * Brand slots are in `brand-slots.ts`; a formula here reads them by name.
 */
import {
  LOOK_AXES,
  type LookAxisName,
  type LookPreset,
  type LookValues,
  type TokenDef,
  type TokenType,
} from "./types.js";

type Extra = Partial<
  Pick<
    TokenDef,
    | "aliases"
    | "dark"
    | "tier"
    | "type"
    | "coarse"
    | "wide"
    | "density"
    | "look"
  >
>;

/**
 * Groups whose tokens are one component's knobs, not roles any component
 * may read: the comp tier (`--au-<component>-*`, CHARTER R-THEME-1).
 */
export const COMPONENT_GROUPS: ReadonlySet<string> = new Set([
  "Pill",
  "Charts",
  "Loading",
]);

/** The tier a token of a group gets unless it says otherwise. */
export const tierOf = (group: string, name: string): TokenDef["tier"] =>
  COMPONENT_GROUPS.has(group) || name.endsWith("-tile") ? "comp" : "sys";

function core(
  group: string,
  name: string,
  light: string,
  description: string,
  extra: Extra = {},
): TokenDef {
  const type: TokenType = extra.type ?? "color";
  return {
    name,
    tier: extra.tier ?? tierOf(group, name),
    owner: "core",
    type,
    group,
    light,
    ...(extra.dark === undefined ? {} : { dark: extra.dark }),
    description,
    ...(extra.aliases ? { aliases: extra.aliases } : {}),
    ...(extra.coarse === undefined ? {} : { coarse: extra.coarse }),
    ...(extra.wide === undefined ? {} : { wide: extra.wide }),
    ...(extra.density ? { density: extra.density } : {}),
    ...(extra.look ? { look: extra.look } : {}),
  };
}

const ref = (name: string, light: string, description: string, dark?: string) =>
  core("Primitives", name, light, description, {
    tier: "ref",
    ...(dark === undefined ? {} : { dark }),
  });

/** A step of a status tone: whatever the tones axis holds for it. */
const toneRef = (step: string, description: string) =>
  ref(`au-ref-${step}`, `var(--au-tones-${step})`, description);

/** `X` at the tint share into the tint ground, mixed in OKLab. */
const tint = (source: string) =>
  `color-mix(in oklab, var(--${source}) var(--au-tint-mix), var(--au-tint-plane))`;
/** The edge of a toned surface: the tone at a fixed share into the card. */
const edge = (source: string, share = 40) =>
  `color-mix(in oklab, var(--${source}) ${share}%, var(--au-surface-raised))`;
/** An icon tile: the tone at alpha, one step deeper than its ground. */
const tile = (source: string, share = 15) =>
  `color-mix(in oklab, var(--${source}) ${share}%, transparent)`;

/**
 * A status tone over a ground, at a share per mode, in the space the tones
 * axis holds. The Light share is a knob; Dark has one share in every set.
 */
const statusMix = (
  source: string,
  light: string,
  dark: string,
  ground: string,
  darkSource = source,
) => {
  const at = (from: string, pct: string) =>
    `color-mix(in var(--au-tones-mix), var(--${from}) ${pct}, ${ground})`;
  return `light-dark(${at(source, light)}, ${at(darkSource, dark)})`;
};
const statusTint = (
  tone: string,
  source: string,
  dark = "var(--au-tint-mix)",
  knobName = "tint",
) =>
  statusMix(
    source,
    `var(--au-tones-${tone}-${knobName})`,
    dark,
    "var(--au-tint-plane)",
  );
const statusEdge = (
  tone: string,
  source: string,
  dark: string,
  darkSource = source,
) =>
  statusMix(
    source,
    `var(--au-tones-${tone}-edge)`,
    dark,
    "var(--au-surface-raised)",
    darkSource,
  );
const statusTile = (
  tone: string,
  source: string,
  dark: string,
  darkSource = source,
) =>
  statusMix(
    source,
    `var(--au-tones-${tone}-tile)`,
    dark,
    "transparent",
    darkSource,
  );

/** A size row: a dimension, with its coarse-pointer, wide-screen and density values. */
const size = (
  group: string,
  name: string,
  value: string,
  description: string,
  extra: Pick<Extra, "coarse" | "wide" | "density"> = {},
) => core(group, name, value, description, { type: "dimension", ...extra });

/** A knob of a look axis: a number or a keyword per preset, the default's as its own. */
const knob = <A extends LookAxisName>(
  axis: A,
  name: string,
  type: "percentage" | "dimension" | "keyword" | "number",
  presets: Readonly<Record<LookPreset<A>, string>>,
  description: string,
) =>
  core(
    "Look axes",
    name,
    presets[LOOK_AXES[axis].default as LookPreset<A>],
    description,
    {
      tier: "sys",
      type,
      look: { axis, presets } as LookValues,
    },
  );

/** A colour knob: a literal colour per preset, or a Light and a Dark one. */
const toneKnob = <A extends LookAxisName>(
  axis: A,
  name: string,
  presets: Readonly<
    Record<LookPreset<A>, readonly [light: string, dark?: string]>
  >,
  description: string,
) => {
  const [light, dark] = presets[LOOK_AXES[axis].default as LookPreset<A>];
  const css = Object.fromEntries(
    Object.entries<readonly [string, string?]>(presets).map(
      ([preset, [l, d]]) => [
        preset,
        d === undefined ? l : `light-dark(${l}, ${d})`,
      ],
    ),
  );
  return core("Look axes", name, light, description, {
    tier: "sys",
    ...(dark === undefined ? {} : { dark }),
    look: { axis, presets: css } as LookValues,
  });
};

/** The quiet hue at a share, as a layer over whatever lies under it. */
const quietLayer = (pct: string) =>
  `color-mix(in oklab, var(--au-quiet-hue) ${pct}, transparent)`;
/** A quiet surface's own ground, where it has one. */
const QUIET_PAPER =
  "light-dark(var(--au-surface-raised), color-mix(in srgb, color-mix(in oklab, var(--au-quiet-hue) 45%, var(--au-ref-white)) 9%, transparent))";
/** The ground of a surface let into its own: a shallow tint in Light, shade in Dark. */
const QUIET_SUNK = `light-dark(${quietLayer("8%")}, color-mix(in srgb, color-mix(in srgb, var(--au-quiet-hue) 9%, var(--au-ref-black)) 38%, transparent))`;
/** The box round an icon on a filled surface: paper in Light, a step up in Dark. */
const QUIET_PLATE = `light-dark(var(--au-surface-raised), ${quietLayer("14%")})`;
/** A shade of a quiet surface's depth: an alpha per mode, times the knob. */
const quietShade = (
  of: "sink" | "rise",
  light: number,
  dark: number,
  lightSource = "au-ink-1",
  darkSource = "au-ref-black",
) => {
  const at = (from: string, pct: number) =>
    `color-mix(in srgb, color-mix(in srgb, var(--${from}) ${pct}%, transparent) var(--au-quiet-${of}), transparent)`;
  return `light-dark(${at(lightSource, light)}, ${at(darkSource, dark)})`;
};

/** What a surface let into its ground shows inside: shade above, light below. */
const QUIET_SINK_SHADE = [
  `inset 0 1.5px 3px ${quietShade("sink", 22, 50, "au-quiet-hue", "au-ref-black")}`,
  `inset 0 -1px 0 ${quietShade("sink", 80, 8, "au-ref-white", "au-ref-white")}`,
].join(", ");

/** The brand's strong edge at the share an edges knob holds. */
const share = (strong: string, of: string) =>
  `color-mix(in srgb, var(--${strong}) var(--${of}), transparent)`;

// The layers of a depth role. A role that reads a knob is one value for both
// modes, so what differs by mode is a light-dark() inside it.
/** A token's colour at an alpha. */
const tone = (source: string, pct: number) =>
  `color-mix(in srgb, var(--${source}) ${pct}%, transparent)`;
const white = (pct: number) => tone("au-ref-white", pct);
const black = (pct: number) => tone("au-ref-black", pct);
const ink = (pct: number) => tone("au-ink-1", pct);
/** A depth layer's colour per mode, at the share a depth knob holds. */
const lift = (light: string, dark: string, of: string) =>
  `color-mix(in srgb, light-dark(${light}, ${dark}) var(--${of}), transparent)`;

/** The depth of a filled button other than the primary, in its own colour. */
const filledDepth = (name: string, fill: string): TokenDef[] => {
  const of = "au-depth-commit";
  const lip = `inset 0 1px 0 ${lift(white(22), white(16), of)}`;
  return [
    core(
      "Button",
      `au-button-${name}-elev`,
      [
        lip,
        `0 1px 2px ${lift(tone(fill, 30), black(50), of)}`,
        `0 5px 14px -6px ${lift(tone(fill, 36), tone(fill, 42), of)}`,
      ].join(", "),
      `a filled ${name} button at rest, from depth raised on: the primary's grammar in its own colour`,
      { tier: "comp", type: "shadow" },
    ),
    core(
      "Button",
      `au-button-${name}-elev-hover`,
      [
        lip,
        `0 2px 4px ${lift(tone(fill, 34), black(55), of)}`,
        `0 10px 22px -8px ${lift(tone(fill, 46), tone(fill, 56), of)}`,
      ].join(", "),
      `a filled ${name} button under a pointer, from depth raised on`,
      { tier: "comp", type: "shadow" },
    ),
    core(
      "Button",
      `au-button-${name}-press`,
      [
        `0 1px 1px ${lift(tone(fill, 34), black(50), of)}`,
        `inset 0 2px 5px -1px ${lift(black(24), black(45), of)}`,
      ].join(", "),
      `a filled ${name} button held down, from depth raised on`,
      { tier: "comp", type: "shadow" },
    ),
  ];
};

/** The ink a state layer is drawn with: ink in Light, white in Dark. */
const LAYER_INK = "light-dark(var(--au-ink-1), var(--au-ref-white))";

export const CORE_TOKENS: readonly TokenDef[] = [
  // ── Primitives: the status tones, fixed across brands ──
  ref("au-ref-white", "#ffffff", "white: text on a fill, the counter shield"),
  ref("au-ref-black", "#000000", "black: the partner a fill is darkened with"),
  toneRef(
    "critical-8",
    "critical, the tone its tint is drawn from, and in Light its edge and tile",
  ),
  toneRef("critical-9", "critical, solid: the fill behind white"),
  toneRef("critical-10", "critical, solid hover"),
  toneRef("critical-11", "critical, text"),
  toneRef("critical-mark", "critical, the mark: a dot, an icon"),
  ref(
    "au-ref-critical-chart",
    "#be123c",
    "critical, the stronger chart series",
    "#ff6b8f",
  ),
  toneRef(
    "warn-9",
    "warn, solid: the amber fill, and the tone its tint, edge and tile are drawn from",
  ),
  toneRef(
    "warn-10",
    "warn, the mark on a light ground (>= 3:1 on card, hover ground and wash)",
  ),
  toneRef("warn-11", "warn, text"),
  toneRef("warn-12", "warn, the dark ink on the amber fill"),
  ref(
    "au-ref-info-8",
    "oklch(0.6 0.15 250)",
    "info, the deeper blue a Dark tint mixes from",
  ),
  ref(
    "au-ref-info-9",
    "oklch(0.52 0.13 250)",
    "info, mark and text",
    "oklch(0.78 0.1 250)",
  ),
  ref(
    "au-ref-info-10",
    "oklch(0.52 0.13 250)",
    "info, solid: the fill behind white, the same in both modes",
  ),
  toneRef(
    "success-8",
    "success, the tone its tint, edge and tile are drawn from",
  ),
  toneRef("success-9", "success, solid: the one green, and the mark in Light"),
  toneRef("success-11", "success, text, and the mark in Dark"),

  // ── Primitives: data tones, the same in every set of status tones ──
  ref(
    "au-ref-chart-negative",
    "#e11d48",
    "data below zero, the mark: a line, a dot, a bar",
    "#ef5077",
  ),
  ref(
    "au-ref-chart-negative-ground",
    "#3d2836",
    "data below zero, the Dark tint: no share of its mark over the card lands on it",
  ),
  ref(
    "au-ref-chart-positive",
    "#1f9e76",
    "data above zero, the mark: a line, a dot, a bar",
    "#4dd3a5",
  ),
  ref(
    "au-ref-chart-positive-ground",
    "#123a2c",
    "data above zero, the Dark tint: no share of its mark over the card lands on it",
  ),

  // ── Text on surfaces ──
  core(
    "Fields",
    "au-field-placeholder",
    "var(--au-ink-3)",
    "placeholder, ghost and quiet words in a field (>= 4.5:1 on a card; a little lighter in Dark, for a field in a dialog)",
    {
      dark: "color-mix(in srgb, var(--au-ink-3) 75%, var(--au-ink-2))",
      aliases: ["placeholder"],
    },
  ),
  // The field edge is a share of the brand's strong edge, and the app picks
  // the share (data-aurora-edges). --au-control-edge has no such share: the
  // outline of a checkbox, a radio or a switch is the control itself, so it
  // keeps 3:1 in every preset.
  core(
    "Fields",
    "au-field-edge",
    share("au-field-edge-strong", "au-edges-rest"),
    "field border at rest: the brand's strong edge at the share of the edges preset (>= 3:1 only at strong)",
    { aliases: ["field-edge"] },
  ),
  core(
    "Fields",
    "au-field-edge-hover",
    share("au-field-edge-hover-strong", "au-edges-hover"),
    "field border under a pointer: firmer than the rest edge in every preset",
    { aliases: ["field-edge-hover"] },
  ),
  core(
    "Fields",
    "au-field-edge-readonly",
    "color-mix(in srgb, var(--au-field-edge-readonly-strong) calc(var(--au-edges-readonly) * var(--au-readonly-box)), transparent)",
    "read-only field edge: quieter than the field at rest in every edges preset, none without the box",
    { aliases: ["field-edge-readonly"] },
  ),
  // White is the only ground a Light field needs: page, card and dialog are
  // white too and the edge carries it. In Dark they are three steps, so the
  // field is one step off whichever it stands on: a layer, not a colour. Which
  // way is the app's (data-aurora-fields). A scope of the axis cannot tell its
  // mode, so both modes stand in one value.
  core(
    "Fields",
    "au-field-ground",
    "light-dark(var(--au-surface-raised), color-mix(in srgb, color-mix(in srgb, var(--au-ref-white) var(--au-fields-white), var(--au-ref-black)) var(--au-fields-layer), transparent))",
    "ground of a field at rest: the card's white in Light, in Dark a layer that takes any surface one step up, or down",
  ),
  // A border paints over the element's own ground. Over a dark layer it would
  // lose a tenth of its contrast, and `strong` its 3:1; over a light one it
  // gains.
  core(
    "Fields",
    "au-field-ground-clip",
    "var(--au-fields-clip)",
    "how far a field's ground reaches: under its edge, or up to it, so the edge lies on the surface around the field",
    { type: "keyword" },
  ),
  core(
    "Fields",
    "au-field-hero-well",
    "light-dark(var(--au-surface-hero), var(--au-field-ground))",
    "ground of a hero-size field on a card: the brand's shallow well in Light, every field's ground in Dark",
  ),
  core(
    "Fields",
    "au-field-readonly-ground",
    "color-mix(in srgb, var(--au-field-ground) calc(var(--au-readonly-box) * 100%), transparent)",
    "read-only field ground: the ground of an editable field, none without the box",
  ),

  // ── Look axes: the knobs a preset sets, per axis (LOOK_AXES) ──
  knob(
    "edges",
    "au-edges-rest",
    "percentage",
    { quiet: "20%", regular: "44%", strong: "100%" },
    "edges: the share of the strong field edge a field rests on",
  ),
  knob(
    "edges",
    "au-edges-hover",
    "percentage",
    { quiet: "34%", regular: "52%", strong: "100%" },
    "edges: the share of the strong hover edge under a pointer",
  ),
  knob(
    "edges",
    "au-edges-readonly",
    "percentage",
    { quiet: "30%", regular: "55%", strong: "100%" },
    "edges: the share of the strong read-only edge",
  ),
  knob(
    "edges",
    "au-edges-action",
    "percentage",
    { quiet: "20%", regular: "44%", strong: "100%" },
    "edges: the share of the strong field edge a neutral outline button rests on",
  ),
  knob(
    "edges",
    "au-edges-mark-width",
    "dimension",
    { quiet: "1.5px", regular: "1.5px", strong: "2px" },
    "edges: the edge width of a checkbox or radio mark; its colour, --au-control-edge, is no share",
  ),
  knob(
    "depth",
    "au-depth-commit",
    "percentage",
    { flat: "0%", soft: "0%", raised: "100%", plastic: "100%" },
    "depth: the share of its lift a filled commit other than the primary wears",
  ),
  knob(
    "depth",
    "au-depth-contact",
    "percentage",
    { flat: "0%", soft: "100%", raised: "100%", plastic: "100%" },
    "depth: the share of the contact shadow under a neutral button",
  ),
  knob(
    "depth",
    "au-depth-key",
    "percentage",
    { flat: "0%", soft: "0%", raised: "0%", plastic: "100%" },
    "depth: the share of the key (top light, face, underside) a neutral button wears",
  ),
  toneKnob(
    "tones",
    "au-tones-critical-8",
    { classic: ["#dc2626", "#fe135f"], pop: ["#e11d48", "#f43f5e"] },
    "tones: critical, the tone its tint is drawn from, and in Light its edge and tile; cooler than the fill in Dark, where a share of that turns brown",
  ),
  toneKnob(
    "tones",
    "au-tones-critical-9",
    { classic: ["#dc2626", "#d32f2f"], pop: ["#d90d14"] },
    "tones: critical, solid: the fill behind white",
  ),
  toneKnob(
    "tones",
    "au-tones-critical-10",
    { classic: ["#b91c1c", "#be2a2a"], pop: ["#b90a10", "#c20b11"] },
    "tones: critical, solid hover",
  ),
  toneKnob(
    "tones",
    "au-tones-critical-11",
    { classic: ["#b91c1c", "#ff7777"], pop: ["#b41039", "#ff7682"] },
    "tones: critical, text, and in Dark the source of the edge and the tile",
  ),
  toneKnob(
    "tones",
    "au-tones-critical-mark",
    { classic: ["#dc2626", "#ff7777"], pop: ["#e11d48", "#f43f5e"] },
    "tones: critical, the mark: a dot, an icon",
  ),
  toneKnob(
    "tones",
    "au-tones-warn-9",
    { classic: ["#f59e0b"], pop: ["#fdb913"] },
    "tones: warn, solid: the amber fill, and the tone its tint, edge and tile are drawn from",
  ),
  toneKnob(
    "tones",
    "au-tones-warn-10",
    { classic: ["#ba7c16"], pop: ["#b57209"] },
    "tones: warn, the mark on a light ground (>= 3:1 on card, hover ground and wash)",
  ),
  toneKnob(
    "tones",
    "au-tones-warn-11",
    { classic: ["#b45309", "#fbbf24"], pop: ["#a85207", "#ffc933"] },
    "tones: warn, text",
  ),
  toneKnob(
    "tones",
    "au-tones-warn-12",
    { classic: ["#451a03"], pop: ["#3d2200"] },
    "tones: warn, the dark ink on the amber fill",
  ),
  toneKnob(
    "tones",
    "au-tones-success-8",
    { classic: ["#0d7654", "#4dd3a5"], pop: ["#1acb26", "#3ed97b"] },
    "tones: success, the tone its tint, edge and tile are drawn from",
  ),
  toneKnob(
    "tones",
    "au-tones-success-9",
    { classic: ["#0d7654"], pop: ["#007608", "#007e47"] },
    "tones: success, solid: the one green, and the mark in Light",
  ),
  toneKnob(
    "tones",
    "au-tones-success-11",
    { classic: ["#0d7654", "#4dd3a5"], pop: ["#007608", "#3ed97b"] },
    "tones: success, text, and the mark in Dark",
  ),
  knob(
    "tones",
    "au-tones-critical-tint",
    "percentage",
    { classic: "13%", pop: "15%" },
    "tones: critical, the share of its tone in the tint, in Light",
  ),
  knob(
    "tones",
    "au-tones-critical-tint-hover",
    "percentage",
    { classic: "20%", pop: "19%" },
    "tones: critical, the share of its tone in the hovered tint, in Light",
  ),
  knob(
    "tones",
    "au-tones-critical-edge",
    "percentage",
    { classic: "40%", pop: "42%" },
    "tones: critical, the share of its tone in the edge of a toned surface, in Light",
  ),
  knob(
    "tones",
    "au-tones-critical-tile",
    "percentage",
    { classic: "15%", pop: "12%" },
    "tones: critical, the share of its tone in an icon tile, in Light",
  ),
  knob(
    "tones",
    "au-tones-warn-tint",
    "percentage",
    { classic: "13%", pop: "22%" },
    "tones: warn, the share of its tone in the tint, in Light",
  ),
  knob(
    "tones",
    "au-tones-warn-edge",
    "percentage",
    { classic: "60%", pop: "80%" },
    "tones: warn, the share of its tone in the edge of a toned surface, in Light",
  ),
  knob(
    "tones",
    "au-tones-warn-tile",
    "percentage",
    { classic: "20%", pop: "20%" },
    "tones: warn, the share of its tone in an icon tile, in Light",
  ),
  knob(
    "tones",
    "au-tones-success-tint",
    "percentage",
    { classic: "13%", pop: "20%" },
    "tones: success, the share of its tone in the tint, in Light",
  ),
  knob(
    "tones",
    "au-tones-success-edge",
    "percentage",
    { classic: "40%", pop: "50%" },
    "tones: success, the share of its tone in the edge of a toned surface, in Light",
  ),
  knob(
    "tones",
    "au-tones-success-tile",
    "percentage",
    { classic: "15%", pop: "16%" },
    "tones: success, the share of its tone in an icon tile, in Light",
  ),
  knob(
    "tones",
    "au-tones-mix",
    "keyword",
    { classic: "oklab", pop: "srgb" },
    "tones: the colour space a status tint, edge and tile is mixed in; srgb keeps the hue of what it tints",
  ),
  knob(
    "readonly",
    "au-readonly-box",
    "number",
    { plain: "0", boxed: "1" },
    "readonly: 1 keeps the field's box (edge, ground, insets, control height), 0 leaves the line of text",
  ),
  knob(
    "readonly",
    "au-readonly-lock",
    "number",
    { plain: "0", boxed: "1" },
    "readonly: 1 draws the lock at the inline end of a read-only field, 0 leaves it out",
  ),
  knob(
    "chosen",
    "au-chosen-fill",
    "percentage",
    { tint: "0%", solid: "100%" },
    "chosen: 100% paints the brand's fill and its glow on a chosen pill, 0% leaves the tint and the ring",
  ),
  knob(
    "chosen",
    "au-chosen-ring",
    "dimension",
    { tint: "1px", solid: "1.5px" },
    "chosen: the ring of a chosen pill without the fill, and of a chosen All that narrows nothing",
  ),
  knob(
    "plane",
    "au-plane-well",
    "percentage",
    { page: "0%", overlay: "30%" },
    "plane: how much black goes into the ground a tint is mixed into in Dark, and half of it into the fixed grounds of a balance and a chart: none on the page, enough on an overlay that a tint lies below it",
  ),
  knob(
    "marks",
    "au-marks-frame",
    "number",
    { plain: "0", outline: "1", solid: "1" },
    "marks: 1 frames the check and the cross of a status pill, 0 lets them stand alone",
  ),
  knob(
    "marks",
    "au-marks-fill",
    "number",
    { plain: "0", outline: "0", solid: "1" },
    "marks: 1 fills the shape of a status pill's mark and cuts the sign out, 0 draws lines",
  ),
  knob(
    "status",
    "au-status-edge",
    "percentage",
    { plain: "0%", edged: "100%" },
    "status: the share of its tone's edge a status pill draws",
  ),
  knob(
    "pinned",
    "au-pinned-fade",
    "dimension",
    { fade: "24px", line: "0px" },
    "pinned: how far content dissolves before it reaches a pinned bar",
  ),
  knob(
    "pinned",
    "au-pinned-line",
    "percentage",
    { fade: "0%", line: "12%" },
    "pinned: the share of the ink in the line on a pinned bar's edge; seen only without a fade",
  ),
  core(
    "Edges",
    "au-pinned-edge",
    "color-mix(in srgb, var(--au-ink-1) var(--au-pinned-line), transparent)",
    "the line on a pinned bar's edge, drawn while content runs under it",
  ),
  knob(
    "fields",
    "au-fields-white",
    "percentage",
    { recessed: "0%", raised: "100%" },
    "fields: the layer of a Dark field's ground, white at 100%, black at 0%",
  ),
  knob(
    "fields",
    "au-fields-layer",
    "percentage",
    { recessed: "44%", raised: "5%" },
    "fields: how much of that layer lies over the surface",
  ),
  knob(
    "fields",
    "au-fields-clip",
    "keyword",
    { recessed: "padding-box", raised: "border-box" },
    "fields: where the ground ends; padding-box keeps the edge off a black layer, which would dim it",
  ),
  knob(
    "gated",
    "au-gated-ground",
    "percentage",
    { outline: "0%", tint: "100%" },
    "gated: the share of the pale ground a filled button waits on",
  ),
  knob(
    "gated",
    "au-gated-edge",
    "percentage",
    { outline: "100%", tint: "0%" },
    "gated: the share of the dashed edge a filled button waits with",
  ),
  knob(
    "quiet",
    "au-quiet-fixed",
    "percentage",
    { fixed: "100%", outline: "0%", tint: "0%", inset: "0%", lift: "0%" },
    "quiet: the share of the brand's fixed fill in a quiet surface",
  ),
  knob(
    "quiet",
    "au-quiet-layer",
    "percentage",
    { fixed: "0%", outline: "3%", tint: "11%", inset: "0%", lift: "7%" },
    "quiet: the share of the quiet hue in the layer a surface lays over its ground",
  ),
  knob(
    "quiet",
    "au-quiet-paper",
    "percentage",
    { fixed: "0%", outline: "0%", tint: "0%", inset: "0%", lift: "100%" },
    "quiet: 100% gives a tile one can press a ground of its own, white in Light and a step up in Dark",
  ),
  knob(
    "quiet",
    "au-quiet-line",
    "percentage",
    { fixed: "0%", outline: "34%", tint: "15%", inset: "17%", lift: "20%" },
    "quiet: the share of the quiet hue in a surface's edge",
  ),
  knob(
    "quiet",
    "au-quiet-sink",
    "percentage",
    { fixed: "0%", outline: "0%", tint: "0%", inset: "100%", lift: "0%" },
    "quiet: how strongly a surface is let into its ground",
  ),
  knob(
    "quiet",
    "au-quiet-rise",
    "percentage",
    { fixed: "0%", outline: "0%", tint: "0%", inset: "0%", lift: "100%" },
    "quiet: how strongly a tile one can press is raised off its ground",
  ),
  knob(
    "quiet",
    "au-quiet-plain",
    "percentage",
    { fixed: "0%", outline: "100%", tint: "0%", inset: "0%", lift: "0%" },
    "quiet: 100% tints the icon box, because the surface under it is nearly as white as the card",
  ),
  core(
    "Surfaces",
    "au-quiet-hue",
    "var(--au-quiet-source, var(--au-ink-3))",
    "the hue the quiet roles mix: the brand's, or its quiet ink where its stylesheet is older than the slot",
  ),
  core(
    "Surfaces",
    "au-quiet-ground",
    `color-mix(in srgb, var(--au-surface-sunken) var(--au-quiet-fixed), color-mix(in srgb, ${QUIET_SUNK} var(--au-quiet-sink), ${quietLayer("var(--au-quiet-layer)")}))`,
    "ground of a quiet surface: a well, a note, a neutral chip",
  ),
  core(
    "Surfaces",
    "au-quiet-tile",
    `color-mix(in srgb, ${QUIET_PAPER} var(--au-quiet-paper), var(--au-quiet-ground))`,
    "ground of a quiet surface one can press: a tile that is a link or a button",
  ),
  core(
    "Surfaces",
    "au-quiet-track",
    `color-mix(in srgb, var(--au-surface-sunken) var(--au-quiet-fixed), ${quietLayer("10%")})`,
    "ground of what always needs a fill: the track of a switch, a small key in a field, a toolbar control under a pointer",
    { aliases: ["secondary"] },
  ),
  core(
    "Surfaces",
    "au-quiet-icon",
    `color-mix(in srgb, var(--au-surface-raised) var(--au-quiet-fixed), color-mix(in srgb, ${quietLayer("11%")} var(--au-quiet-plain), ${QUIET_PLATE}))`,
    "ground of the icon box in a quiet surface: the card's in Light and a step up in Dark, tinted where the surface has hardly a fill",
  ),
  core(
    "Surfaces",
    "au-quiet-tile-icon",
    `color-mix(in srgb, ${quietLayer("11%")} var(--au-quiet-paper), var(--au-quiet-icon))`,
    "ground of the icon box in a tile one can press",
  ),
  core(
    "Surfaces",
    "au-quiet-edge",
    `light-dark(${quietLayer("var(--au-quiet-line)")}, color-mix(in srgb, ${quietLayer("30%")} var(--au-quiet-sink), ${quietLayer("var(--au-quiet-line)")}))`,
    "edge of a quiet surface; let in, it is firmer in Dark, where shade alone does not show",
  ),
  core(
    "Surfaces",
    "au-quiet-ink",
    "color-mix(in srgb, var(--au-ink-3) var(--au-quiet-fixed), color-mix(in srgb, var(--au-ink-2) 60%, var(--au-ink-3)))",
    "quiet ink on a quiet surface: a good half step up, so it holds 4.5:1 on a tint, on a tinted page and under a pointer",
  ),
  core(
    "Surfaces",
    "au-quiet-elev",
    QUIET_SINK_SHADE,
    "the depth of a quiet surface: shade inside where it is let in, else none",
    { type: "shadow" },
  ),
  core(
    "Surfaces",
    "au-quiet-tile-elev",
    [
      "var(--au-quiet-elev)",
      `inset 0 1px 0 ${quietShade("rise", 0, 10, "au-ref-white", "au-ref-white")}`,
      `0 1px 2px ${quietShade("rise", 8, 40)}`,
      `0 6px 16px -6px ${quietShade("rise", 16, 50)}`,
    ].join(", "),
    "the depth of a tile one can press: let in like its look, or raised with a soft drop",
    { type: "shadow" },
  ),
  core(
    "Surfaces",
    "au-quiet-frame",
    "inset 0 0 0 1px var(--au-quiet-edge), var(--au-quiet-elev)",
    "the edge and the depth of a quiet surface without a border of its own, one box shadow",
    { type: "shadow" },
  ),
  core(
    "Surfaces",
    "au-quiet-band",
    "color-mix(in srgb, var(--au-surface-sunken) var(--au-quiet-fixed), color-mix(in oklab, var(--au-quiet-hue) 7%, var(--au-surface)))",
    "opaque quiet ground, for what has to cover the page under it: the shell round the page",
  ),
  core(
    "Surfaces",
    "au-quiet-film",
    `color-mix(in srgb, var(--au-state-hover) var(--au-quiet-fixed), ${quietLayer("8%")})`,
    "the layer a pressable quiet surface gets under a pointer, in its own hue",
  ),
  core(
    "Surfaces",
    "au-quiet-film-press",
    `color-mix(in srgb, var(--au-state-press) var(--au-quiet-fixed), ${quietLayer("16%")})`,
    "the layer a pressable quiet surface gets while it is held",
  ),
  core(
    "Surfaces",
    "au-quiet-hover",
    `color-mix(in srgb, var(--au-surface-hover) var(--au-quiet-fixed), ${quietLayer("8%")})`,
    "ground of a row, a menu item or a ghost control under a pointer",
    { aliases: ["muted", "accent"] },
  ),
  core(
    "Edges",
    "au-edge-rule",
    "color-mix(in srgb, var(--au-ink-1) 20%, transparent)",
    "the rule above a total: the one divider firmer than the hairline",
  ),
  core("Surfaces", "au-blur-glass", "14px", "blur behind a glass surface", {
    type: "dimension",
    aliases: ["blur-glass"],
  }),
  core(
    "Surfaces",
    "au-pinned-shade",
    "color-mix(in srgb, var(--au-ink-1) 12%, transparent)",
    "shadow colour of a card that floats on pinned chrome's ground",
    { dark: "color-mix(in srgb, var(--au-ref-black) 50%, transparent)" },
  ),

  // ── Primary: what derives from the brand's slots ──
  core(
    "Primary",
    "au-primary-tint",
    tint("au-primary-tint-source"),
    "brand tint: the ground of a brand-toned surface",
    { aliases: ["brand-tint"] },
  ),
  core(
    "Primary",
    "au-primary-on-tint",
    "var(--au-primary-text)",
    "text on the brand tint",
    { aliases: ["brand-on-tint"] },
  ),
  core(
    "Primary",
    "au-primary-tint-hover",
    "color-mix(in oklab, var(--au-primary-tint-source) 15%, var(--au-tint-plane))",
    "hover of a brand-tint control: a step deeper instead of grey",
    {
      dark: "color-mix(in oklab, var(--au-primary-tint-source) 28%, var(--au-tint-plane))",
      aliases: ["brand-tint-hover"],
    },
  ),
  core(
    "Primary",
    "au-primary-edge",
    edge("au-primary-mix-source"),
    "edge of a brand-toned surface",
    { aliases: ["brand-edge"] },
  ),
  core(
    "Primary",
    "au-highlight",
    "color-mix(in oklch, var(--au-primary-mix-source) 22%, transparent)",
    "::selection",
    {
      dark: "color-mix(in oklch, var(--au-primary-mix-source) 35%, transparent)",
      aliases: ["highlight"],
    },
  ),

  // ── Selected: a value the user chose ──
  // Checked box, switch on, chosen option, selected chip, row or day, the
  // current page of a pager. Built from the brand by default; a brand points
  // it elsewhere by setting these rows. Never by colour alone: a selected
  // control also carries a check, a fill or a weight change.
  core(
    "Selected",
    "au-selected",
    "var(--au-primary-fill)",
    "fill of a chosen value: a checked box, a switch that is on, a selected chip (>= 3:1 on card)",
  ),
  core(
    "Selected",
    "au-on-selected",
    "var(--au-primary-on)",
    "text and marks on the selected fill (>= 4.5:1)",
  ),
  core(
    "Selected",
    "au-selected-tint",
    tint("au-selected-tint-source"),
    "quiet ground of a selected row, option card or day range (its ink holds >= 4.5:1 on it)",
  ),
  core(
    "Selected",
    "au-selected-edge",
    "var(--au-primary-text)",
    "edge or ring of a selected option card (>= 3:1 on card)",
  ),
  core(
    "Selected",
    "au-selected-hover",
    "color-mix(in oklab, var(--au-selected) 86%, var(--au-ink-1))",
    "hover of a filled selected control: the fill mixed with ink, opaque (one step deeper in both modes, so its on-colour holds)",
    {
      dark: "color-mix(in oklab, var(--au-selected) 86%, var(--au-ref-black))",
    },
  ),

  // ── Current: where the user is ──
  // Nav item, tab, breadcrumb, current step, current table row. A soft brand
  // ground with the brand's text colour; the indicator (pill or underline)
  // carries the state without colour.
  core(
    "Current",
    "au-current-fill",
    "var(--au-primary-tint)",
    "ground of the current nav item or step: a soft brand tint",
  ),
  core(
    "Current",
    "au-current-ink",
    "var(--au-primary-on-tint)",
    "text of the current item on its ground (>= 4.5:1)",
  ),
  core(
    "Current",
    "au-current-indicator",
    "var(--au-primary-fill)",
    "the current tab's underline, the current item's pill or bar: the brand fill, in Dark the brand's text step (>= 3:1 on card and on the current fill)",
    { dark: "var(--au-primary-text)" },
  ),

  // ── State layers: hover and press, one strength kit-wide ──
  core(
    "State layers",
    "au-state-hover-mix",
    "5%",
    "the hover share: for a toned control that mixes its own currentColor",
    { type: "percentage", dark: "7%" },
  ),
  core(
    "State layers",
    "au-state-press-mix",
    "9%",
    "the press share: for a toned control that mixes its own currentColor",
    { type: "percentage", dark: "12%" },
  ),
  core(
    "State layers",
    "au-state-hover",
    `color-mix(in srgb, ${LAYER_INK} var(--au-state-hover-mix), transparent)`,
    "hover layer over any ground: ink in Light, white in Dark",
  ),
  core(
    "State layers",
    "au-state-press",
    `color-mix(in srgb, ${LAYER_INK} var(--au-state-press-mix), transparent)`,
    "press layer over any ground",
  ),
  core(
    "State layers",
    "au-press",
    `color-mix(in srgb, ${LAYER_INK} var(--au-state-press-mix), var(--au-surface-hover))`,
    "the pressed well: the hover ground with the press layer, opaque",
  ),

  // ── Size: control heights (rem; 2.75rem = 44px) ──
  // `sm` is for rows, toolbars and table cells, never a form column.
  size(
    "Size",
    "au-control-h-sm",
    "2rem",
    "small control height: rows, toolbars, table cells; 44px under a coarse pointer",
    {
      coarse: "2.75rem",
      density: {
        compact: { value: "2rem", coarse: "2.75rem" },
        touch: { value: "2.75rem" },
      },
    },
  ),
  size(
    "Size",
    "au-control-h-md",
    "2.75rem",
    "the default control height; the row height inside a row scope",
  ),
  size("Size", "au-control-h-lg", "3.25rem", "large control height"),
  size("Size", "au-control-h-xl", "4rem", "extra-large control height"),
  size(
    "Size",
    "au-control-h-row",
    "2.5rem",
    "the default control height inside a row scope (toolbar, bulk bar, filter bar, row actions)",
    {
      coarse: "2.75rem",
      density: {
        compact: { value: "2rem", coarse: "2.75rem" },
        touch: { value: "2.75rem" },
      },
    },
  ),
  size(
    "Size",
    "au-field-h",
    "var(--au-control-h-md)",
    "the height of a form field: the default control height, held in every density",
  ),

  // ── Density: rows and spacing per density scope ──
  size(
    "Density",
    "au-row-h",
    "2.5rem",
    "a table row or a single-line list row",
    {
      coarse: "2.75rem",
      density: {
        compact: { value: "2rem", coarse: "2.75rem" },
        touch: { value: "3rem" },
      },
    },
  ),
  size(
    "Density",
    "au-row-read-h",
    "2.5rem",
    "a table row nobody can press: the same under every pointer",
    {
      density: { compact: { value: "2rem" }, touch: { value: "3rem" } },
    },
  ),
  size("Density", "au-option-h", "2.25rem", "a listbox option or a menu item", {
    coarse: "2.75rem",
    density: {
      compact: { value: "2rem", coarse: "2.75rem" },
      touch: { value: "3rem" },
    },
  }),
  size(
    "Density",
    "au-row-floor",
    "2.75rem",
    "the minimum height of a multi-line entity row",
    {
      coarse: "3.25rem",
      density: {
        compact: { value: "2.25rem", coarse: "2.75rem" },
        touch: { value: "3.25rem" },
      },
    },
  ),
  size(
    "Density",
    "au-row-pad-y",
    "0.5rem",
    "block padding of a list or table row",
    {
      density: {
        compact: { value: "0.375rem" },
        touch: { value: "0.625rem" },
      },
    },
  ),
  size(
    "Density",
    "au-card-pad",
    "1.5rem",
    "inner padding of a card; a card narrower than 40rem uses 1rem",
    {
      density: { compact: { value: "1rem" }, touch: { value: "1rem" } },
    },
  ),
  size(
    "Density",
    "au-section-gap",
    "1.5rem",
    "the gap between the sections of a page or form",
    { density: { compact: { value: "1rem" } } },
  ),
  size(
    "Density",
    "au-form-row-gap",
    "0.75rem",
    "the gap between two fields of one form group, wider from 48rem; a field's own line (hint, status, error) opens its row, and stands inside the gap from 2rem on",
    {
      wide: "1.25rem",
      density: { compact: { value: "0.75rem", wide: "1rem" } },
    },
  ),
  size(
    "Density",
    "au-hit-min",
    "2.75rem",
    "the minimum hit target of anything pressable on a touch screen, in every density",
  ),

  // ── The primary button: fill and press grammar ──
  core(
    "Button",
    "au-button-primary-fill",
    "linear-gradient(100deg, var(--au-primary-partner) 0%, var(--au-primary-fill) 50%, var(--au-primary-partner) 100%)",
    "primary button fill, 200% wide: the duo of the fill and its partner (a brand with partner = fill gets a flat fill)",
    { tier: "comp", type: "gradient", aliases: ["c-duo"] },
  ),
  core(
    "Button",
    "au-button-primary-shift",
    "50%",
    "hover moves the primary fill by this much",
    { tier: "comp", type: "percentage", aliases: ["c-duo-shift"] },
  ),
  core(
    "Button",
    "au-button-edge",
    share("au-field-edge-strong", "au-edges-action"),
    "edge of a neutral outline button (the secondary Button, a toolbar button): as firm as the field beside it, with a knob of its own",
    { tier: "comp" },
  ),
  // In Dark a page, a card and a dialog are three steps, so a button is a layer
  // that lies one step above whichever it stands on, not a colour of its own.
  core(
    "Button",
    "au-button-secondary-ground",
    "var(--au-surface-raised)",
    "ground of a neutral button (the secondary Button, a toolbar button): the card's white in Light, in Dark a layer one step above any surface",
    { tier: "comp", dark: white(9) },
  ),
  core(
    "Button",
    "au-button-secondary-ground-hover",
    "color-mix(in oklch, var(--au-surface-raised), var(--au-ink-1) 6%)",
    "the same button under a pointer; a Button with its menu open wears it too",
    { tier: "comp", dark: white(12) },
  ),
  core(
    "Button",
    "au-button-secondary-ground-off",
    "transparent",
    "ground of a secondary button that is disabled, a toned one too: none, so it does not read as one under a pointer",
    { tier: "comp" },
  ),
  core(
    "Button",
    "au-button-secondary-edge-off",
    "var(--au-edge)",
    "edge of a secondary button that is disabled: the hairline of a divider",
    { tier: "comp" },
  ),
  // The depth of the other buttons (data-aurora-depth). The primary is not on
  // the axis: its light and depth are brand slots.
  ...filledDepth("critical", "au-critical-fill"),
  ...filledDepth("success", "au-success-fill"),
  core(
    "Button",
    "au-button-secondary-elev",
    [
      `inset 0 1px 0 ${lift(white(90), white(10), "au-depth-key")}`,
      `0 1px 2px ${lift(ink(7), black(45), "au-depth-contact")}`,
      `0 1.5px 0 ${lift(ink(16), black(55), "au-depth-key")}`,
      `0 3px 4px -1px ${lift(ink(10), black(50), "au-depth-key")}`,
    ].join(", "),
    "a neutral button at rest: a contact shadow, and under plastic a key",
    { tier: "comp", type: "shadow" },
  ),
  core(
    "Button",
    "au-button-secondary-press",
    `inset 0 1px 2px ${lift(ink(12), black(50), "au-depth-key")}`,
    "a neutral key held down",
    { tier: "comp", type: "shadow" },
  ),
  core(
    "Button",
    "au-button-secondary-face",
    `linear-gradient(180deg, ${lift("transparent", white(5), "au-depth-key")}, ${lift(ink(4), "transparent", "au-depth-key")})`,
    "the face of a neutral key: a hint of a curve",
    { tier: "comp", type: "gradient" },
  ),
  core(
    "Button",
    "au-disabled-fill",
    "color-mix(in oklch, var(--au-ink-3) 9%, var(--au-surface-raised))",
    "disabled fill, neutral",
    {
      dark: "color-mix(in oklch, var(--au-ink-3) 10%, var(--au-surface-raised))",
      aliases: ["c-off"],
    },
  ),
  core(
    "Button",
    "au-disabled-edge",
    "color-mix(in oklch, var(--au-ink-3) 32%, var(--au-surface-raised))",
    "disabled edge",
    {
      dark: "color-mix(in oklch, var(--au-ink-3) 34%, var(--au-surface-raised))",
      aliases: ["c-off-edge"],
    },
  ),
  core(
    "Button",
    "au-disabled-ring",
    "inset 0 0 0 1px var(--au-disabled-edge)",
    "disabled edge as an inset ring",
    { type: "shadow", aliases: ["c-off-ring"] },
  ),

  // ── Filter pill ──
  core(
    "Pill",
    "au-pill-edge",
    "var(--au-button-edge)",
    "pill border at rest: the edge of a neutral button, so one toolbar row draws one outline",
    { aliases: ["pill-edge"] },
  ),
  core(
    "Pill",
    "au-pill-edge-ring",
    "inset 0 0 0 1px var(--au-pill-edge)",
    "pill border as an inset ring",
    { type: "shadow", aliases: ["pill-edge-ring"] },
  ),
  core(
    "Pill",
    "au-pill-fill-hover",
    "color-mix(in srgb, var(--au-ink-1) 4%, var(--au-surface-raised))",
    "pill under a pointer",
    { aliases: ["pill-fill-hover"] },
  ),
  core(
    "Pill",
    "au-pill-fill-press",
    "color-mix(in srgb, var(--au-ink-1) 8%, var(--au-surface-raised))",
    "pill while pressed",
    { aliases: ["pill-fill-press"] },
  ),
  core(
    "Pill",
    "au-pill-count",
    `color-mix(in srgb, color-mix(in srgb, var(--au-ink-1) 7%, var(--au-surface-raised)) var(--au-quiet-fixed), ${quietLayer("13%")})`,
    "counter shield on a pill at rest",
    { aliases: ["pill-count"] },
  ),
  core(
    "Pill",
    "au-pill-on-ground",
    "color-mix(in srgb, transparent var(--au-chosen-fill), var(--au-selected-tint))",
    "ground of a chosen pill: the chosen tint, nothing under the fill",
  ),
  core(
    "Pill",
    "au-pill-on-ring",
    "inset 0 0 0 var(--au-chosen-ring) color-mix(in srgb, transparent var(--au-chosen-fill), var(--au-selected-edge))",
    "ring of a chosen pill (>= 3:1 on card), none under the fill",
    { type: "shadow" },
  ),
  core(
    "Pill",
    "au-pill-on-ring-hover",
    "inset 0 0 0 calc(var(--au-chosen-ring) + 1px) color-mix(in srgb, transparent var(--au-chosen-fill), var(--au-selected-text))",
    "ring of a chosen pill under a pointer: a pixel firmer, in the chosen ink; its ground and its contrast stay",
    { type: "shadow" },
  ),
  core(
    "Pill",
    "au-pill-on-ring-press",
    "var(--au-pill-on-ring-hover), inset 0 2px 4px -1px color-mix(in srgb, transparent var(--au-chosen-fill), color-mix(in srgb, var(--au-selected-text) 45%, transparent))",
    "a chosen pill held: the hover ring and a shade inside its upper edge",
    { type: "shadow" },
  ),
  core(
    "Pill",
    "au-pill-on-ink",
    "color-mix(in srgb, var(--au-primary-on) var(--au-chosen-fill), var(--au-selected-text))",
    "text on a chosen pill: the fill's on-colour, or the chosen ink on the tint (>= 4.5:1)",
  ),
  core(
    "Pill",
    "au-pill-count-on",
    "color-mix(in srgb, var(--au-primary-on) var(--au-chosen-fill), var(--au-surface-raised))",
    "counter shield on a chosen pill: the fill's on-colour, or the card on the tint",
    { aliases: ["pill-count-on"] },
  ),
  core(
    "Pill",
    "au-pill-count-on-ink",
    "color-mix(in srgb, var(--au-primary-fill) var(--au-chosen-fill), var(--au-selected-text))",
    "counter text on a chosen pill",
    { aliases: ["pill-count-on-ink"] },
  ),

  // ── Tint formula ──
  core(
    "Tint",
    "au-tint-plane",
    "var(--au-tint-ground)",
    "what a tint is mixed into where it lies: the tint ground, and on an overlay in Dark a darker step of it, with no colour of its own",
    {
      dark: "color-mix(in oklab, var(--au-ref-black) var(--au-plane-well), var(--au-tint-ground))",
    },
  ),
  core(
    "Tint",
    "au-tint-mix",
    "13%",
    "share of the tone in every tint (Light 13 %, Dark 18 %): the strongest tint on which muted text still reads at 4.5:1",
    { type: "percentage", dark: "18%", aliases: ["tint-mix"] },
  ),

  // ── Critical ──
  core(
    "Critical",
    "au-critical-fill",
    "var(--au-ref-critical-9)",
    "failure fill behind white",
    {
      aliases: ["sev-critical", "destructive", "color-severity-critical"],
    },
  ),
  core(
    "Critical",
    "au-critical-mark",
    "var(--au-ref-critical-mark)",
    "the failure mark (a dot, an icon): 3:1 on a card and its hover ground",
    { aliases: ["sev-critical-accent"] },
  ),
  core(
    "Critical",
    "au-critical-text",
    "var(--au-ref-critical-11)",
    "critical text",
    {
      aliases: [
        "sev-critical-text",
        "destructive-text",
        "crit-text",
        "color-severity-critical-text",
      ],
    },
  ),
  core(
    "Critical",
    "au-critical-fill-hover",
    "var(--au-ref-critical-10)",
    "hover of a filled critical surface",
    { aliases: ["sev-critical-hover"] },
  ),
  core(
    "Critical",
    "au-critical-on-fill",
    "var(--au-ref-white)",
    "text on the critical fill",
    {
      aliases: [
        "sev-critical-foreground",
        "destructive-foreground",
        "color-severity-critical-foreground",
      ],
    },
  ),
  core(
    "Critical",
    "au-critical-tint",
    statusTint("critical", "au-ref-critical-8", "24%"),
    "critical tint; Dark takes a larger share than the other tones, so an error is told from a warning by its ground too",
    {
      aliases: [
        "sev-critical-tint",
        "destructive-tint",
        "dataviz-deficit-tint",
      ],
    },
  ),
  core(
    "Critical",
    "au-critical-on-tint",
    "var(--au-critical-text)",
    "text on the critical tint",
    { aliases: ["sev-critical-on-tint"] },
  ),
  core(
    "Critical",
    "au-critical-edge",
    statusEdge("critical", "au-ref-critical-8", "46%", "au-critical-text"),
    "edge of a critical surface; Dark mixes a larger share, and of the text's lighter red, so it is as firm as the other tones",
    { aliases: ["sev-critical-edge"] },
  ),
  core(
    "Critical",
    "au-critical-tint-hover",
    statusTint("critical", "au-ref-critical-8", "30%", "tint-hover"),
    "hover of the critical tint; the critical text holds 4.5:1 on it",
    { aliases: ["destructive-tint-hover"] },
  ),
  // Dark mixes the text's lighter red, as the edge does: it stays in the hue of
  // its ground and steps as far from it as the other tones' tiles do.
  core(
    "Critical",
    "au-critical-tile",
    statusTile("critical", "au-ref-critical-8", "18%", "au-critical-text"),
    "critical icon tile, one step deeper than its ground",
    { aliases: ["sev-critical-tile"] },
  ),

  // ── Warn ──
  core(
    "Warn",
    "au-warn-fill",
    "var(--au-ref-warn-9)",
    "needs-a-human fill (surfaces only)",
    {
      aliases: ["sev-warn", "color-severity-warn"],
    },
  ),
  core(
    "Warn",
    "au-warn-on-fill",
    "var(--au-ref-warn-12)",
    "text on the amber fill: dark ink, since white measures under 2.2:1 on it",
  ),
  core("Warn", "au-warn-text", "var(--au-ref-warn-11)", "warn text", {
    aliases: ["sev-warn-text", "warn-text", "color-severity-warn-text"],
  }),
  core(
    "Warn",
    "au-warn-mark",
    "var(--au-ref-warn-10)",
    "warn mark; in Dark the plain amber already clears 3:1",
    {
      dark: "var(--au-warn-fill)",
      aliases: ["sev-warn-accent", "color-severity-warn-accent"],
    },
  ),
  core(
    "Warn",
    "au-warn-tint",
    statusTint("warn", "au-warn-fill"),
    "warn tint",
    { aliases: ["sev-warn-tint"] },
  ),
  core(
    "Warn",
    "au-warn-on-tint",
    "var(--au-warn-text)",
    "text on the warn tint",
    {
      aliases: ["sev-warn-on-tint"],
    },
  ),
  core(
    "Warn",
    "au-warn-edge",
    statusEdge("warn", "au-warn-fill", "45%"),
    "edge of a warn surface; amber is light, so Light takes a larger share of it",
    { aliases: ["sev-warn-edge"] },
  ),
  core(
    "Warn",
    "au-warn-tile",
    statusTile("warn", "au-warn-fill", "20%"),
    "warn icon tile, one step deeper than its ground",
    { aliases: ["sev-warn-tile"] },
  ),

  // ── Info ──
  core(
    "Info",
    "au-info-mark",
    "var(--au-ref-info-9)",
    "the info mark: a real blue",
    {
      aliases: ["sev-info", "color-severity-info"],
    },
  ),
  core(
    "Info",
    "au-info-fill",
    "var(--au-ref-info-10)",
    "a filled info surface behind white (a solid badge, an info button)",
  ),
  core(
    "Info",
    "au-info-fill-hover",
    "color-mix(in oklab, var(--au-info-fill), var(--au-ref-black) 18%)",
    "hover of the info fill",
  ),
  core(
    "Info",
    "au-info-on-fill",
    "var(--au-ref-white)",
    "text on the info fill",
  ),
  core("Info", "au-info-text", "var(--au-info-mark)", "info text", {
    aliases: ["sev-info-text"],
  }),
  core(
    "Info",
    "au-info-tint-source",
    "var(--au-info-mark)",
    "the colour the info tint mixes from; Dark takes a deeper blue than its pale mark, so the ground still reads blue",
    { dark: "var(--au-ref-info-8)", aliases: ["sev-info-tint-source"] },
  ),
  core("Info", "au-info-tint", tint("au-info-tint-source"), "info tint", {
    aliases: ["sev-info-tint"],
  }),
  core(
    "Info",
    "au-info-on-tint",
    "var(--au-info-text)",
    "text on the info tint",
    {
      aliases: ["sev-info-on-tint"],
    },
  ),
  core(
    "Info",
    "au-info-edge",
    edge("au-info-mark"),
    "edge of an info surface",
    {
      aliases: ["sev-info-edge"],
    },
  ),
  core(
    "Info",
    "au-info-tile",
    tile("au-info-mark"),
    "info icon tile, one step deeper than its ground",
    { aliases: ["sev-info-tile"] },
  ),

  // ── Success ──
  core(
    "Success",
    "au-success-fill",
    "var(--au-ref-success-9)",
    "settled-good fill behind white: the one green",
    { aliases: ["positive", "cta-success", "cta-einnahme"] },
  ),
  core(
    "Success",
    "au-success-on-fill",
    "var(--au-ref-white)",
    "text on the success fill",
    {
      aliases: ["positive-foreground"],
    },
  ),
  core(
    "Success",
    "au-success-fill-hover",
    "color-mix(in oklab, var(--au-success-fill), var(--au-ref-black) 18%)",
    "hover of the success fill",
    { aliases: ["cta-success-hover"] },
  ),
  core(
    "Success",
    "au-success-text",
    "var(--au-ref-success-11)",
    "green text on card and hover ground",
    {
      aliases: [
        "positive-text",
        "sev-success-text",
        "einnahme-ink-aa",
        "einnahme-strong",
      ],
    },
  ),
  core(
    "Success",
    "au-success-mark",
    "var(--au-success-fill)",
    "settled-good mark, so dot and word share a hue; Dark takes the text green",
    { dark: "var(--au-success-text)", aliases: ["sev-success"] },
  ),
  core(
    "Success",
    "au-success-tint",
    statusTint("success", "au-ref-success-8"),
    "success tint",
    { aliases: ["positive-tint", "sev-success-tint"] },
  ),
  core(
    "Success",
    "au-success-on-tint",
    "var(--au-success-text)",
    "text on the success tint",
    { aliases: ["sev-success-on-tint"] },
  ),
  core(
    "Success",
    "au-success-edge",
    statusEdge("success", "au-ref-success-8", "40%"),
    "edge of a success surface",
    { aliases: ["sev-success-edge"] },
  ),
  core(
    "Success",
    "au-success-tile",
    statusTile("success", "au-ref-success-8", "15%"),
    "success icon tile, one step deeper than its ground",
    { aliases: ["sev-success-tile"] },
  ),

  // ── Neutral and open ──
  core(
    "Neutral",
    "au-neutral-tile",
    tile("au-ink-3", 12),
    "neutral icon tile: ink at alpha, the same one-step-deeper rule",
    { aliases: ["neutral-tile"] },
  ),
  core(
    "Neutral",
    "au-neutral-tint",
    `color-mix(in srgb, ${tint("au-ink-3")} var(--au-quiet-fixed), var(--au-quiet-ground))`,
    "neutral tint: the ground of a neutral chip or notice, a quiet surface",
    { aliases: ["neutral-tint"] },
  ),
  core(
    "Neutral",
    "au-neutral-on-tint",
    "var(--au-ink-2)",
    "text on the neutral tint",
    {
      aliases: ["neutral-on-tint"],
    },
  ),
  core(
    "Neutral",
    "au-neutral-edge",
    `color-mix(in srgb, ${edge("au-ink-3", 32)} var(--au-quiet-fixed), var(--au-quiet-edge))`,
    "edge of a neutral surface",
    { aliases: ["neutral-edge"] },
  ),
  core(
    "Open",
    "au-open-tint",
    `color-mix(in srgb, ${tint("au-open-mark")} var(--au-quiet-fixed), var(--au-quiet-ground))`,
    "tint of something merely open",
    {
      aliases: ["open-tint"],
    },
  ),
  core(
    "Open",
    "au-open-on-tint",
    "var(--au-quiet-ink)",
    "text on the open tint",
    {
      aliases: ["open-on-tint"],
    },
  ),

  // ── Charts: the substrate every chart shares ──
  core(
    "Charts",
    "au-chart-halo",
    "var(--au-ref-white)",
    "the ring that lifts a dot off its line",
    { dark: "var(--au-surface-raised)", aliases: ["dataviz-halo"] },
  ),
  // Data, not a judgement: these stay the same in every set of status tones.
  core(
    "Charts",
    "au-chart-negative",
    "var(--au-ref-chart-negative)",
    "the negative series (a loss, a shortfall): its line, dot or bar (>= 3:1 on card and page)",
    { aliases: ["dataviz-deficit"] },
  ),
  core(
    "Charts",
    "au-chart-negative-strong",
    "var(--au-ref-critical-chart)",
    "the stronger negative series (a loss, a shortfall)",
    { aliases: ["dataviz-deficit-strong"] },
  ),
  core(
    "Charts",
    "au-chart-negative-tint",
    "light-dark(color-mix(in srgb, var(--au-chart-negative) 10.5%, var(--au-surface-raised)), color-mix(in oklab, var(--au-ref-black) calc(var(--au-plane-well) * 0.5), var(--au-ref-chart-negative-ground)))",
    "the ground of an area or a chip of the negative series; on an overlay in Dark a darker step of it, like every tint",
  ),
  core(
    "Charts",
    "au-chart-positive",
    "var(--au-ref-chart-positive)",
    "the positive series (income, a surplus): its line, dot or bar (>= 3:1 on a card and the plain page; 2.98:1 in Light where a page's wash is darkest)",
  ),
  core(
    "Charts",
    "au-chart-positive-tint",
    "light-dark(color-mix(in srgb, var(--au-chart-positive) 10%, var(--au-surface-raised)), color-mix(in oklab, var(--au-ref-black) calc(var(--au-plane-well) * 0.5), var(--au-ref-chart-positive-ground)))",
    "the ground of an area or a chip of the positive series; on an overlay in Dark a darker step of it, like every tint",
  ),

  // ── Figures: a balance that stands as a figure ──
  core(
    "Figures",
    "au-figure-negative",
    "var(--au-chart-negative-strong)",
    "text of a balance below zero (>= 4.5:1 on card, page and wash): data, not a judgement, so no error colour; a brand may set it",
  ),
  core(
    "Figures",
    "au-figure-negative-mark",
    "var(--au-chart-negative)",
    "the curve, dot or bar of a balance below zero; a brand may set it",
  ),
  core(
    "Figures",
    "au-figure-negative-tint",
    "var(--au-chart-negative-tint)",
    "the ground of a chip or an area of a balance below zero; a brand may set it",
  ),
  core(
    "Figures",
    "au-figure-positive",
    "var(--au-ink-1)",
    "text of a balance above zero: the strong ink, since only a level below zero is told by colour; a brand may set it",
  ),
  core(
    "Figures",
    "au-figure-positive-mark",
    "var(--au-chart-positive)",
    "the curve, dot or bar of a balance above zero; a brand may set it",
  ),
  core(
    "Figures",
    "au-figure-positive-tint",
    "var(--au-chart-positive-tint)",
    "the ground of a chip or an area of a balance above zero; a brand may set it",
  ),

  // ── Loading ──
  core(
    "Loading",
    "au-skeleton",
    "color-mix(in oklab, var(--au-ink-1) var(--au-skeleton-mix), transparent)",
    "loading placeholder block (bg-skeleton): ink at alpha, so it composes over whatever ground it sits on",
    { aliases: ["skeleton"] },
  ),
  core("Loading", "au-skeleton-mix", "13%", "the ink share in the skeleton", {
    type: "percentage",
    dark: "10%",
    aliases: ["skeleton-mix"],
  }),

  // ── Elevation: lip, hairline ring, surface step, drop ──
  core(
    "Elevation",
    "au-elev-0",
    "inset 0 0 0 1px var(--au-edge-hairline)",
    "flat: hairline only",
    {
      type: "shadow",
      aliases: ["elev-0"],
    },
  ),
  ...[1, 2, 3, 4].map((n) =>
    core(
      "Elevation",
      `au-elev-${n}`,
      `var(--au-elev-${n}-lip), inset 0 0 0 1px var(--au-edge-hairline), var(--au-elev-${n}-surface), var(--au-elev-${n}-drop)`,
      [
        "card at rest",
        "card on hover, raised row",
        "popover, menu, toast",
        "modal, sheet",
      ][n - 1]!,
      {
        type: "shadow",
        aliases:
          n === 1
            ? ["elev-1", "shadow-card-edge"]
            : n === 2
              ? ["elev-2", "shadow-card-edge-lift"]
              : [`elev-${n}`],
      },
    ),
  ),
];
