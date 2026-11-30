/**
 * normalize-text — the shared first step of every smart field's paste path.
 *
 * Text arrives from PDFs, banking apps, dictation, Live Text and password
 * managers. Before a field's own mask looks at it, the same clean-up runs for
 * every field:
 *
 *  - NFKC, so full-width digits and letters from PDFs become plain ones;
 *  - zero-width characters (U+200B–U+200D, U+2060, U+FEFF) are dropped;
 *  - every Unicode space (NBSP, thin, narrow NBSP, …) becomes a plain space;
 *  - every Unicode dash (‐ ‑ ‒ – — −) becomes "-";
 *  - leading and trailing whitespace is trimmed.
 *
 * Bidi control characters are REFUSED, not silently stripped: they are how a
 * spoofed address or IBAN reads differently from what it is (a consuming
 * app's server refuses the same set). They are removed from the
 * text, and the result says so, so the field can tell the person once.
 *
 * Pure and total: never throws, no DOM.
 */

/** Bidi controls: embeddings/overrides, isolates, marks (Unicode's bidi formatting characters). */
export const BIDI_CONTROL_RE = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/g;
/** Zero-width characters that never carry meaning in a form value. */
export const ZERO_WIDTH_RE = /[\u200B-\u200D\u2060\uFEFF]/g;
/** Every space that is not U+0020 (NBSP, en/em/thin/hair spaces, narrow NBSP, …). */
export const UNICODE_SPACE_RE = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
/** Hyphens and dashes that people and PDFs use where a "-" is meant. */
export const UNICODE_DASH_RE = /[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g;

export function hasBidiControl(text: string): boolean {
  return new RegExp(BIDI_CONTROL_RE.source).test(text);
}

export interface BaseNormalized {
  text: string;
  /** Bidi controls were present and have been removed: tell the person (doctrine 4). */
  bidi: boolean;
  /** Anything besides trimming changed the text (width, spaces, dashes, invisibles). */
  changed: boolean;
}

/** The shared clean-up every mask's `normalize` starts from. */
export function baseNormalize(input: string): BaseNormalized {
  const bidi = hasBidiControl(input);
  const text = input
    .normalize("NFKC")
    .replace(BIDI_CONTROL_RE, "")
    .replace(ZERO_WIDTH_RE, "")
    .replace(UNICODE_SPACE_RE, " ")
    .replace(UNICODE_DASH_RE, "-");
  const trimmed = text.trim();
  return {
    text: trimmed,
    bidi,
    changed: text !== input.trim() && text !== input,
  };
}

/** Collapse runs of whitespace (tabs, newlines, spaces) into one space. */
export function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, " ");
}

/** Remove every whitespace character. */
export function stripSpaces(text: string): string {
  return text.replace(/\s+/g, "");
}

/**
 * Remove a leading label ("IBAN:", "Konto-Nr.", "E-Mail:") that people copy
 * along with a value. Labels are matched case-insensitively as whole words,
 * with an optional colon or dash after them. Returns the text unchanged when
 * nothing matched.
 */
export function stripLabel(text: string, labels: readonly string[]): string {
  if (!labels.length) return text;
  const alt = labels.map(escapeRe).join("|");
  const re = new RegExp(`^\\s*(?:${alt})(?=[\\s:\\-]|$)\\s*[:\\-]?\\s*`, "i");
  const out = text.replace(re, "");
  return out.length < text.length && out.length > 0 ? out : text;
}

/**
 * Cut a pasted list to its first entry (an address list, a column of values).
 * Returns the first non-empty entry and how many entries there were, so the
 * line can say "the first of 3".
 */
export function firstOfList(
  text: string,
  separators: RegExp = /[\n\r,;]+/,
): { first: string; count: number } {
  const parts = text
    .split(separators)
    .map((p) => p.trim())
    .filter(Boolean);
  return { first: parts[0] ?? "", count: parts.length };
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/** User-perceived characters (an emoji with a skin tone is one). */
export function graphemes(text: string): string[] {
  if (!text) return [];
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment);
  return Array.from(text);
}

export function graphemeCount(text: string): number {
  return graphemes(text).length;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
