/** Stories of the entity-row folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const entityRow: FamilyStories = {
  folder: "entity-row",
  stories: [
    "components-data-display-entitylist--all-variants",
    "components-data-display-entityrow--all-variants",
    "components-data-display-entityrow--states",
  ],
  known: {
    "matrix:fine:components-data-display-entityrow--all-variants": [
      'entity-list "Huber, Anna  M-N Ordentlich" clips Npx sideways',
    ],
    "matrix:fine:components-data-display-entitylist--all-variants": [
      'entity-list "Anna Huber  RE-N-N Mitgli" clips Npx sideways',
    ],
    "matrix:coarse:components-data-display-entitylist--all-variants": [
      'entity-list "Anna Huber  RE-N-N Mitgli" clips Npx sideways',
    ],
    "matrix:coarse:components-data-display-entityrow--all-variants": [
      'entity-list "Huber, Anna  M-N Ordentlich" clips Npx sideways',
    ],
    "matrix:fine:components-data-display-entityrow--states": [
      'entity-list "Rest — the whole area is the l" clips Npx sideways',
    ],
    "matrix:coarse:components-data-display-entityrow--states": [
      'entity-list "Rest — the whole area is the l" clips Npx sideways',
    ],
    "narrow:fine:components-data-display-entitylist--all-variants": [
      'entity-list "Anna Huber  RE-N-N Mitgli" clips Npx sideways',
    ],
    "narrow:fine:components-data-display-entityrow--all-variants": [
      'entity-list "Huber, Anna  M-N Ordentlich" clips Npx sideways',
    ],
    "narrow:fine:components-data-display-entityrow--states": [
      'entity-list "Rest — the whole area is the l" clips Npx sideways',
    ],
  },
};
