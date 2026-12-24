/**
 * How much of a stretched track each segment needs, so that a long word gets
 * the room its neighbours leave over. Equal shares are the rule; in
 * "Monatlich | Vierteljährlich | Jährlich" on a phone they would divide the
 * middle word while its neighbours stand in empty ground.
 *
 * The words are an estimate from their letters, not a measurement: it is there
 * with the first paint, on the server too, and needs no observer. Where it is a
 * little off, the segments are a little uneven; where even the shares by need
 * are too narrow, the word is divided (SEGMENT_STRETCH). What stands beside a
 * word is no estimate: `--_segment-pad` is the padding the segment draws.
 */

/**
 * The width of a letter in em, semibold at a control's text size, in classes:
 * the first match counts. A hair wide on purpose, for a font of the brand's.
 */
const LETTERS: readonly (readonly [RegExp, number])[] = [
  // An accent of its own and a soft hyphen take no room.
  [/[\p{M}\u00ad]/u, 0],
  [/[iljI,:;'’!|]/u, 0.27],
  [/[ftr1./()\u00a0\u202f]/u, 0.4],
  [
    /[mwMW%\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u,
    0.95,
  ],
  [/\p{Lu}/u, 0.75],
];
const ANY_LETTER = 0.62;

/** Where a line may end: any space but the two that hold a figure and its unit together. */
const SPACE = /[^\S\u00a0\u202f]+/u;

/** The gap between two segments, in rem (`gap-1`; at `sm` half of it, so the sum stays inside). */
const GAP = 0.25;
/** A glyph of 1rem before the label, and the gap after it, in rem. */
const GLYPH = 1.375;
/**
 * The lock of a segment that is off, and the gap after it, in rem, and a
 * hair: form-fields.css draws it only where more than its own width is free.
 */
const LOCK = 1.3125;

/** About how wide the longest word of a label is, in em of its text. */
export function wordRoom(label: string): number {
  return Math.max(
    ...label.split(SPACE).map((word) =>
      Array.from(word).reduce(
        (sum, letter) => sum + (LETTERS.find(([is]) => is.test(letter))?.[1] ?? ANY_LETTER),
        0,
      ),
    ),
  );
}

/**
 * The smallest width of every segment of a stretched track, as CSS: what
 * stands beside its longest word, and that word, but never more than its part
 * of what the track has for words, so all of them together always fit. A lock
 * takes only what is left when every word has its room.
 */
export function segmentRooms(
  segments: readonly { label: string; glyph: boolean; lock?: boolean }[],
): string[] {
  const words = segments.map(({ label }) => wordRoom(label));
  const all = words.reduce((a, b) => a + b, 0);
  const glyphs = segments.filter((s) => s.glyph).length;
  const locks = segments.filter((s) => s.lock).length;
  const beside = (segments.length - 1) * GAP + glyphs * GLYPH;
  const forWords = `100% - ${beside}rem - ${segments.length * 2} * var(--_segment-pad)`;
  const forLock = `clamp(0px, (${forWords} - ${all.toFixed(2)}em) / ${locks}, ${LOCK}rem)`;
  return words.map((word, i) => {
    const { glyph, lock } = segments[i]!;
    // Rounded down: the parts may leave a hair of the track, never exceed it.
    const part = Math.floor((word / (all || 1)) * 1e4) / 1e4;
    return (
      `calc(2 * var(--_segment-pad)${glyph ? ` + ${GLYPH}rem` : ""} + ` +
      `min(${word.toFixed(2)}em, max(0px, ${forWords}) * ${part})${lock ? ` + ${forLock}` : ""})`
    );
  });
}
