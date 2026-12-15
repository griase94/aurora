/** Stories of the list-toolbar folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const listToolbar: FamilyStories = {
  folder: "list-toolbar",
  stories: [
    "components-data-display-listhead--all-variants",
    "components-data-display-listhead--states",
  ],
  fixme: {
    "matrix:coarse:components-data-display-listhead--all-variants":
      "entity-list \u2019\u2026\u2019 clips Npx sideways; story root overflows: N > N",
    "matrix:coarse:components-data-display-listhead--states":
      "entity-list \u2019\u2026\u2019 clips Npx sideways; story root overflows: N > N",
    "matrix:fine:components-data-display-listhead--all-variants":
      "entity-list \u2019\u2026\u2019 clips Npx sideways; story root overflows: N > N",
    "matrix:fine:components-data-display-listhead--states":
      "entity-list \u2019\u2026\u2019 clips Npx sideways; story root overflows: N > N",
    "narrow rtl:fine:components-data-display-listhead--states":
      "story root overflows: N > N",
    "narrow:fine:components-data-display-listhead--all-variants":
      "entity-list \u2019\u2026\u2019 clips Npx sideways",
    "narrow:fine:components-data-display-listhead--states":
      "entity-list \u2019\u2026\u2019 clips Npx sideways; story root overflows: N > N",
    "rtl:coarse:components-data-display-listhead--all-variants":
      "story root overflows: N > N",
    "rtl:coarse:components-data-display-listhead--states":
      "story root overflows: N > N; button \u2019\u2026\u2019 is NxNpx, under N",
    "rtl:fine:components-data-display-listhead--all-variants":
      "story root overflows: N > N",
    "rtl:fine:components-data-display-listhead--states":
      "story root overflows: N > N",
  },
};
