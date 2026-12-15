/** Stories of the selection-bar folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const selectionBar: FamilyStories = {
  folder: "selection-bar",
  stories: [
    "components-actions-selectionbar--playground",
    "components-actions-selectionbar--mixed-select-all",
  ],
  fixme: {
    "matrix:coarse:components-actions-selectionbar--mixed-select-all":
      "selection-all \u2019\u2026\u2019 is NxNpx, under N",
    "rtl:coarse:components-actions-selectionbar--mixed-select-all":
      "selection-all \u2019\u2026\u2019 is NxNpx, under N",
  },
};
