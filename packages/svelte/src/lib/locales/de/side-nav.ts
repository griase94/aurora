/** German pack of the sideNav family. Voice: du-form, quiet, no exclamation marks. */
import type { SideNavMessages } from "../../components/ui/side-nav/messages.js";
import { plural } from "../plural.js";

export const sideNavMessagesDe: SideNavMessages = {
  nav: "Hauptnavigation",
  toggleGroup: ({ label }) => `${label}: Unterseiten zeigen`,
  external: "(öffnet in neuem Tab)",
  badge: ({ count, meaning }) =>
    meaning ??
    plural("de", count, {
      one: "1 neuer Eintrag",
      other: (n) => `${n} neue Einträge`,
    }),
};
