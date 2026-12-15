/** Stories of the filter-chips folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const filterChips: FamilyStories = {
  folder: "filter-chips",
  stories: [
    "components-choice-filterchips--states",
    "components-choice-filterchips--overflow",
  ],
  known: {
    "matrix:fine:components-choice-filterchips--states": [
      "page scrolls sideways: N > N",
      "story root overflows: N > N",
    ],
    "matrix:coarse:components-choice-filterchips--states": [
      "page scrolls sideways: N > N",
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
