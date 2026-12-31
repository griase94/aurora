/**
 * The shape of one token in Aurora's token list.
 *
 * The list is the source of truth. The stylesheets (`core.css`, a brand file,
 * the deprecated aliases), the Tailwind `@theme` mapping and the DTCG export
 * are generated from it (`generate.ts`), and a test fails when a generated
 * file is stale.
 */

/**
 * `ref`   a primitive: a literal colour with no meaning of its own. Nothing
 *         outside the token layer reads a ref.
 * `sys`   a role: what a component reads (`--au-surface-raised`,
 *         `--au-critical-text`). A role holds a reference or a formula.
 * `comp`  a component hook: a knob a brand may turn where brands
 *         legitimately differ (the shell ground, the button fill).
 * `product` a token of the first consuming app that the package still
 *         carries under its old name, until the components that read it are
 *         neutral. It has no `--au-` name and leaves with them.
 */
export type TokenTier = "ref" | "sys" | "comp" | "product";

/**
 * Who sets the value.
 * `core`  the same in every brand (formulas, status tones, structure).
 * `brand` a slot of the brand contract: the default brand fills it, a brand
 *         file or `createBrand` may refill it.
 */
export type TokenOwner = "core" | "brand";

export type TokenType =
  | "color"
  | "gradient"
  | "shadow"
  | "dimension"
  | "percentage"
  | "number"
  | "keyword"
  | "fontFamily";

export interface TokenDef {
  /**
   * The custom property name without its two dashes: `au-surface-raised`. A
   * product token keeps its old, unprefixed name.
   */
  name: string;
  tier: TokenTier;
  owner: TokenOwner;
  type: TokenType;
  /** The section the docs list it under. */
  group: string;
  /**
   * The Light value, or the only value. CSS as written into the stylesheet:
   * `var(--au-…)` references, `color-mix()`, and `light-dark(a, b)` wherever
   * only a colour inside a longer value differs by mode.
   */
  light: string;
  /**
   * The Dark value when the whole value differs. A colour is emitted once as
   * `light-dark(light, dark)`; any other type goes to the Dark block, since
   * `light-dark()` takes colours only.
   */
  dark?: string;
  /** Wide-gamut values for `@media (color-gamut: p3)`. */
  p3?: { light: string; dark?: string };
  /** One English line: what the token is for. */
  description: string;
  /**
   * Old unprefixed names that still resolve to this token, as generated
   * `--old: var(--au-new)` declarations. Deprecated (`ALIAS_WINDOW`) until
   * a cleanup release removes them.
   */
  aliases?: readonly string[];
  /**
   * The value under a coarse pointer (`@media (pointer: coarse)`), where it
   * differs: a touch target's floor. Dimensions only.
   */
  coarse?: string;
  /**
   * The value on a screen from 48rem (`md`), where it differs. Only for a
   * token with a `density` map. Dimensions only.
   */
  wide?: string;
  /**
   * The value inside a density scope (`data-aurora-density`), where it
   * differs from the comfortable value. A density the map leaves out
   * restates the comfortable value, so the nearest scope always decides.
   * Dimensions only.
   */
  density?: Partial<Record<ScopedDensity, DensityValue>>;
  /**
   * A knob of a look axis (`LOOK_AXES`): its axis and its value per preset.
   * `light` holds the default preset's value. A knob is a plain number, a
   * literal colour (`light-dark(a, b)` where the modes differ) or a keyword,
   * never a `var()`: it inherits into a nested brand scope or a Dark island as
   * it is, and the role formula there reads it beside that scope's own colours.
   */
  look?: LookValues;
}

/**
 * The densities of the attribute `data-aurora-density`, the same four
 * values as the Svelte package's `Density` (a test keeps them equal).
 * `comfortable` is the default and is what a token's own value holds.
 */
export const DENSITIES = ["comfortable", "compact", "touch", "kiosk"] as const;
export type TokenDensity = (typeof DENSITIES)[number];
/** The densities a token can restate: every one but the default. */
export type ScopedDensity = Exclude<TokenDensity, "comfortable">;

/** A token's value inside one density scope. */
export interface DensityValue {
  /** Under a fine pointer, or any pointer when `coarse` is absent. */
  value: string;
  /** Under a coarse pointer. */
  coarse?: string;
  /** On a screen from 48rem. */
  wide?: string;
}

/**
 * A look axis: one choice about how the interface looks that an app makes
 * for all of it and may make again for a part of it. The attribute goes on
 * any element, and the nearest one wins.
 */
