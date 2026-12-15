/** Stories of the pagination folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const pagination: FamilyStories = {
  folder: "pagination",
  stories: [
    "components-data-display-pagination--all-variants",
    "components-data-display-pagination--states",
  ],
  known: {
    "matrix:fine:components-data-display-pagination--all-variants": [
      "page scrolls sideways: N > N",
    ],
    "matrix:coarse:components-data-display-pagination--all-variants": [
      "page scrolls sideways: N > N",
    ],
    "matrix:coarse:components-data-display-pagination--states": [
      "story root overflows: N > N",
    ],
  },
};
