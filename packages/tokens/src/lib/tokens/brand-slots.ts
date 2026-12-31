/**
 * The brand contract: every slot a brand fills, with the default brand's
 * value.
 *
 * A slot is a role whose value is the brand's to choose: surfaces, the ink
 * ladder, edges, the primary hue and what is drawn from it, the wash, the
 * shadows. The default brand's values are the palette the package ships
 * until the owner picks Aurora's own look. A brand file refills any subset;
 * `createBrand` refills all of them from two seeds.
 *
 * Literals are allowed here and nowhere else in the role tiers: a brand is
 * data.
 */
import { tierOf } from "./core.js";
import type { BrandValues, TokenDef, TokenType } from "./types.js";

type Extra = Partial<
  Pick<TokenDef, "aliases" | "dark" | "tier" | "type" | "p3">
>;

function slot(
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
    owner: "brand",
    type,
    group,
    light,
    ...(extra.dark === undefined ? {} : { dark: extra.dark }),
    ...(extra.p3 ? { p3: extra.p3 } : {}),
    description,
    ...(extra.aliases ? { aliases: extra.aliases } : {}),
  };
}

export const BRAND_SLOTS: readonly TokenDef[] = [
  // ── Shape and type: the brand's corners and its typeface ──
  slot(
    "Shape",
    "au-radius",
    "0.625rem",
    "the base radius: a generated brand sets its control radius here; the default brand keeps 0.625rem (10px at a 16px root, and it scales with the root font size)",
    { type: "dimension", aliases: ["radius"] },
  ),
  slot(
    "Shape",
    "au-radius-inner",
    "6px",
    "chips, tags, a well inside a control",
    {
      type: "dimension",
      aliases: ["radius-inner"],
    },
  ),
  slot(
    "Shape",
    "au-radius-control",
    "10px",
    "buttons, fields, pills, interactive rows",
    { type: "dimension", aliases: ["radius-control"] },
  ),
  slot(
    "Shape",
    "au-radius-surface",
    "14px",
    "cards, sheets, popovers, dialogs",
    {
      type: "dimension",
      aliases: ["radius-surface"],
    },
  ),
  slot(
    "Shape",
    "au-radius-stage",
    "24px",
    "the one stage card of a public page",
    {
      type: "dimension",
      aliases: ["radius-stage"],
    },
  ),
  slot(
    "Type",
    "au-font-sans",
    '"Inter Variable", "Inter Fallback", ui-sans-serif, system-ui, sans-serif',
    "the typeface of the interface; loading a face is the app's job",
    { type: "fontFamily" },
  ),

  // ── Surfaces ──
  slot("Surfaces", "au-surface", "#ffffff", "page ground under the wash", {
    dark: "oklch(0.165 0.022 295)",
    aliases: ["background"],
  }),
  slot(
    "Surfaces",
    "au-surface-raised",
    "#ffffff",
    "card, sheet: the ground every pair is measured on",
    { dark: "oklch(0.21 0.026 295)", aliases: ["card"] },
  ),
  slot(
    "Surfaces",
    "au-surface-overlay",
    "#ffffff",
    "menus, popovers, dialogs",
    {
      dark: "oklch(0.255 0.03 295)",
      aliases: ["popover"],
    },
  ),
  slot(
    "Surfaces",
    "au-surface-sunken",
    "#f5f2f7",
    "quiet fill: secondary buttons, wells",
    { dark: "oklch(0.245 0.035 295)" },
  ),
  slot(
    "Surfaces",
    "au-surface-hover",
    "#f5f2f7",
    "hover ground of rows and ghost controls",
    { dark: "oklch(0.245 0.035 295)" },
  ),
  slot(
    "Surfaces",
    "au-quiet-source",
    "oklch(0.55 0.24 292)",
    "the hue of a quiet surface, its edge and the ground under a pointer: a lively relative of the greys, told from the brand's tint, which marks what is chosen",
    { dark: "oklch(0.76 0.12 295)" },
  ),
  slot("Surfaces", "au-surface-hero", "#faf7fb", "the hero amount field", {
    dark: "var(--au-surface-sunken)",
    aliases: ["amount-surface"],
  }),
  slot(
    "Surfaces",
    "au-surface-glass",
    "rgb(255 255 255 / 0.7)",
    "glass behind overlays",
    { dark: "rgb(20 16 32 / 0.72)", aliases: ["surface-glass"] },
  ),
  slot(
    "Surfaces",
    "au-surface-glass-bar",
    "rgb(255 255 255 / 0.88)",
    "sticky list head with text scrolling under it",
    { dark: "rgb(20 16 32 / 0.9)", aliases: ["glass-bar"] },
  ),
  slot(
    "Surfaces",
    "au-scrim",
    "rgb(26 20 40 / 0.55)",
    "the one scrim behind every overlay",
    {
      dark: "rgb(0 0 0 / 0.66)",
      aliases: ["overlay-scrim"],
    },
  ),
  slot(
    "Surfaces",
    "au-shell-ground",
    "linear-gradient(135deg, light-dark(#fff1f6, #100315) 0%, light-dark(#f4eeff, #090619) 52%, light-dark(#ecf3ff, #01081b) 100%)",
    "app shell ground: a wash, or one flat surface",
    { tier: "comp", type: "gradient", aliases: ["bg-wash"] },
  ),

  // ── Ink ladder (text on card) ──
  slot("Ink", "au-ink-1", "#181320", "headings, values, primary text", {
    dark: "#f5f1fb",
    aliases: ["ink-900", "foreground", "card-foreground", "popover-foreground"],
  }),
  slot("Ink", "au-ink-2", "#383442", "secondary text, labels", {
    dark: "oklch(0.84 0.03 300)",
    aliases: ["ink-700", "secondary-foreground", "accent-foreground"],
  }),
  slot(
    "Ink",
    "au-ink-3",
    "#6b6776",
    "the floor for text: meta, captions (>= 4.5:1)",
    {
      dark: "oklch(0.69 0.04 298)",
      aliases: ["ink-500", "muted-foreground", "open-ink"],
    },
  ),
  slot(
    "Ink",
    "au-ink-4",
    "#8e8899",
    "non-text only: icons, chevrons, hairline marks (>= 3:1 on card and hover ground)",
    { dark: "oklch(0.58 0.04 298)", aliases: ["ink-300"] },
  ),

  // ── Edges ──
  slot("Edges", "au-edge", "rgb(36 24 48 / 0.08)", "default border colour", {
    dark: "rgb(255 255 255 / 0.1)",
    aliases: ["border"],
  }),
  slot(
    "Edges",
    "au-edge-input",
    "rgb(36 24 48 / 0.1)",
    "input border of plain controls",
    {
      dark: "rgb(255 255 255 / 0.14)",
      aliases: ["input"],
    },
  ),
  slot(
    "Edges",
    "au-edge-hairline",
    "rgb(36 24 48 / 0.06)",
    "card ring, dividers",
    {
      dark: "rgb(255 255 255 / 0.07)",
      aliases: ["hairline"],
    },
  ),
  slot(
    "Fields",
    "au-field-edge-strong",
    "rgb(36 24 48 / 0.48)",
    "the field edge at full strength (>= 3:1 on the card and the page grounds): what --au-field-edge takes its share of",
    { dark: "rgb(255 255 255 / 0.34)" },
  ),
  slot(
    "Fields",
    "au-field-edge-hover-strong",
    "rgb(36 24 48 / 0.72)",
    "the field edge under a pointer at full strength: >= 1.25:1 against the strong rest edge",
    { dark: "rgb(255 255 255 / 0.55)" },
  ),
  slot(
    "Fields",
    "au-field-disabled-ground",
    "var(--au-surface-sunken)",
    "disabled field ground: the quiet fill in Light, none in Dark, where a field to type in has a ground of its own",
    { dark: "transparent" },
  ),
  slot(
    "Fields",
    "au-field-edge-readonly-strong",
    "rgb(36 24 48 / 0.2)",
    "the read-only field edge at full strength: quieter than the field, firmer than the hairline",
    { dark: "rgb(255 255 255 / 0.17)" },
  ),
  slot(
    "Fields",
    "au-control-edge",
    "rgb(36 24 48 / 0.5)",
    "checkbox and radio edge (>= 3:1)",
    { dark: "rgb(255 255 255 / 0.45)", aliases: ["control-border"] },
  ),

  // ── Primary ──
  slot(
    "Primary",
    "au-identity",
    "#ff1e8c",
    "the brand's identity colour: rails, marks, the logo; never text",
    {
      p3: { light: "oklch(0.656 0.273 359.5)" },
      aliases: ["brand-vivid"],
    },
  ),
  slot(
    "Primary",
    "au-primary-fill",
    "#d6116f",
    "buttons and selected states: the fill behind white, or whatever the brand's on-colour is (>= 4.5:1)",
    { aliases: ["primary-strong", "primary"] },
  ),
  slot("Primary", "au-primary-on", "#ffffff", "text on the primary fill", {
    aliases: ["primary-foreground"],
  }),
  slot(
    "Primary",
    "au-primary-text",
    "#c71e6e",
    "links, active labels, brand text",
    {
      dark: "#ff70b0",
      aliases: ["primary-text"],
    },
  ),
  slot(
    "Primary",
    "au-primary-partner",
    "#c411b5",
    "the fill's partner in the primary button duo, isoluminant with the fill",
    { aliases: ["c-plum"] },
  ),
  slot(
    "Primary",
    "au-primary-tint-source",
    "color-mix(in oklab, var(--au-identity) 30%, var(--au-primary-partner))",
    "the colour the brand tint mixes from",
    { aliases: ["brand-tint-source"] },
  ),
  slot(
    "Primary",
    "au-primary-mix-source",
    "var(--au-identity)",
    "the colour the brand edge, a chosen row, the brand dot and the text highlight mix from: the identity, or a step of its ramp where the identity does not stand 3:1 off the card",
  ),
  slot(
    "Primary",
    "au-selected-tint-source",
    "var(--au-selected)",
    "the colour the tint of a chosen thing mixes from: the chosen fill, or the brand tint's source, which a generated brand solves for the ink on it (a stronger one where that tint is as pale as a row under a pointer)",
    { dark: "var(--au-primary-tint-source)" },
  ),
  slot(
    "Primary",
    "au-selected-text",
    "var(--au-primary-text)",
    "label of a chosen thing on a quiet ground: the brand's text ink, or the strongest ink where that ink is nearly grey (>= 4.5:1 on card and on the chosen tint)",
  ),
  slot(
    "Primary",
    "au-focus-ring",
    "var(--au-primary-text)",
    "the focus outline (>= 3:1 on every surface)",
    { aliases: ["ring"] },
  ),
  slot(
    "Primary",
    "au-selection",
    "#5b54c9",
    "ink of a selected control (a checked box, the active segment)",
    { dark: "#a99cff", aliases: ["selection", "control"] },
  ),
  slot(
    "Primary",
    "au-gradient-brand",
    "linear-gradient(92deg, #ff1e8c, #a855f7 55%, #3b82f6)",
    "bare brand ramp: spines, dots",
    {
      type: "gradient",
      p3: {
        light:
          "linear-gradient(92deg, oklch(0.656 0.273 359.5), oklch(0.627 0.249 303.9) 55%, oklch(0.623 0.201 259.8))",
      },
      aliases: ["gradient-brand"],
    },
  ),
  slot(
    "Primary",
    "au-gradient-brand-strong",
    "linear-gradient(92deg, #de0077, #9a44e7 55%, #266de0)",
    "the ramp that carries a white label",
    { type: "gradient", aliases: ["gradient-brand-strong"] },
  ),
  slot(
    "Primary",
    "au-gradient-brand-soft",
    "linear-gradient(92deg, light-dark(rgb(255 30 140 / 0.1), rgb(255 30 140 / 0.18)), light-dark(rgb(168 85 247 / 0.1), rgb(168 85 247 / 0.18)), light-dark(rgb(59 130 246 / 0.1), rgb(59 130 246 / 0.18)))",
    "active nav pill",
    { type: "gradient", aliases: ["gradient-brand-soft"] },
  ),
  slot(
    "Primary",
    "au-glow-brand",
    "0 3px 10px rgb(255 30 140 / 0.3)",
    "the brand glow",
    {
      type: "shadow",
      dark: "0 3px 14px rgb(255 30 140 / 0.42)",
      aliases: ["glow-brand"],
    },
  ),

  // ── The primary button: light and depth ──
  slot(
    "Button",
    "au-button-primary-lip",
    "inset 0 1px 0 rgb(255 255 255 / 0.26)",
    "top light on a primary button",
    {
      tier: "comp",
      type: "shadow",
      dark: "inset 0 1px 0 rgb(255 255 255 / 0.18)",
      aliases: ["c-lip"],
    },
  ),
  slot(
    "Button",
    "au-button-primary-elev",
    "var(--au-button-primary-lip), 0 1px 2px rgb(214 17 111 / .28), 0 6px 16px -6px rgb(196 17 181 / .34)",
    "primary button glow at rest",
    {
      tier: "comp",
      type: "shadow",
      dark: "var(--au-button-primary-lip), 0 1px 2px rgb(0 0 0 / .5), 0 8px 20px -6px rgb(214 17 111 / .44)",
      aliases: ["c-elev"],
    },
  ),
  slot(
    "Button",
    "au-button-primary-elev-hover",
    "var(--au-button-primary-lip), 0 2px 4px rgb(214 17 111 / .32), 0 12px 26px -8px rgb(196 17 181 / .46)",
    "primary button glow on hover",
    {
      tier: "comp",
      type: "shadow",
      dark: "var(--au-button-primary-lip), 0 2px 4px rgb(0 0 0 / .55), 0 14px 30px -8px rgb(214 17 111 / .58)",
      aliases: ["c-elev-hi"],
    },
  ),
  slot(
    "Button",
    "au-button-primary-press",
    "0 1px 1px rgb(214 17 111 / .34), inset 0 2px 5px -1px rgb(58 4 44 / .34)",
    "primary button pressed",
    {
      tier: "comp",
      type: "shadow",
      dark: "0 1px 1px rgb(0 0 0 / .5), inset 0 2px 5px -1px rgb(26 0 18 / .5)",
      aliases: ["c-press"],
    },
  ),
  slot(
    "Pill",
    "au-pill-fill-on",
    "linear-gradient(180deg, #e01580 0%, #c2136a 100%)",
    "active pill, white label >= 4.5:1",
    { type: "gradient", aliases: ["pill-fill-on"] },
  ),

  // ── Tint ground ──
  slot(
    "Tint",
    "au-tint-ground",
    "var(--au-surface-raised)",
    "the ground a tint is mixed into; Dark takes the card's lightness without its hue, so a tint keeps its own",
    { dark: "oklch(0.21 0 0)", aliases: ["tint-ground"] },
  ),

  // ── Open ──
  slot(
    "Open",
    "au-open-mark",
    "#9187a3",
    "mark of something merely open, not overdue (>= 3:1 on card and hover ground)",
    { dark: "#8f85a8", aliases: ["neutral-open"] },
  ),

  // ── Charts ──
  slot("Charts", "au-chart-track", "rgb(36 24 48 / 0.06)", "bar track", {
    dark: "rgb(255 255 255 / 0.08)",
    aliases: ["dataviz-track", "color-dataviz-track"],
  }),
  slot("Charts", "au-chart-baseline", "rgb(36 24 48 / 0.14)", "zero line", {
    dark: "rgb(255 255 255 / 0.14)",
    aliases: ["dataviz-baseline"],
  }),
  slot("Charts", "au-chart-crosshair", "#c7c0d2", "crosshair", {
    dark: "#6f6685",
    aliases: ["dataviz-crosshair"],
  }),

  // ── Elevation parts ──
  // Light reads depth from the drop. Dark cannot (a shadow on a near-black
  // page barely shows), so each level also lifts its own surface and grades
  // its top highlight. A dialog lifts no further than a menu: both paint on the
  // overlay surface, which is a step already, and at 8.5 % muted text on it
  // measured 4.34:1. The scrim parts a dialog from the page.
  ...[1, 2, 3, 4].map((n) =>
    slot(
      "Elevation",
      `au-elev-${n}-lip`,
      "inset 0 0 0 0 transparent",
      `top highlight of level ${n}`,
      {
        type: "shadow",
        dark: `inset 0 1px 0 rgb(255 255 255 / ${[0.05, 0.08, 0.1, 0.12][n - 1]})`,
        aliases: [`elev-${n}-lip`],
      },
    ),
  ),
  ...[1, 2, 3, 4].map((n) =>
    slot(
      "Elevation",
      `au-elev-${n}-surface`,
      "inset 0 0 0 100vmax transparent",
      `surface step of level ${n}: an inset fill that paints over the background, under the content`,
      {
        type: "shadow",
        ...(n === 1
          ? {}
          : {
              dark: `inset 0 0 0 100vmax rgb(255 255 255 / ${[0.035, 0.06, 0.06][n - 2]})`,
            }),
        aliases: [`elev-${n}-surface`],
      },
    ),
  ),
  slot(
    "Elevation",
    "au-elev-1-drop",
    "0 1px 2px color-mix(in srgb, var(--au-ink-1) 5%, transparent), 0 10px 28px -10px color-mix(in srgb, var(--au-ink-1) 12%, transparent)",
    "drop shadow of level 1",
    {
      type: "shadow",
      dark: "0 1px 2px rgb(4 2 10 / 0.55), 0 14px 32px -12px rgb(4 2 10 / 0.7)",
      aliases: ["elev-1-drop", "shadow-card"],
    },
  ),
  slot(
    "Elevation",
    "au-elev-2-drop",
    "0 2px 4px color-mix(in srgb, var(--au-ink-1) 7%, transparent), 0 18px 40px -14px color-mix(in srgb, var(--au-ink-1) 18%, transparent)",
    "drop shadow of level 2",
    {
      type: "shadow",
      dark: "0 2px 4px rgb(4 2 10 / 0.55), 0 20px 44px -16px rgb(4 2 10 / 0.78)",
      aliases: ["elev-2-drop", "shadow-lift"],
    },
  ),
  slot(
    "Elevation",
    "au-elev-3-drop",
    "0 2px 6px color-mix(in srgb, var(--au-ink-1) 8%, transparent), 0 22px 48px -14px color-mix(in srgb, var(--au-ink-1) 24%, transparent)",
    "drop shadow of level 3",
    {
      type: "shadow",
      dark: "0 2px 6px rgb(4 2 10 / 0.6), 0 22px 48px -14px rgb(4 2 10 / 0.8)",
      aliases: ["elev-3-drop"],
    },
  ),
  slot(
    "Elevation",
    "au-elev-4-drop",
    "0 3px 8px color-mix(in srgb, var(--au-ink-1) 9%, transparent), 0 28px 64px -12px color-mix(in srgb, var(--au-ink-1) 30%, transparent)",
    "drop shadow of level 4",
    {
      type: "shadow",
      dark: "0 3px 8px rgb(4 2 10 / 0.6), 0 28px 64px -12px rgb(4 2 10 / 0.85)",
      aliases: ["elev-4-drop"],
    },
  ),
];

