/**
 * The widths, in rem, at which the navigation changes its form.
 *
 * - `barLabels`: below it the bottom bar's labels become screen-reader-only,
 *   all together.
 * - `actionsTwo`: from here the top bar fits two trailing actions; below it,
 *   one.
 * - `rail`: the phone form ends and the rail starts here.
 * - `railMd`: the same with `railFrom: "md"`.
 * - `railWide`: the rail's wider labelled form under a coarse pointer may
 *   start here.
 * - `topLinks`: the top navigation shows its links inline from here; below it
 *   they sit in a scrolling link strip.
 * - `sidebarLg`: the expanded sidebar starts here with `sidebarFrom: "lg"`.
 * - `sidebar`: the expanded sidebar starts here (`sidebarFrom: "xl"`, the
 *   default).
 */
export const NAV_WIDTHS = {
  barLabels: "19rem",
  actionsTwo: "26rem",
  rail: "40rem",
  railMd: "48rem",
  railWide: "52rem",
  topLinks: "56rem",
  sidebarLg: "64rem",
  sidebar: "75rem",
} as const;

/** The widths in pixels at the browser default of 16px per rem. */
export const NAV_WIDTH_PX = {
  barLabels: 304,
  actionsTwo: 416,
  rail: 640,
  railMd: 768,
  railWide: 832,
  topLinks: 896,
  sidebarLg: 1024,
  sidebar: 1200,
} as const;

/** The widths of the rail and the sidebar; kept for compatibility, see {@link NAV_WIDTHS}. */
export const NAV_THRESHOLDS = {
  rail: NAV_WIDTHS.rail,
  sidebar: NAV_WIDTHS.sidebar,
} as const;

/** The thresholds in pixels at the browser default of 16px per rem. */
export const NAV_THRESHOLD_PX = {
  rail: parseFloat(NAV_THRESHOLDS.rail) * 16,
  sidebar: parseFloat(NAV_THRESHOLDS.sidebar) * 16,
} as const;

/**
 * A width in pixels from a length in rem or px ("70rem", "1100px"); null for
 * anything else, because only these two resolve without a page.
 */
export function navWidthPx(length: string, rootFontPx = 16): number | null {
  const m = /^(\d*\.?\d+)(rem|px)$/.exec(length.trim());
  return m ? parseFloat(m[1]!) * (m[2] === "rem" ? rootFontPx : 1) : null;
}

/**
 * Where the phone form ends, in pixels: 40rem for `"sm"`, 48rem for `"md"`, or
 * a length between the two. A shorter one and any other value count as `"sm"`:
 * a rail has no room in a phone's width. A longer one counts as `"md"`: parts
 * of the page leave their phone form at a 48rem window.
 */
export function railFromPx(railFrom: string, rootFontPx = 16): number {
  const least = parseFloat(NAV_WIDTHS.rail) * rootFontPx;
  const most = parseFloat(NAV_WIDTHS.railMd) * rootFontPx;
  if (railFrom === "md") return most;
  return Math.min(
    most,
    Math.max(least, navWidthPx(railFrom, rootFontPx) ?? least),
  );
}

/** How many trailing actions the top bar fits at a width: 1 below 26rem, else 2. */
export function actionsMax(widthPx: number, rootFontPx = 16): 1 | 2 {
  return widthPx < parseFloat(NAV_WIDTHS.actionsTwo) * rootFontPx ? 1 : 2;
}

/** Whether the bottom bar shows its labels at a width: false below 19rem. */
export function barLabelsVisible(widthPx: number, rootFontPx = 16): boolean {
  return widthPx >= parseFloat(NAV_WIDTHS.barLabels) * rootFontPx;
}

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
  /**
   * Where the phone form ends, for every `navigation`: `"sm"` (40rem,
   * default), `"md"` (48rem) or a length in rem or px between the two. A longer
   * one counts as `"md"`, any other value as `"sm"`.
   */
  railFrom?: "sm" | "md" | (string & {});
  /**
   * Where `"auto"` turns the rail into a sidebar: `"lg"` (64rem), `"xl"`
   * (75rem, default) or a length in rem or px. Another value counts as `"xl"`.
   */
  sidebarFrom?: "lg" | "xl" | (string & {});
  /** The pixel size of 1rem; default 16. */
  rootFontPx?: number;
}

/**
 * Chooses the form of the navigation for a viewport width in pixels.
 *
 * With `"auto"`: below 40rem a bottom bar when `bottomItems` is set, else a
 * drawer; below 75rem (or `sidebarFrom`) a rail; from there a sidebar, or a
 * rail when the sidebar is collapsed. `"sidebar"` never uses a drawer or bottom bar: a
 * rail below 40rem, then the sidebar (or the rail when collapsed). `"drawer"`
 * is a drawer at every width, or the bottom bar below 40rem when
 * `bottomItems` is set. `"top"` is the top bar at every width. `railFrom` moves
 * the 40rem; at or above `sidebarFrom` it leaves no rail between the two.
 */
export function navMode(widthPx: number, opts: NavModeOptions = {}): NavMode {
  const {
    navigation = "auto",
    bottomItems = false,
    sidebarCollapsed = false,
    railFrom = "sm",
    sidebarFrom = "xl",
  } = opts;
  const root = opts.rootFontPx ?? 16;
  const narrow = widthPx < railFromPx(railFrom, root);
  const from = sidebarFrom === "lg" ? NAV_WIDTHS.sidebarLg : sidebarFrom;
  const medium =
    widthPx <
    (navWidthPx(from, root) ?? parseFloat(NAV_THRESHOLDS.sidebar) * root);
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