export interface LookAxis {
  attribute: `data-aurora-${string}`;
  /** What the axis decides, in one sentence. */
  does: string;
  /**
   * The named presets, from the quietest to the strongest. Every axis also
   * takes `custom`: a scope that restates nothing, where the element sets the
   * knobs itself.
   */
  presets: readonly string[];
  /**
   * Per preset: what it is for, and what it still guarantees. `deprecated` names what
   * to use instead; such a preset works until a cleanup release.
   */
  about: Readonly<
    Record<string, { for: string; promises: string; deprecated?: string }>
  >;
  /** The preset that applies outside every scope of the axis. */
  default: string;
  /** The preset every scope takes under `prefers-contrast: more`, if any. */
  moreContrast?: string;
}

/**
 * The look axes. A new axis is one row here and its knobs in the token list
 * (`core.ts`); the generator needs no change.
 *
 * `edges`    how firmly a field and a secondary button draw their outline.
 * `depth`    how far a button other than the primary is raised off its ground.
 * `tones`    how lively critical, warn and success are.
 * `readonly` what a read-only field keeps of the editable one: its box and a
 *            lock, or the value alone.
 * `chosen`   how a chosen filter pill is marked: filled and lit, or a tint
 *            with a ring.
 * `plane`    what a tint lies on: the page and its cards, or an overlay.
 *            Aurora's overlays set it themselves.
 * `marks`    how the small mark of a status chip is drawn: the sign alone, in
 *            an outline, or cut out of a filled shape.
 * `status`   whether a status chip draws an edge round its tint.
 * `pinned`   how a bar that stays while content runs under it ends: the
 *            content dissolves into it, or a line cuts it.
 * `fields`   which way a field leaves the surface it stands on in Dark: up or
 *            down.
 * `gated`    how a filled button looks while it still waits for something.
 * `quiet`    what a quiet surface is made of: the well, the tile and the small
 *            neutral chip that stand on a card, a sheet or the page.
 */
