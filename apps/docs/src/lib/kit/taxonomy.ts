/**
 * The Handbook's sidebar tree, once.
 *
 * Roots in reading order: Start, Foundations, Components, Patterns, and the
 * maintainer's Workshop, which only the internal build carries (the public
 * build, `KIT_PUBLIC=1`, leaves its folder out; see
 * `apps/docs/.storybook/handbook-stories.ts`).
 *
 * Components are grouped by the Atlas's families (`showcase/groups.ts`), in
 * the Atlas's order, so a component sits in the same family on both sites.
 * A component page is titled `Components/<family title>/<Name>`, where Name is
 * the identifier an agent imports.
 *
 * `apps/docs/.storybook/preview.ts` repeats these lists inline (Storybook
 * parses that file statically and refuses a named constant);
 * `tests/unit/kit-story-roots.test.ts` holds the copies equal and checks every
 * component page's family against the Atlas.
 */
import { GROUPS } from "./showcase/groups";

export const KIT_ROOTS = [
  "Start",
  "Foundations",
  "Components",
  "Patterns",
  "Workshop",
] as const;

/** Roots only the internal build carries. */
export const INTERNAL_ROOTS: readonly string[] = ["Workshop"];

/** Start's pages, in reading order. */
export const START_ORDER = [
  "Welcome",
  "Choose a component",
  "Do and don't",
  "API charter",
  "Context and languages",
];

/** Foundations' pages, in reading order. */
export const FOUNDATIONS_ORDER = [
  "Color",
  "Theming and brands",
  "Typography",
  "Spacing, radius, canon",
  "Size and density",
  "Icons",
  "Motion",
  "Overlay",
  "Overlay motion",
  "States",
  "Pinned regions",
  "Data visualization",
  "Accessibility",
  "Voice and tone",
  "Cascade layers",
];

/** The Components families, in the Atlas's order. */
export const COMPONENT_GROUPS: readonly string[] = GROUPS.map(
  (g) => g.title.en,
);

export type KitRoot = (typeof KIT_ROOTS)[number];
