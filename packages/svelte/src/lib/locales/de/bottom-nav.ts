/** German pack of the bottomNav family. Voice: du-form, quiet, no exclamation marks. */
import type { BottomNavMessages } from "../../components/ui/bottom-nav/messages.js";
import { plural } from "../plural.js";

export const bottomNavMessagesDe: BottomNavMessages = {
  nav: "Hauptnavigation",
  more: "Mehr",
  moreWith: ({ label, current, count }) =>
    [
      label,
      current ? `aktuell: ${current}` : "",
      count > 0
        ? plural("de", count, { one: "1 neu", other: (n) => `${n} neu` })
        : "",
    ]
      .filter(Boolean)
      .join(", "),
  badge: ({ count, meaning }) =>
    meaning ??
    plural("de", count, {
      one: "1 neuer Eintrag",
      other: (n) => `${n} neue Einträge`,
    }),
};
