/** The page widths a stand-in PageShell knows. */
export type PageWidth = "form" | "list" | "wide" | "full";

/**
 * The column's centring: an inline-start margin of half the free room
 * (capped by `--page-gutter-cap`), so a page that grows a rail widens to the
 * end without its start edge moving.
 */
export const PAGE_COLUMN =
  "me-auto ms-[min(var(--page-gutter-cap,100vw),max(0px,calc((100%_-_var(--page-max))/2)))] w-full";
