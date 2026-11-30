// The Auslage review's one state machine, shared by the pattern page and
// the Home teaser: submitted → in review → approved → paid out | rejected.
export type ReviewStep =
  | "eingegangen"
  | "in_pruefung"
  | "geprueft"
  | "erstattet"
  | "abgelehnt";
export const STEPS: ReviewStep[] = [
  "eingegangen",
  "in_pruefung",
  "geprueft",
  "erstattet",
  "abgelehnt",
];
export const review = $state({ step: "in_pruefung" as ReviewStep });

/**
 * What the review card is made of, as register ids. The avatar and the
 * medallion are docs-local stand-ins (stand-ins/) with no page of their own,
 * so they are named, not linked; a unit test holds every other id to the
 * register.
 */
export const MADE = [
  "status-pill",
  "id-chip",
  "facts-table",
  "timeline",
  "callout",
  "button",
] as const;
export const MADE_UNLISTED = [
  {
    name: "Avatar",
    source: "apps/docs/src/lib/kit/stand-ins/Avatar.svelte",
  },
  {
    name: "Medallion",
    source: "apps/docs/src/lib/kit/stand-ins/Medallion.svelte",
  },
] as const;
