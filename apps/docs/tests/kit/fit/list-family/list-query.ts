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
  known: {
    "matrix:fine:components-data-display-list-query-queryrow--playground": [
      'entity-list "Anna Ångström  anna.a.ngstroem" clips Npx sideways',
    ],
    "matrix:fine:components-data-display-list-query-listcontinuation--forms": [
      "story root overflows: N > N",
    ],
    "matrix:fine:components-data-display-list-query-resultline--states": [
      "page scrolls sideways: N > N",
      "story root overflows: N > N",
    ],
    "matrix:coarse:components-data-display-list-query-queryrow--playground": [
      'a "All" is NxNpx, under N',
      'button "All" is NxNpx, under N',
      'button "N" is NxNpx, under N',
      'entity-list "Anna Ångström  anna.a.ngstroem" clips Npx sideways',
      'search-input "" is NxNpx, under N',
      'tabs-underline "All  Neu dieses Jahr  Ohne E-M" clips Npx sideways',
    ],
    "matrix:coarse:components-data-display-list-query-queryrow--long-values": [
      'a "All" is NxNpx, under N',
      'search-input "" is NxNpx, under N',
      'tabs-underline "All  Ohne Beleg  Bewirtung  Ge" clips Npx sideways',
    ],
    "matrix:coarse:components-data-display-list-query-listcontinuation--forms":
      [
        'button "N" is NxNpx, under N',
        "page scrolls sideways: N > N",
        "story root overflows: N > N",
      ],
    "matrix:coarse:components-data-display-list-query-searchfield--states": [
      'search-input "" is NxNpx, under N',
    ],
    "matrix:coarse:components-data-display-list-query-viewtabs--placements": [
      'a "All" is NxNpx, under N',
      'button "All" is NxNpx, under N',
      "page scrolls sideways: N > N",
      "story root overflows: N > N",
      'tabs-underline "All  Ohne Beleg  Bewirtung  Ge" clips Npx sideways',
    ],
    "matrix:coarse:components-data-display-list-query-resultline--states": [
      'button "Reset" is NxNpx, under N',
      "page scrolls sideways: N > N",
      "story root overflows: N > N",
    ],
    "rtl:fine:components-data-display-list-query-listcontinuation--forms": [
      "story root overflows: N > N",
    ],
    "rtl:coarse:components-data-display-list-query-queryrow--playground": [
      'a "All" is NxNpx, under N',
      'button "All" is NxNpx, under N',
      'button "N" is NxNpx, under N',
      'search-input "" is NxNpx, under N',
    ],
    "rtl:coarse:components-data-display-list-query-queryrow--long-values": [
      'a "All" is NxNpx, under N',
      'search-input "" is NxNpx, under N',
      'tabs-underline "All  Ohne Beleg  Bewirtung  Ge" clips Npx sideways',
    ],
    "rtl:coarse:components-data-display-list-query-listcontinuation--forms": [
      'button "N" is NxNpx, under N',
    ],
    "rtl:coarse:components-data-display-list-query-searchfield--states": [
      'search-input "" is NxNpx, under N',
    ],
    "rtl:coarse:components-data-display-list-query-viewtabs--placements": [
      'a "All" is NxNpx, under N',
      'button "All" is NxNpx, under N',
      'tabs-underline "All  Ohne Beleg  Bewirtung  Ge" clips Npx sideways',
    ],
    "rtl:coarse:components-data-display-list-query-resultline--states": [
      'button "Reset" is NxNpx, under N',
    ],
    "narrow:fine:components-data-display-list-query-queryrow--playground": [
      'entity-list "Anna Ångström  anna.a.ngstroem" clips Npx sideways',
    ],
    "narrow:fine:components-data-display-list-query-listcontinuation--forms": [
      "story root overflows: N > N",
    ],
    "narrow rtl:fine:components-data-display-list-query-listcontinuation--forms":
      ["story root overflows: N > N"],
  },
};
