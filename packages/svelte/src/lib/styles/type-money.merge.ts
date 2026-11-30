// tailwind-merge contract for the type-money role utilities.
//
// tailwind-merge does not know the two @utility roles in type-money.css, so
// it reads any unknown `text-*` class as a TEXT COLOUR and drops a role
// silently: cn("text-kpi-label", "text-primary") → "text-primary".
//
// The contract gives the roles their own class group, `type-role`
// (text-figure-label, text-kpi-label, text-caps-label, text-figure-fit): one role at a time (the later
// wins), and a role that comes later replaces an earlier size, weight,
// tracking, leading or ink, because the role sets all five.
//
// It is deliberately one-directional. A size or ink that comes AFTER a caps
// role keeps both classes (dropping the role would lose its uppercase and
// tracking too), and CSS order decides that one property. Retune a role
// through its tokens instead: `[--kpi-label-ink:var(--ink-500)]`,
// `[--caps-label-size:0.75rem]`.
//
// Wired into cn() in packages/svelte/src/lib/utils.ts, chained with withFoundationsMerge.
import {
  mergeConfigs,
  type ConfigExtension,
  type DefaultClassGroupIds,
  type DefaultThemeGroupIds,
} from "tailwind-merge";

type AnyConfig = Parameters<typeof mergeConfigs>[0];

export const TYPE_ROLE_CLASSES = [
  "text-figure-label",
  "text-figure-cents",
  "text-kpi-label",
  "text-caps-label",
  "text-figure-fit",
] as const;

export type TypeMoneyClassGroupIds = "type-role";

export const typeMoneyMergeExtension: ConfigExtension<
  DefaultClassGroupIds | TypeMoneyClassGroupIds,
  DefaultThemeGroupIds
> = {
  extend: {
    classGroups: {
      "type-role": [...TYPE_ROLE_CLASSES],
    },
    conflictingClassGroups: {
      "type-role": [
        "font-size",
        "font-weight",
        "tracking",
        "leading",
        "text-color",
      ],
    },
  },
};

/** Pass to extendTailwindMerge(); chains with other config functions. */
export function withTypeMoneyMerge(config: AnyConfig): AnyConfig {
  return mergeConfigs(config, typeMoneyMergeExtension);
}
