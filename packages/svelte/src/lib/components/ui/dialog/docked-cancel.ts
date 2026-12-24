/**
 * @deprecated Dialog.Footer applies the docked Cancel's ground itself (keyed on `data-presentation`).
 *
 * How a Cancel (a ghost button) rests in a footer docked on a phone, where
 * it fills its part of the row or a line of its own: on a faint well, so the 44px
 * target shows its bounds. Kept for footers built by hand and for the Sheet
 * footer, which still docks by the viewport.
 */
export const DOCKED_CANCEL = "max-sm:[&>[data-button-size][data-variant=ghost]]:bg-muted";
