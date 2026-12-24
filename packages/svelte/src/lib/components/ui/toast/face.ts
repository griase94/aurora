/**
 * How a toast is drawn.
 *
 *  - `panel`: every toast on the raised surface; a tone panel at the inline
 *    start holds the tone's glyph, the title is in the surface's ink and the
 *    description in the tone's.
 *  - `tint`: the whole toast on its tone's tint, edge and ink.
 *  - `quiet`: every toast on the raised surface, the tone only in the icon.
 *
 * Set app-wide with the context's `toastFace` (`provideAurora`,
 * `AuroraRoot`), or on the Toaster with `face`; the prop wins.
 */
export type ToastFace = "panel" | "tint" | "quiet";

/**
 * The library default, drawn where neither the prop nor the context names one.
 * @default "panel"
 */
export const TOAST_FACE: ToastFace = "panel";
