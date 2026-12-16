/**
 * The appShell family: the words the app frame speaks around the caller's
 * navigation. English defaults; packs come through AuroraContext
 * (`useMessages(appShellMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface AppShellMessages {
  /** The skip link to the page's main content, first in the frame. */
  skipToContent: string;
  /** The skip link to the navigation, in the sidebar and rail modes only. */
  skipToNav: string;
  /** The accessible name of the navigation (the drawer's dialog and the top links). */
  nav: string;
  /** The accessible name of the drawer's dialog, distinct from the navigation landmark inside it. */
  drawer: string;
  /** The accessible name of the home link around the brand. */
  home: string;
  /** The accessible name of the bottom bar, distinct from the drawer's. */
  bar: string;
  /** The accessible name of the menu button that opens the drawer. */
  menu: string;
  /** The accessible name of the button that closes the drawer. */
  closeMenu: string;
  /** The accessible name of the toggle that turns the sidebar into a rail. */
  collapseSidebar: string;
  /** The accessible name of the toggle that turns the rail back into a sidebar. */
  expandSidebar: string;
  /** The accessible name of the pending line under the top bar. */
  loading: string;
}

export const appShellMessagesEn: AppShellMessages = {
  skipToContent: "Skip to content",
  skipToNav: "Skip to navigation",
  nav: "Main",
  drawer: "Navigation menu",
  home: "Home",
  bar: "Shortcuts",
  menu: "Open navigation",
  closeMenu: "Close navigation",
  collapseSidebar: "Collapse sidebar",
  expandSidebar: "Expand sidebar",
  loading: "Loading page",
};

/** The appShell family: its name and English defaults. */
export const appShellMessages = /* @__PURE__ */ defineFamily(
  "appShell",
  appShellMessagesEn,
);
