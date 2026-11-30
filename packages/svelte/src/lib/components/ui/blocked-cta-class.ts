/**
 * Internal class helper: deprecated, no entry exports it.
 *
 * @deprecated Use `<Button gated>`: focusable, announced
 * (`aria-disabled`, `data-gate`), refusing the default action, with the reason
 * in a GateReason.
 *
 * Kept until the next major version as a thin alias: the class paints the Button's gated surface
 * (button.css, `.btn-gated`), so a caller that still adds it gets exactly the
 * gated look of its variant (gated M). Such a caller must keep its own
 * `aria-describedby` and the click that refuses and points at the reason: the
 * class alone is only the look.
 */
export const BLOCKED_CTA = "btn-gated";
