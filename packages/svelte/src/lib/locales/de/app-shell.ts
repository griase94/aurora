/** German pack of the appShell family. Voice: du-form, quiet, no exclamation marks. */
import type { AppShellMessages } from "../../components/ui/app-shell/messages.js";

export const appShellMessagesDe: AppShellMessages = {
  skipToContent: "Zum Inhalt springen",
  skipToNav: "Zur Navigation springen",
  nav: "Hauptnavigation",
  drawer: "Navigationsmenü",
  home: ({ name }) => (name ? `${name}, Startseite` : "Startseite"),
  bar: "Schnellzugriff",
  menu: "Navigation öffnen",
  closeMenu: "Navigation schließen",
  sidebar: "Seitenleiste",
  loading: "Seite wird geladen",
};
