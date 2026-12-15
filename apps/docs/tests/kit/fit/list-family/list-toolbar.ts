/** Stories of the list-toolbar folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const listToolbar: FamilyStories = {
  folder: "list-toolbar",
  stories: [
    "components-data-display-listhead--all-variants",
    "components-data-display-listhead--states",
  ],
  known: {
    "matrix:fine:components-data-display-listhead--states": [
      'entity-list "Kaltenbrunner, Bernd  Helfer:i" clips Npx sideways',
      "story root overflows: N > N",
    ],
    "matrix:fine:components-data-display-listhead--all-variants": [
      'entity-list "Kaltenbrunner, Bernd  Helfer:i" clips Npx sideways',
      "story root overflows: N > N",
    ],
    "matrix:coarse:components-data-display-listhead--all-variants": [
      'entity-list "Kaltenbrunner, Bernd  Helfer:i" clips Npx sideways',
      "story root overflows: N > N",
    ],
    "matrix:coarse:components-data-display-listhead--states": [
      'button "Reset" is NxNpx, under N',
      'entity-list "Kaltenbrunner, Bernd  Helfer:i" clips Npx sideways',
      "story root overflows: N > N",
    ],
    "rtl:fine:components-data-display-listhead--all-variants": [
      "story root overflows: N > N",
    ],
    "rtl:fine:components-data-display-listhead--states": [
      "story root overflows: N > N",
    ],
    "rtl:coarse:components-data-display-listhead--all-variants": [
      "story root overflows: N > N",
    ],
    "rtl:coarse:components-data-display-listhead--states": [
      'button "Reset" is NxNpx, under N',
      "story root overflows: N > N",
    ],
    "narrow:fine:components-data-display-listhead--all-variants": [
      'entity-list "Kaltenbrunner, Bernd  Helfer:i" clips Npx sideways',
    ],
    "narrow:fine:components-data-display-listhead--states": [
      'entity-list "Kaltenbrunner, Bernd  Helfer:i" clips Npx sideways',
      "story root overflows: N > N",
    ],
    "narrow rtl:fine:components-data-display-listhead--states": [
      "story root overflows: N > N",
    ],
  },
};
