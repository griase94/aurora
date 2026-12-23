/**
 * The look of a strip of page sections: `underline` or `soft`. `segmented` is
 * no third choice here: it is for a few views inside a card, so a strip asks
 * for it itself.
 */
export type TabsStripVariant = "underline" | "soft";

/**
 * The library default, drawn where neither the prop nor the context's
 * `tabsVariant` names a look.
 * @default "underline"
 */
export const TABS_VARIANT: TabsStripVariant = "underline";
