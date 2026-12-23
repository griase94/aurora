/**
 * Internal class helper: OptionGrid wears it; no entry exports it.
 *
 * The static classes of one OptionGrid option row.
 *
 * An option row is in the flat FIELD family: 44px on
 * every viewport, no md step-down, because it stands among form fields (the
 * RejectDialog textarea under it). `min-h-11`, not `h-11`: a label that wraps
 * to two lines grows the row.
 *
 * It lives in a component-free module on purpose: importing a class
 * string must cost a string, not a component.
 */
export const OPTION_CLASS =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-field-edge bg-card px-3 py-2 transition-colors duration-(--dur-fast)";
