/**
 * Core tokens: the same in every brand.
 *
 * Two kinds live here. Refs hold the status tones as literals: a tenant
 * cannot repaint "critical", so those primitives are the core's. Roles hold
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

/** `X` at the tint share into the tint ground, mixed in OKLab. */
const tint = (source: string) =>
  `color-mix(in oklab, var(--${source}) var(--au-tint-mix), var(--au-tint-ground))`;
/** The edge of a toned surface: the tone at a fixed share into the card. */
const edge = (source: string, share = 40) =>
  `color-mix(in oklab, var(--${source}) ${share}%, var(--au-surface-raised))`;
/** An icon tile: the tone at alpha, one step deeper than its ground. */
const tile = (source: string, share = 15) =>
  `color-mix(in oklab, var(--${source}) ${share}%, transparent)`;

/** A size row: a dimension, with its coarse-pointer, wide-screen and density values. */
const size = (
  group: string,
  name: string,
  value: string,
  description: string,
  extra: Pick<Extra, "coarse" | "wide" | "density"> = {},
) => core(group, name, value, description, { type: "dimension", ...extra });

/** A knob of a look axis: a plain number or a keyword per preset, the default's as its own. */
const knob = <A extends LookAxisName>(
  axis: A,
  name: string,
  type: "percentage" | "dimension" | "number" | "keyword",
  presets: Readonly<Record<LookPreset<A>, string>>,
  description: string,
) =>
  core(
    "Look axes",
    name,
    presets[LOOK_AXES[axis].default as LookPreset<A>],
    description,
    {
      type,
      look: { axis, presets } as LookValues,
    },
  );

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
  ref(
    "au-ref-critical-9",
    "#dc2626",
    "critical, solid: the fill behind white",
    "#d32f2f",
  ),
  ref("au-ref-critical-10", "#b91c1c", "critical, solid hover", "#be2a2a"),
  ref("au-ref-critical-11", "#b91c1c", "critical, text", "#ff7777"),
  ref(
    "au-ref-critical-chart",
    "#be123c",
    "critical, the stronger chart series",
    "#ff6b8f",
  ),
  ref("au-ref-warn-9", "#f59e0b", "warn, solid: the amber fill"),
  ref(
    "au-ref-warn-10",
    "#ba7c16",
    "warn, the mark on a light ground (>= 3:1 on card, hover ground and wash)",
  ),
  ref("au-ref-warn-11", "#b45309", "warn, text", "#fbbf24"),
  ref("au-ref-warn-12", "#451a03", "warn, the dark ink on the amber fill"),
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
  ref("au-ref-success-9", "#0d7654", "success, solid: the one green"),
  ref("au-ref-success-11", "#0d7654", "success, text", "#4dd3a5"),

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
    "color-mix(in oklab, var(--au-primary-tint-source) 15%, var(--au-tint-ground))",
    "hover of a brand-tint control: a step deeper instead of grey",
    {
      dark: "color-mix(in oklab, var(--au-primary-tint-source) 28%, var(--au-tint-ground))",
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
    "color-mix(in srgb, var(--au-ink-1) 7%, var(--au-surface-raised))",
    "counter shield on a pill at rest",
    { aliases: ["pill-count"] },
  ),
  core(
    "Pill",
    "au-pill-count-on",
    "var(--au-primary-on)",
    "counter shield on the active pill: the fill's on-colour, both modes",
    { aliases: ["pill-count-on"] },
  ),
  core(
    "Pill",
    "au-pill-count-on-ink",
    "var(--au-primary-fill)",
    "counter text on the active pill",
    { aliases: ["pill-count-on-ink"] },
  ),

  // ── Tint formula ──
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
    "failure fill behind white, and the tone the critical tint mixes from",
    {
      aliases: [
        "sev-critical",
        "destructive",
        "dataviz-deficit",
        "color-severity-critical",
      ],
    },
  ),
  core(
    "Critical",
    "au-critical-mark",
    "var(--au-critical-fill)",
    "the failure mark (a dot, an icon); Dark takes the text red, so it keeps 3:1 on a lifted surface",
    { dark: "var(--au-critical-text)", aliases: ["sev-critical-accent"] },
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
    tint("au-critical-fill"),
    "critical tint",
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
    edge("au-critical-mark"),
    "edge of a critical surface, mixed from the mark; Dark takes a larger share, so it is as firm as the other tones",
    { dark: edge("au-critical-mark", 46), aliases: ["sev-critical-edge"] },
  ),
  core(
    "Critical",
    "au-critical-tint-hover",
    "color-mix(in oklab, var(--au-critical-fill) 20%, var(--au-tint-ground))",
    "hover of the critical tint; the critical text holds 4.5:1 on it",
    {
      dark: "color-mix(in oklab, var(--au-critical-fill) 28%, var(--au-tint-ground))",
      aliases: ["destructive-tint-hover"],
    },
  ),
  // Dark takes more of the tone: its red is darker than the marks the other
  // tones mix from, so at their share the loudest tile stepped the least.
  core(
    "Critical",
    "au-critical-tile",
    tile("au-critical-fill"),
    "critical icon tile, one step deeper than its ground",
    { dark: tile("au-critical-fill", 32), aliases: ["sev-critical-tile"] },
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
  core("Warn", "au-warn-tint", tint("au-warn-fill"), "warn tint", {
    aliases: ["sev-warn-tint"],
  }),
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
    edge("au-warn-fill", 60),
    "edge of a warn surface; amber is light, so Light takes a larger share of it",
    {
      dark: edge("au-warn-fill", 45),
      aliases: ["sev-warn-edge"],
    },
  ),
  core(
    "Warn",
    "au-warn-tile",
    tile("au-warn-fill", 20),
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
    tint("au-success-mark"),
    "success tint, mixed from the mark, so the Dark tint takes the bright green",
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
    edge("au-success-mark"),
    "edge of a success surface",
    { aliases: ["sev-success-edge"] },
  ),
  core(
    "Success",
    "au-success-tile",
    tile("au-success-mark"),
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
  core("Neutral", "au-neutral-tint", tint("au-ink-3"), "neutral tint", {
    aliases: ["neutral-tint"],
  }),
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
    edge("au-ink-3", 32),
    "edge of a neutral surface",
    { aliases: ["neutral-edge"] },
  ),
  core(
    "Open",
    "au-open-tint",
    tint("au-open-mark"),
    "tint of something merely open",
    {
      aliases: ["open-tint"],
    },
  ),
  core("Open", "au-open-on-tint", "var(--au-ink-3)", "text on the open tint", {
    aliases: ["open-on-tint"],
  }),

  // ── Charts: the substrate every chart shares ──
  core(
    "Charts",
    "au-chart-halo",
    "var(--au-ref-white)",
    "the ring that lifts a dot off its line",
    { dark: "var(--au-surface-raised)", aliases: ["dataviz-halo"] },
  ),
  core(
    "Charts",
    "au-chart-negative-strong",
    "var(--au-ref-critical-chart)",
    "the stronger negative series (a loss, a shortfall)",
    { aliases: ["dataviz-deficit-strong"] },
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
