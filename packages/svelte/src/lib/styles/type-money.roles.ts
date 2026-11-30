// The type roles the type-money family reads, and what it falls back to.
//
// No size in this family is a bare number. Each one is a three-step chain:
//
//   var(<family knob>, var(<role token>, <fallback>))
//     e.g. var(--kpi-label-size, var(--text-micro, 0.6875rem))
//
// - The ROLE TOKEN (`--text-micro`) is the app.css @theme type role. It is a
//   plain custom property that inherits, so a density map or a brand that
//   sets it on any scope moves both caps roles with no component change.
//   It moves ONLY these two roles: `@theme inline` compiles the `text-micro`
//   utility itself to the literal 0.6875rem, so a scoped --text-micro does
//   not reach plain `text-micro` call sites.
// - The FALLBACK is the role's value, listed here once; the CSS is guarded
//   against this table, not against a ramp.
// - The FAMILY KNOB (`--kpi-label-size`, `--caps-label-size`) beats the role
//   for one surface; setting it also takes that element out of density.
//
// Under a compact density map both caps roles HOLD at 11 (holds-or-shrinks:
// density buys rows, not legibility). type-utilities.test.ts checks the hold
// against packages/svelte/src/lib/styles/density.css once that partial exists.

export interface TypeMoneyRole {
  /** The value in px (1rem = 16px); the chain's fallback. */
  px: number;
  /** Paired line-height sub-token (the Tailwind `--text-*--line-height` convention), when this family reads one. */
  lineHeight?: `--text-${string}--line-height`;
  /** true: the compact map keeps this role at `px`. */
  holdsUnderCompact: boolean;
  /** Where the family reads it. */
  readBy: readonly string[];
}

export const TYPE_MONEY_ROLES = {
  "--text-meta": {
    px: 12,
    lineHeight: "--text-meta--line-height",
    holdsUnderCompact: true,
    readBy: ["text-figure-label", "text-figure-ratio-of"],
  },
  "--text-micro": {
    px: 11,
    lineHeight: "--text-micro--line-height",
    holdsUnderCompact: true,
    readBy: ["text-kpi-label", "text-caps-label"],
  },
  "--text-figure-s": {
    px: 30,
    lineHeight: "--text-figure-s--line-height",
    holdsUnderCompact: true,
    readBy: ["text-figure-fit"],
  },
} as const satisfies Record<`--text-${string}`, TypeMoneyRole>;

export type TypeMoneyRoleToken = keyof typeof TYPE_MONEY_ROLES;

/** `0.6875rem` for a role: the fallback exactly as the CSS writes it. */
export function roleRem(token: TypeMoneyRoleToken): string {
  return `${TYPE_MONEY_ROLES[token].px / 16}rem`;
}
