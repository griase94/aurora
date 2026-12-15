/** Stories of the tabs folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const tabs: FamilyStories = {
  folder: "tabs",
  stories: [
    "components-choice-tabs--all-variants",
    "components-choice-tabs--overflow",
  ],
  known: {
    "matrix:coarse:components-choice-tabs--all-variants": [
      'tabs-underline "Stammdaten  Beiträge N Auslage" clips Npx sideways',
    ],
    "matrix:coarse:components-choice-tabs--overflow": [
      'button "Stammdaten" is NxNpx, under N',
      'button "Verlauf" is NxNpx, under N',
      'tabs-track "Stammdaten Beiträge NAuslagen " clips Npx sideways',
    ],
    "rtl:coarse:components-choice-tabs--all-variants": [
      'tabs-underline "Stammdaten  Beiträge N Auslage" clips Npx sideways',
    ],
    "rtl:coarse:components-choice-tabs--overflow": [
      'button "Verlauf" is NxNpx, under N',
      'tabs-track "Stammdaten Beiträge NAuslagen " clips Npx sideways',
      'tabs-underline "Stammdaten  Beiträge N Auslage" clips Npx sideways',
    ],
  },
};
