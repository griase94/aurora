/** Stories of the selection-bar folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const selectionBar: FamilyStories = {
  folder: "selection-bar",
  stories: [
    "components-actions-selectionbar--playground",
    "components-actions-selectionbar--mixed-select-all",
  ],
  known: {
    "matrix:coarse:components-actions-selectionbar--mixed-select-all": [
      'selection-all "" is NxNpx, under N',
    ],
    "rtl:coarse:components-actions-selectionbar--mixed-select-all": [
      'selection-all "" is NxNpx, under N',
    ],
  },
};
