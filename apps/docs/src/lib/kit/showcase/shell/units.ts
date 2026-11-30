// A figure and its unit never part, and read the same everywhere: "44 px",
// "200 ms", "90 %" with a no-break space (U+00A0), the Foundations rule.
// Component prose comes from many hands ("a 32px button", "36 px rows");
// the chrome sets it one way at render time, outside code.

const UNIT =
  /(\d)(?:[ \u00a0\u202f])?(px|ms|rem|em|%|€|KB|MB|dpi)(?![\p{L}\d])/gu;

/** The text with every figure and unit joined by U+00A0. */
export function keepUnits(text: string): string {
  return text.replace(UNIT, "$1\u00a0$2");
}
