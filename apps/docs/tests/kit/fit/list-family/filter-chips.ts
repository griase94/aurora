/** Stories of the filter-chips folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const filterChips: FamilyStories = {
  folder: "filter-chips",
  stories: [
    "components-choice-filterchips--states",
    "components-choice-filterchips--overflow",
  ],
  known: {
    "matrix:coarse:components-choice-filterchips--states": [
      "story root overflows: N > N",
    ],
    "rtl:fine:components-choice-filterchips--overflow": [
      "story root overflows: N > N",
    ],
    "rtl:coarse:components-choice-filterchips--overflow": [
      "story root overflows: N > N",
    ],
  },
};
