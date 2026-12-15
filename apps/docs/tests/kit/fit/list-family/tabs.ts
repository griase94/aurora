/** Stories of the tabs folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const tabs: FamilyStories = {
  folder: "tabs",
  stories: [
    "components-choice-tabs--all-variants",
    "components-choice-tabs--overflow",
  ],
  fixme: {
    "matrix:coarse:components-choice-tabs--all-variants":
      "tabs-underline \u2019\u2026\u2019 clips Npx sideways",
    "matrix:coarse:components-choice-tabs--overflow":
      "button \u2019\u2026\u2019 is NxNpx, under N; tabs-track \u2019\u2026\u2019 clips Npx sideways",
    "rtl:coarse:components-choice-tabs--all-variants":
      "tabs-underline \u2019\u2026\u2019 clips Npx sideways",
    "rtl:coarse:components-choice-tabs--overflow":
      "button \u2019\u2026\u2019 is NxNpx, under N; tabs-track \u2019\u2026\u2019 clips Npx sideways",
  },
};
