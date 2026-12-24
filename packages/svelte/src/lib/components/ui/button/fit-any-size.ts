/**
 * BUTTON_FIT_CONTAINER for a place that also holds `sm` Buttons, which keep
 * one line and a fixed height by themselves: a label longer than the box wraps
 * inside the button, and a word longer than the line breaks. The rule for its
 * use is the same: only where the container decides the buttons' width.
 *
 * A file of its own, so a surface can use it without loading the Button.
 */
export const BUTTON_FIT_ANY_SIZE =
	"[&_[data-button-size]]:[overflow-wrap:anywhere] " +
	"[&_[data-button-size=sm]]:h-auto [&_[data-button-size=sm]]:min-h-control-sm [&_[data-button-size=sm]]:max-w-full " +
	"[&_[data-button-size=sm]]:py-1 [&_[data-button-size=sm]]:whitespace-normal [&_[data-button-size=sm]]:text-balance " +
	"[&_[data-button-size=sm]]:hyphens-auto [&_[data-button-size=sm]]:[hyphenate-limit-chars:10_4_4]";
