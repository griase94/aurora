// tailwind-merge contract for the foundation scales.
//
// tailwind-merge only knows Tailwind's t-shirt names. Without this, an
// unknown `text-body` reads as a text COLOUR and `cn("text-body",
// "text-ink-500")` silently drops the size; `rounded-surface` and
// `rounded-xl` would both survive and CSS order would pick one.
//
// The names below are the app.css @theme roles; foundations.merge.test.ts
// keeps the two lists equal, so a role added in CSS and forgotten here fails.
import {
  mergeConfigs,
  type ConfigExtension,
  type DefaultClassGroupIds,
  type DefaultThemeGroupIds,
} from "tailwind-merge";

type AnyConfig = Parameters<typeof mergeConfigs>[0];

/** `--text-<role>` in app.css @theme. */
export const TEXT_ROLES = [
  "micro",
  "meta",
  "body",
  "lead",
  "title-s",
  "title",
  "display",
  "figure-s",
  "figure",
  "figure-xl",
] as const;

/** `--radius-<role>` in app.css @theme (beside Tailwind's t-shirt names). */
export const RADIUS_ROLES = [
  "inner",
  "control",
  "surface",
  "stage",
  "nested",
] as const;

/** `--shadow-<role>` in app.css @theme. */
export const SHADOW_ROLES = [
  "elev-0",
  "elev-1",
  "elev-2",
  "elev-3",
  "elev-4",
  "card",
  "glow-brand",
] as const;

/** `--spacing-<role>` in app.css @theme. */
export const SPACING_ROLES = [
  "label",
  "stack-tight",
  "stack",
  "stack-loose",
  "section",
  "inset-card",
  "gutter",
  "control-sm",
  "control-md",
  "control-lg",
  "control-xl",
  "control-row",
  "field",
  "row",
  "option",
  "row-floor",
  "row-pad",
  "card-pad",
  "section-gap",
  "form-row",
  "hit",
  "icon-sm",
  "icon-md",
  "icon-lg",
] as const;

export type FoundationClassGroupIds =
  | "icon-size"
  | "text-id"
  | "focus-ring"
  // tailwind-merge's own id for the arbitrary property `[background-image:…]`.
  | "arbitrary..background-image";

export const foundationsMergeExtension: ConfigExtension<
  DefaultClassGroupIds | FoundationClassGroupIds,
  DefaultThemeGroupIds
> = {
  extend: {
    theme: {
      text: [...TEXT_ROLES],
      radius: [...RADIUS_ROLES],
      shadow: [...SHADOW_ROLES],
      spacing: [...SPACING_ROLES],
    },
    classGroups: {
      "icon-size": ["icon-sm", "icon-md", "icon-lg"],
      // text-id sets family, figures and weight; a later font-* replaces
      // only its own property, so it conflicts with nothing.
      "text-id": ["text-id"],
      "focus-ring": ["focus-ring", "focus-ring-inset"],
    },
    // Both directions, so the LATER class wins either way: icon-md after
    // size-5 replaces it, and size-5 after icon-md replaces it too (w-* or
    // h-* alone sets one side only, so they do not remove an icon role).
    // focus-ring writes the whole outline, so it replaces earlier outline-*
    // utilities; a later outline-none / outline-hidden removes it (hiding the
    // focus is the caller's explicit choice, the lint guard warns on it).
    conflictingClassGroups: {
      "icon-size": ["w", "h", "size"],
      size: ["icon-size"],
      "focus-ring": [
        "outline-style",
        "outline-w",
        "outline-color",
        "outline-offset",
      ],
      "outline-style": ["focus-ring"],
      // A later `[background-image:…]` replaces an earlier `bg-*` image
      // utility: both write one property, and Tailwind emits the arbitrary
      // property first, so without this the earlier utility would paint. One
      // direction only. The other order is Tailwind's: `bg-none` and
      // `bg-(image:…)` come after the arbitrary property and win, a gradient
      // utility (`bg-linear-*`) comes before it and loses.
      "arbitrary..background-image": ["bg-image"],
    },
  },
};

/** Pass to extendTailwindMerge(); chains with the other family contracts. */
export function withFoundationsMerge(config: AnyConfig): AnyConfig {
  return mergeConfigs(config, foundationsMergeExtension);
}