/**
 * Slot names of an earlier brand contract, to the slot that took over. Each
 * old name is a role of the core now, a share of that slot which follows a
 * look axis. `renderBrandCss` still accepts one: the role is then pinned to its
 * value on the brand's own scope, where the axis does not move it. An element
 * below that carries the axis itself takes its share of the new slot again.
 *
 * @deprecated Fill the new slot, so the brand follows `data-aurora-edges`.
 */
export const RENAMED_SLOTS: Readonly<Record<string, string>> = {
  "au-field-edge": "au-field-edge-strong",
  "au-field-edge-hover": "au-field-edge-hover-strong",
  "au-field-edge-readonly": "au-field-edge-readonly-strong",
};

/**
 * A primary button without lift: spread these over a brand's values
 * (`{ ...brand.values, ...FLAT_PRIMARY }`). Set `data-aurora-depth="flat"` with
 * it, then no button is raised: under the default a secondary button would have
 * a shadow and the primary none. The fill keeps its two colours; a brand that wants one
 * sets its partner to its fill. The glow of a selected pill
 * (`--au-glow-brand`) is a slot of its own and stays. The primary's completion
 * moment keeps its check and loses its glow, which is the hover shadow; set
 * `--bloom-shadow` on the brand scope to have one. An empty shadow, not
 * `none`, so a ring on the button still composes.
 */
export const FLAT_PRIMARY: BrandValues = {
  "au-button-primary-lip": {
    light: "inset 0 0 0 0 transparent",
    dark: "inset 0 0 0 0 transparent",
  },
  "au-button-primary-elev": { light: "0 0 #0000", dark: "0 0 #0000" },
  "au-button-primary-elev-hover": { light: "0 0 #0000", dark: "0 0 #0000" },
  "au-button-primary-press": { light: "0 0 #0000", dark: "0 0 #0000" },
};

/**
 * A brand's values, with the new slot filled from an earlier name where the
 * brand gives only that one. The stylesheet, the preview and the contrast
 * contract read a brand through this, so all three agree on its edge.
 */
export function withRenamedSlots(values: BrandValues): BrandValues {
  const filled = Object.entries(RENAMED_SLOTS).flatMap(([old, slot]) => {
    const value = values[old];
    return value ? [[slot, value] as const] : [];
  });
  return { ...Object.fromEntries(filled), ...values };
}
