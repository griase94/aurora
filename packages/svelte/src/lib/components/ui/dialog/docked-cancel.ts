/**
 * @deprecated since 0.13, remove in 0.14: Dialog.Footer applies the docked Cancel's ground itself (keyed on `data-presentation`).
 *
 * How a Cancel (a ghost button) rests in a footer docked on a phone, where
 * it spans the full width above the act: on a faint well, so the 44px
 * target shows its bounds. Kept for footers built by hand and for the Sheet
 * footer, which still docks by the viewport.
 */
export const DOCKED_CANCEL = "max-sm:[&>[data-button-size][data-variant=ghost]]:bg-muted";
