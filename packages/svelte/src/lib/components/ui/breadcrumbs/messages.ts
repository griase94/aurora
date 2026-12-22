/**
 * The breadcrumbs family: the words a Breadcrumbs trail speaks beside the
 * caller's labels. English defaults; packs come through AuroraContext
 * (`useMessages(breadcrumbsMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";
import { plural } from "../../../locales/plural.js";

export interface BreadcrumbsMessages {
  /** The trail's accessible name when the caller passes no `aria-label`. */
  label: string;
  /** The name of the button that shows the collapsed middle of the trail. */
  showHidden: (a: { count: number }) => string;
  /** The accessible name of the narrow back link; its visible text stays the label. */
  backTo: (a: { label: string }) => string;
}

export const breadcrumbsMessagesEn: BreadcrumbsMessages = {
  label: "Breadcrumb",
  showHidden: ({ count }) =>
    plural("en", count, {
      one: "Show 1 more level",
      other: (n) => `Show ${n} more levels`,
    }),
  backTo: ({ label }) => `Back to ${label}`,
};

/** The breadcrumbs family: its name and English defaults. */
export const breadcrumbsMessages = /* @__PURE__ */ defineFamily(
  "breadcrumbs",
  breadcrumbsMessagesEn,
);