export const LOOK_AXES = {
  edges: {
    attribute: "data-aurora-edges",
    does: "How firmly a field and the neutral button beside it draw their outline.",
    presets: ["quiet", "regular", "strong"],
    about: {
      quiet: {
        for: "Calm screens, where a field is found by its fill, its label, hover and focus.",
        promises:
          "A hairline at rest, below 3:1 on purpose; hover firms it; focus and invalid are unchanged.",
      },
      regular: {
        for: "The default: an outline found at a glance that does not outshout the content.",
        promises:
          "Below 3:1 at rest; a field and a button in one row wear one edge strength.",
      },
      strong: {
        for: "Public forms, bright surroundings, and apps that must meet non-text contrast by the outline alone.",
        promises:
          "3:1 against the card and the page grounds on every outline of a row, except on the default brand's Dark page ground (2.98:1); what `prefers-contrast: more` takes.",
      },
    },
    default: "regular",
    moreContrast: "strong",
  },
  depth: {
    attribute: "data-aurora-depth",
    does: "How much of the primary button's depth the secondary, critical and success looks of Button share.",
    presets: ["flat", "soft", "raised", "plastic"],
    about: {
      flat: {
        for: "A look of tone and line: of the buttons, only the primary is raised.",
        promises:
          "Secondary, critical and success buttons paint no shadow; the primary keeps its depth unless the brand spreads `FLAT_PRIMARY`.",
      },
      soft: {
        for: "A secondary Button rests on a contact shadow; critical and success are flat fills.",
        promises:
          "Only the secondary look gains a shadow; critical and success paint what `flat` paints.",
        deprecated:
          "Use `raised` or `flat`, or `custom` with `--au-depth-commit: 0%`, `--au-depth-contact: 100%` and `--au-depth-key: 0%`.",
      },
      raised: {
        for: "The default: every filled commit is raised the way the primary is. Critical and success wear a lip and a drop in their own colour, a secondary Button rests on a contact shadow.",
        promises:
          "The primary, critical and success looks share one grammar. The axis gives depth only to what can be pressed.",
      },
      plastic: {
        for: "A tactile look: a secondary Button is a key with a top light, a face and an underside.",
        promises:
          "Everything `raised` does; toolbar buttons, fields and surfaces are unchanged.",
        deprecated:
          "Use `raised`, or `custom` with `--au-depth-commit`, `--au-depth-contact` and `--au-depth-key` at `100%`.",
      },
    },
    default: "raised",
  },
  tones: {
    attribute: "data-aurora-tones",
    does: "Which red, amber and green the status tones critical, warn and success wear.",
    presets: ["classic", "pop"],
    about: {
      classic: {
        for: "The default: a sober red, amber and green that sit back behind the brand.",
        promises:
          "Every status role passes the pairs of the contrast contract in Light and Dark on the default brand, except warn text on its Light page ground (4.42:1); a filled critical commit keeps its distance to the brand's primary fill.",
      },
      pop: {
        for: "A livelier traffic light: a rose red in text and marks, a sunnier amber, a fresher green.",
        promises:
          "Every status role passes the pairs of the contrast contract in Light and Dark on the default brand; a filled critical commit keeps its distance to the brand's primary fill.",
      },
    },
    default: "classic",
  },
  readonly: {
    attribute: "data-aurora-readonly",
    does: "What a read-only field keeps of the editable one: its box and a lock, or the value alone.",
    presets: ["plain", "boxed"],
    about: {
      plain: {
        for: "A detail page, where nothing is editable: the value as a line of text that starts where its label starts.",
        promises:
          "No box, no lock, less height; an invalid field shows its box, the red edge and the alert.",
      },
      boxed: {
        for: "The default: one locked field among editable ones, or a form shown before it can be edited.",
        promises:
          "The editable field's box with a quieter edge and a lock; every field keeps its place and size when it opens.",
      },
    },
    default: "boxed",
  },
  chosen: {
    attribute: "data-aurora-chosen",
    does: "How a chosen filter pill is marked: with the brand's fill and its glow, or with a quiet tint and a ring.",
    presets: ["tint", "solid"],
    about: {
      tint: {
        for: "Lists with several filters on at once, or with a primary button in the same view that should stay the one lit thing.",
        promises:
          "The brand ink on the chosen tint at 4.5:1 and a ring at 3:1 against the card; the size of the pill does not change.",
      },
      solid: {
        for: "The default: one row of filters, where the chosen one is found from across the room.",
        promises:
          "The brand's fill with its on-colour at 4.5:1 and the brand glow; a chosen All that narrows nothing stays an ink ring.",
      },
    },
    default: "solid",
  },
  plane: {
    attribute: "data-aurora-plane",
    does: "What a tint lies on, which decides its ground in Dark. Aurora's overlays set it themselves; an app sets it on an overlay of its own.",
    presets: ["page", "overlay"],
    about: {
      page: {
        for: "The default: the page and the cards on it, whose colour every tint is mixed into.",
        promises:
          "In Dark every tint is lighter than the card it lies on; its text passes the pairs of the contrast contract.",
      },
      overlay: {
        for: "A dialog, a sheet, a menu, a popover: in Dark they are lighter than a card, so a card's tint is hardly there. Not a fullscreen dialog, which is the page.",
        promises:
          "In Dark a tint is mixed into a darker ground and lies in the overlay like a well: it keeps its hue, is told apart from the overlay in every tone, and its text gains contrast. Light does not change.",
      },
    },
    default: "page",
  },
  marks: {
    attribute: "data-aurora-marks",
    does: "How the small mark of a status pill is drawn: the sign alone, in an outline, or cut out of a filled shape.",
    presets: ["plain", "outline", "solid"],
    about: {
      plain: {
        for: "The default: the check and the cross stand alone, the pill is their frame; the i keeps its ring, the warning its triangle.",
        promises:
          "Every tone has an outline of its own at 12px, so the states are told apart without colour.",
      },
      outline: {
        for: "Pills beside toasts and callouts that should wear the same circled glyphs.",
        promises:
          "The glyphs a Callout draws. At 12px the check, the i and the octagon are close to one ring; the word tells the state.",
      },
      solid: {
        for: "Few pills on a page, where a state should be found from across the room.",
        promises:
          "Filled shapes with the sign cut out, at the contrast of the pill's text; the loudest in a long list.",
      },
    },
    default: "plain",
  },
  status: {
    attribute: "data-aurora-status",
    does: "Whether a status pill draws an edge round its tint.",
    presets: ["plain", "edged"],
    about: {
      plain: {
        for: "The default: a soft fill and nothing round it, so a column of pills stays quieter than the names and amounts beside it.",
        promises:
          "The word keeps 4.5:1 on its tint and every tone keeps its mark; on a ground of a strong colour the tint can vanish, and word and mark tell the state.",
      },
      edged: {
        for: "Pills on a card or a row with a colour of its own, where the shape has to hold by itself.",
        promises:
          "A hairline in the tone round every status pill; what `prefers-contrast: more` takes.",
      },
    },
    default: "plain",
    moreContrast: "edged",
  },
  pinned: {
    attribute: "data-aurora-pinned",
    does: "How a bar that stays while content runs under it ends: the content dissolves into it, or a line cuts it.",
    presets: ["fade", "line"],
    about: {
      fade: {
        for: "The default: calm pages, where a bar has the colour of the page and its edge is felt, not seen.",
        promises:
          "Content dissolves over the last 24 px, only while something is beneath; no line and no shadow.",
      },
      line: {
        for: "Dense pages, and bars that should read as a place of their own.",
        promises:
          "One hairline on the bar's edge, only while something is beneath; content is whole up to it.",
      },
    },
    default: "fade",
  },
  fields: {
    attribute: "data-aurora-fields",
    does: "Which way a field leaves the surface it stands on in Dark; in Light every field is white.",
    presets: ["recessed", "raised"],
    about: {
      recessed: {
        for: "A field as a well in its surface, with the buttons raised over it.",
        promises:
          "One step below a card or a dialog; on the bare page the step is small and the edge carries the field.",
      },
      raised: {
        for: "The default: page, card, field and button are steps that each get lighter.",
        promises:
          "One step above the page, a card and a dialog alike; the value and the placeholder keep 4.5:1 on all of them.",
      },
    },
    default: "raised",
  },
  gated: {
    attribute: "data-aurora-gated",
    does: "How a filled button looks while it still waits for something: a hint of its colour, or a dashed edge.",
    presets: ["outline", "tint"],
    about: {
      outline: {
        for: "A step where the waiting button is a place still to be filled: a dashed edge and a label in the act's colour, no ground.",
        promises:
          "The label keeps 4.5:1 on the surface under it. A dashed edge also marks a drop zone: not beside one.",
      },
      tint: {
        for: "The default: a pale ground and a label in the act's own colour, for primary, critical, success and a fill of the caller's.",
        promises:
          "The label keeps 4.5:1 in Light and Dark; the solid button of a view is the one that can be pressed.",
      },
    },
    default: "tint",
  },
  quiet: {
    attribute: "data-aurora-quiet",
    does: "What a quiet surface is made of: a well, a tile, a neutral chip, and the ground under a pointer.",
    presets: ["fixed", "outline", "tint", "inset", "lift"],
    about: {
      fixed: {
        for: "The brand's one fixed fill, the same on every ground.",
        promises:
          "Nothing about the distance to its ground: about 1.1:1 on a white card, less on a tinted page.",
      },
      outline: {
        for: "Dense, factual screens: hardly a fill, a firm line in the brand's quiet hue.",
        promises:
          "The line stands at least 1.4:1 off any ground; what lies under a pointer still gets a fill.",
      },
      tint: {
        for: "A fill in the brand's quiet hue with a fine edge of the same hue.",
        promises:
          "A layer, so it is the same step off the page, a card, a sheet and a tinted ground.",
      },
      inset: {
        for: "A surface let into its ground: a shallow fill, shade under the upper edge, light on the lower one; in Dark a firmer line.",
        promises:
          "The counterpart of a raised button: what is let in holds content, what is raised can be pressed.",
      },
      lift: {
        for: "A white tile with a soft shadow for what can be pressed, in Dark a step lighter with a lit upper edge; a well or a chip is a pale tint with a firm edge.",
        promises:
          "What floats can be pressed: a well or a chip never has the shadow.",
      },
    },
    default: "fixed",
  },
} as const satisfies Readonly<Record<string, LookAxis>>;

export type LookAxisName = keyof typeof LOOK_AXES;
/** The named presets of an axis, without `custom`. */
export type LookPreset<A extends LookAxisName = LookAxisName> =
  (typeof LOOK_AXES)[A]["presets"][number];

/** A knob's axis and its value in every preset of that axis. */
export type LookValues = {
  [A in LookAxisName]: {
    axis: A;
    presets: Readonly<Record<LookPreset<A>, string>>;
  };
}[LookAxisName];

/** A brand's value for one slot of the brand contract. */
export interface BrandValue {
  light: string;
  dark?: string;
  p3?: { light: string; dark?: string };
}

/** Slot name (`au-surface`) to its value. */
export type BrandValues = Readonly<Record<string, BrandValue>>;
