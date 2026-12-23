/** German pack of the breadcrumbs family. Voice: du-form, quiet, no exclamation marks. */
import type { BreadcrumbsMessages } from "../../components/ui/breadcrumbs/messages.js";
import { plural } from "../plural.js";

export const breadcrumbsMessagesDe: BreadcrumbsMessages = {
  label: "Navigationspfad",
  showHidden: ({ count }) =>
    plural("de", count, {
      one: "1 weitere Ebene zeigen",
      other: (n) => `${n} weitere Ebenen zeigen`,
    }),
  backTo: ({ label }) => `Zurück zu ${label}`,
};
