import type { SegmentSize } from "./segment-class.js";

/**
 * How much of a stretched track each segment needs, so that a long word gets
 * the room its neighbours leave over. Equal shares are the rule; in
 * "Monatlich | Vierteljährlich | Jährlich" on a phone they would divide the
 * middle word while its neighbours stand in empty ground.
 *
 * An estimate from the letters, not a measurement: it is there with the first
 * paint, on the server too, and needs no observer. Where it is a little off,
 * the segments are a little uneven; where even the shares by need are too
 * narrow, the word is divided (SEGMENT_STRETCH).
 */

/**
 * The width of a letter in em, semibold at a control's text size, in classes:
 * the first match counts. A hair wide on purpose, for a font of the brand's.
 */
const LETTERS: readonly (readonly [RegExp, number])[] = [
  [/[iljI,:;'’!|]/u, 0.27],
  [/[ftr1./()]/u, 0.4],
  [
    /[mwMW%\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u,
    0.95,
  ],
  [/\p{Lu}/u, 0.75],
];
const ANY_LETTER = 0.62;

/** The room beside the label in em of its text, both sides, as the sizes pad it. */
const BESIDE: Record<SegmentSize, number> = {
  sm: 1.45,
  md: 1.2,
  row: 1.75,
  field: 1.75,
};
/** A glyph before the label, and the gap after it. */
const GLYPH = 1.6;

/** About how wide the longest word of a label is, in em of its text. */
export function wordRoom(label: string): number {
  return Math.max(
    ...label.split(/\s+/).map((word) =>
      Array.from(word).reduce(
        (sum, letter) => sum + (LETTERS.find(([is]) => is.test(letter))?.[1] ?? ANY_LETTER),
        0,
      ),
    ),
  );
}

/**
 * The smallest width of every segment of a stretched track, as CSS: what its
 * longest word needs, and never more than its part of the track by need, so
 * all of them together always fit. A lock asks for its place too, but takes
 * none from a neighbour's word: the parts are drawn without it.
 */
export function segmentRooms(
  segments: readonly { label: string; glyph: boolean; lock?: boolean }[],
  size: SegmentSize,
): string[] {
  const needs = segments.map(
    ({ label, glyph }) => wordRoom(label) + (glyph ? GLYPH : 0) + BESIDE[size],
  );
  const all = needs.reduce((a, b) => a + b, 0);
  const gaps = (segments.length - 1) * 0.25;
  return needs.map((need, i) => {
    const asks = need + (segments[i]!.lock ? GLYPH : 0);
    // Rounded down: the parts may leave a hair of the track, never exceed it.
    const part = Math.floor((need / all) * 1e4) / 1e4;
    return `min(${asks.toFixed(2)}em, (100% - ${gaps}rem) * ${part})`;
  });
}
