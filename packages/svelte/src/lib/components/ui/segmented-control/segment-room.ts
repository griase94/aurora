/**
 * How much of a stretched track each segment needs, so that a long word gets
 * the room its neighbours leave over. Equal shares are the rule; in
 * "Monatlich | Vierteljährlich | Jährlich" on a phone they would divide the
 * middle word while its neighbours stand in empty ground.
 *
 * The words are an estimate from their letters, not a measurement: it is there
 * with the first paint, on the server too, and needs no observer. Where it is a
 * little off, the segments are a little uneven; where the track has no room
 * for it at all, the word is divided (SEGMENT_STRETCH). What stands beside a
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

/** From how many letters on the page's language may divide a word (`hyphenate-limit-chars` in SEGMENT_STRETCH). */
const DIVIDED_FROM = 14;
/** What such a word needs at least, as a share of its width: about the longer half and its hyphen. */
const HALF = 0.55;

const width = (word: string) =>
  Array.from(word).reduce(
    (sum, letter) => sum + (LETTERS.find(([is]) => is.test(letter))?.[1] ?? ANY_LETTER),
    0,
  );

const longest = (label: string) =>
  label.split(SPACE).reduce((a, b) => (width(b) > width(a) ? b : a));

/** About how wide the longest word of a label is, in em of its text. */
export const wordRoom = (label: string): number => width(longest(label));

const sum = (some: readonly number[]) => some.reduce((a, b) => a + b, 0);

/**
 * The smallest width of every segment of a stretched track, as CSS: what
 * stands beside its longest word, and that word. Where the track is too narrow
 * for all words, those that no language rule divides come first: "Monatlich"
 * stays whole and "Vierteljährlich" becomes "Viertel-jährlich". Words of one
 * kind share what there is fairly: each has at most an equal part of what the
 * shorter ones leave. All of them together always fit. A lock takes only what
 * is left when every word has its room.
 */
export function segmentRooms(
  segments: readonly { label: string; glyph: boolean; lock?: boolean }[],
): string[] {
  const words = segments.map(({ label }) => {
    const word = longest(label);
    return {
      em: Math.ceil(width(word) * 100) / 100,
      divides: Array.from(word).length >= DIVIDED_FROM || word.includes("\u00ad"),
    };
  });
  const glyphs = segments.filter((s) => s.glyph).length;
  const locks = segments.filter((s) => s.lock).length;
  const beside = (segments.length - 1) * GAP + glyphs * GLYPH;
  const forWords = `100% - ${beside}rem - ${segments.length * 2} * var(--_segment-pad)`;
  const wholes = words.filter((w) => !w.divides).map((w) => w.em);
  const divided = words.filter((w) => w.divides).map((w) => w.em);
  /** The most one of `some` may have beside `others` em, whoever of them needs less: the largest of these parts. */
  const share = (some: number[], others: number) =>
    [...some]
      .sort((a, b) => a - b)
      .map((_, i, all) => {
        const taken = others + sum(all.slice(0, i));
        return `(${forWords} - ${taken.toFixed(2)}em) / ${all.length - i}`;
      })
      .join(", ");
  const every = sum(words.map((w) => w.em)).toFixed(2);
  const forLock = ` + clamp(0px, (${forWords} - ${every}em) / ${locks}, ${LOCK}rem)`;
  const most = { whole: share(wholes, HALF * sum(divided)), divided: share(divided, sum(wholes)) };
  return words.map(({ em, divides }, i) => {
    const { glyph, lock } = segments[i]!;
    const own = `2 * var(--_segment-pad)${glyph ? ` + ${GLYPH}rem` : ""}`;
    const word = `min(${em.toFixed(2)}em, max(0px, ${divides ? most.divided : most.whole}))`;
    return `calc(${own} + ${word}${lock ? forLock : ""})`;
  });
}
