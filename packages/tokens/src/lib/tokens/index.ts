/**
 * Aurora's token list: one array, every token once.
 *
 * `core.css`, the default brand file, the deprecated aliases, the Tailwind
 * `@theme` mapping and the DTCG export are generated from this list
 * (`../generate.ts`, `pnpm tokens:gen`).
 */
import { ALIAS_NOTES } from "./alias-notes.js";
import {
  BRAND_SLOTS,
  FLAT_PRIMARY,
  RENAMED_SLOTS,
  withRenamedSlots,
} from "./brand-slots.js";
import { CORE_TOKENS } from "./core.js";
import { PRODUCT_TOKENS } from "./product.js";
import type { BrandValues, TokenDef } from "./types.js";

export type {
  BrandValue,
  BrandValues,
  TokenDef,
  TokenOwner,
  TokenTier,
  TokenType,
  TokenDensity,
  ScopedDensity,
  DensityValue,
  LookAxis,
  LookAxisName,
  LookPreset,
  LookValues,
} from "./types.js";
export { DENSITIES, LOOK_AXES } from "./types.js";
export {
  ALIAS_NOTES,
  BRAND_SLOTS,
  CORE_TOKENS,
  FLAT_PRIMARY,
  PRODUCT_TOKENS,
  RENAMED_SLOTS,
  withRenamedSlots,
};

/** Every token: core, the brand contract with the default brand's values, product. */
export const TOKENS: readonly TokenDef[] = [
  ...CORE_TOKENS,
  ...BRAND_SLOTS,
  ...PRODUCT_TOKENS,
];

/** Every `--au-*` token (core and brand slots), without the product tier. */
export const AURORA_TOKENS: readonly TokenDef[] = [
  ...CORE_TOKENS,
  ...BRAND_SLOTS,
];

/** The names of the brand contract, in list order. */
export const BRAND_SLOT_NAMES: readonly string[] = BRAND_SLOTS.map(
  (t) => t.name,
);

/** The default brand as brand values: what a brand file starts from. */
export const DEFAULT_BRAND_VALUES: BrandValues = Object.fromEntries(
  BRAND_SLOTS.map((t) => [
    t.name,
    {
      light: t.light,
      ...(t.dark === undefined ? {} : { dark: t.dark }),
      ...(t.p3 ? { p3: t.p3 } : {}),
    },
  ]),
);

/**
 * When the deprecated names were deprecated: they took the `--au-` prefix in
 * 0.1. They carry no removal version (CHARTER C-DEPRECATED-1): they stay
 * until a cleanup release removes them together (R-SEMVER-1).
 */
export const ALIAS_WINDOW = { since: "0.1" } as const;

/** The deprecation line every generated output writes for an old name. */
export const ALIAS_DEPRECATION =
  "@deprecated Use the --au-* token it resolves to.";

/** Deprecated unprefixed name to the `--au-*` token it resolves to. */
export const DEPRECATED_ALIASES: Readonly<Record<string, string>> =
  Object.fromEntries(
    AURORA_TOKENS.flatMap((t) =>
      (t.aliases ?? []).map((alias) => [alias, t.name] as const),
    ),
  );

const BY_NAME = new Map(TOKENS.map((t) => [t.name, t]));

/** A token by its name without dashes (`au-surface`), or by a deprecated alias. */
export function token(name: string): TokenDef | undefined {
  const bare = name.replace(/^--/, "");
  return BY_NAME.get(bare) ?? BY_NAME.get(DEPRECATED_ALIASES[bare] ?? "");
}
