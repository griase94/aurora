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
   * `--old: var(--au-new)` declarations. Deprecated since 0.1, removed in
   * 0.2 (`ALIAS_WINDOW`).
   */
  aliases?: readonly string[];
}

/** A brand's value for one slot of the brand contract. */
export interface BrandValue {
  light: string;
  dark?: string;
  p3?: { light: string; dark?: string };
}

/** Slot name (`au-surface`) to its value. */
export type BrandValues = Readonly<Record<string, BrandValue>>;
