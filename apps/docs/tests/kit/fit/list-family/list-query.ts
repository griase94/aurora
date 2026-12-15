/** Stories of the list-query folder that the list family's fit sweep renders. */
import type { FamilyStories } from "./types";

export const listQuery: FamilyStories = {
  folder: "list-query",
  stories: [
    "components-data-display-list-query-queryrow--playground",
    "components-data-display-list-query-queryrow--long-values",
    "components-data-display-list-query-listcontinuation--forms",
    "components-data-display-list-query-searchfield--states",
    "components-data-display-list-query-viewtabs--placements",
    "components-data-display-list-query-resultline--states",
  ],
  fixme: {
    "matrix:coarse:components-data-display-list-query-listcontinuation--forms":
      "button \u2019\u2026\u2019 is NxNpx, under N; story root overflows: N > N",
    "matrix:coarse:components-data-display-list-query-queryrow--long-values":
      "a \u2019\u2026\u2019 is NxNpx, under N; tabs-underline \u2019\u2026\u2019 clips Npx sideways",
    "matrix:coarse:components-data-display-list-query-queryrow--playground":
      "button \u2019\u2026\u2019 is NxNpx, under N; entity-list \u2019\u2026\u2019 clips Npx sideways",
    "matrix:coarse:components-data-display-list-query-resultline--states":
      "button \u2019\u2026\u2019 is NxNpx, under N; page scrolls sideways: N > N",
    "matrix:coarse:components-data-display-list-query-searchfield--states":
      "search-input \u2019\u2026\u2019 is NxNpx, under N",
    "matrix:coarse:components-data-display-list-query-viewtabs--placements":
      "tabs-underline \u2019\u2026\u2019 clips Npx sideways; a \u2019\u2026\u2019 is NxNpx, under N",
    "matrix:fine:components-data-display-list-query-listcontinuation--forms":
      "story root overflows: N > N",
    "matrix:fine:components-data-display-list-query-queryrow--playground":
      "entity-list \u2019\u2026\u2019 clips Npx sideways",
    "matrix:fine:components-data-display-list-query-resultline--states":
      "page scrolls sideways: N > N; story root overflows: N > N",
    "narrow rtl:fine:components-data-display-list-query-listcontinuation--forms":
      "story root overflows: N > N",
    "narrow:fine:components-data-display-list-query-listcontinuation--forms":
      "story root overflows: N > N",
    "narrow:fine:components-data-display-list-query-queryrow--playground":
      "entity-list \u2019\u2026\u2019 clips Npx sideways",
    "rtl:coarse:components-data-display-list-query-listcontinuation--forms":
      "button \u2019\u2026\u2019 is NxNpx, under N",
    "rtl:coarse:components-data-display-list-query-queryrow--long-values":
      "a \u2019\u2026\u2019 is NxNpx, under N; tabs-underline \u2019\u2026\u2019 clips Npx sideways",
    "rtl:coarse:components-data-display-list-query-queryrow--playground":
      "button \u2019\u2026\u2019 is NxNpx, under N; a \u2019\u2026\u2019 is NxNpx, under N",
    "rtl:coarse:components-data-display-list-query-resultline--states":
      "button \u2019\u2026\u2019 is NxNpx, under N",
    "rtl:coarse:components-data-display-list-query-searchfield--states":
      "search-input \u2019\u2026\u2019 is NxNpx, under N",
    "rtl:coarse:components-data-display-list-query-viewtabs--placements":
      "tabs-underline \u2019\u2026\u2019 clips Npx sideways; a \u2019\u2026\u2019 is NxNpx, under N",
    "rtl:fine:components-data-display-list-query-listcontinuation--forms":
      "story root overflows: N > N",
  },
};
