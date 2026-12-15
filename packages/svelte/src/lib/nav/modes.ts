/** The widths, in rem, at which the navigation changes its form. */
export const NAV_THRESHOLDS = { rail: "40rem", sidebar: "75rem" } as const;

/** The thresholds in pixels at the browser default of 16px per rem. */
export const NAV_THRESHOLD_PX = {
  rail: parseFloat(NAV_THRESHOLDS.rail) * 16,
  sidebar: parseFloat(NAV_THRESHOLDS.sidebar) * 16,
} as const;

/** The form the navigation takes at a width. */
export type NavMode = "bottom" | "drawer" | "rail" | "sidebar" | "top";

/** Options of {@link navMode}. */
export interface NavModeOptions {
  /** `"auto"` (default) follows the width; the others pin one form. */
  navigation?: "auto" | "sidebar" | "drawer" | "top";
  /** True when a bottom bar is configured for narrow screens. */
  bottomItems?: boolean;
  /** True when the user has collapsed the sidebar to a rail. */
  sidebarCollapsed?: boolean;
  /** The pixel size of 1rem; default 16. */
  rootFontPx?: number;
}

/**
 * Chooses the form of the navigation for a viewport width in pixels.
 *
 * With `"auto"`: below 40rem a bottom bar when `bottomItems` is set, else a
 * drawer; below 75rem a rail; from there a sidebar, or a rail when the
 * sidebar is collapsed. `"sidebar"` never uses a drawer or bottom bar: a
 * rail below 40rem, then the sidebar (or the rail when collapsed). `"drawer"`
 * is a drawer at every width, or the bottom bar below 40rem when
 * `bottomItems` is set. `"top"` is the top bar at every width.
 */
export function navMode(widthPx: number, opts: NavModeOptions = {}): NavMode {
  const {
    navigation = "auto",
    bottomItems = false,
    sidebarCollapsed = false,
  } = opts;
  const root = opts.rootFontPx ?? 16;
  const narrow = widthPx < parseFloat(NAV_THRESHOLDS.rail) * root;
  const medium = widthPx < parseFloat(NAV_THRESHOLDS.sidebar) * root;
  switch (navigation) {
    case "top":
      return "top";
    case "drawer":
      return narrow && bottomItems ? "bottom" : "drawer";
    case "sidebar":
      return narrow || sidebarCollapsed ? "rail" : "sidebar";
    default:
      if (narrow) return bottomItems ? "bottom" : "drawer";
      if (medium) return "rail";
      return sidebarCollapsed ? "rail" : "sidebar";
  }
}
