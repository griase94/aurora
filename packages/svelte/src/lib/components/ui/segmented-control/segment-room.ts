/**
 * How much of a stretched track each segment needs, so that a long word gets
 * the room its neighbours leave over. Equal shares are the rule; in
 * "Monatlich | Vierteljährlich | Jährlich" on a phone they would divide the
 * middle word while its neighbours stand in empty ground.
 *
 * The words are an estimate from their letters, not a measurement: it is there
 * with the first paint, on the server too, and needs no observer. Where it is a
 * little off, the segments are a little uneven; where the track has no room
 * for it at all, the word is divided (SEGMENT_DIVIDED). What stands beside a
 * word is no estimate: `--_segment-pad` is the padding the segment draws.
 */

/**
 * The width of a letter in em, semibold at a control's text size, in classes:
 * the first match counts. Each is what a letter of its class takes on a screen
 * that sets letters on whole pixels, at 13 and 14px ("Monatlich" is 70px wide
 * there and 67.6 elsewhere), so it is a hair wide on every other.
 */
const LETTERS: readonly (readonly [RegExp, number])[] = [
  // An accent of its own and a soft hyphen take no room.
  [/[\p{M}\u00ad]/u, 0],
  [/[ijl]/u, 0.287],
  [/[I.,:;'’!|]/u, 0.32],
  [/[ft/()\u00a0\u202f]/u, 0.385],
  [/r/u, 0.43],
  [/1/u, 0.462],
  [/[Lksxz]/u, 0.572],
  [/[EFJcevy7]/u, 0.616],
  [/[04]/u, 0.693],
  [/[BKPRSTXYZ]/u, 0.72],
  [
    /[mwM\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u,
    0.95,
  ],
  [/[W%]/u, 1.08],
  [/\p{Lu}/u, 0.787],
];
const ANY_LETTER = 0.645;

/** A space between two words, in em. */
const BLANK = 0.28;

/** Where a line may end: any space but the two that hold a figure and its unit together. */
const SPACE = /[^\S\u00a0\u202f]+/u;

/** The gap between two segments, in rem (`gap-1`; at `sm` half of it, so the sum stays inside). */
const GAP = 0.25;
/** A glyph of 1rem before the label, and the gap after it, in rem. */
const GLYPH = 1.375;
/**
 * The lock of a segment that is off, and the gap after it, in rem, and a
 * hair: segmented-control.css draws it only where more than its own width is
 * free. A hook, so that an app without the lock has the widths without it.
 */
const LOCK = "var(--segment-lock-room, 1.3125rem)";

/** From how many letters on a word counts as long: the page's language may then divide its label. */
const DIVIDED_FROM = 14;
/** The part of such a word that its longer half takes with its hyphen, about: "Mitglied-schaft". */
const HALF = 0.6;

const width = (word: string) =>
  Array.from(word).reduce(
    (sum, letter) => sum + (LETTERS.find(([is]) => is.test(letter))?.[1] ?? ANY_LETTER),
    0,
  );

/** The pieces of a word without any rule: a line may end after a hyphen or a slash, and at a soft hyphen. */
const pieces = (word: string) => word.replace(/[-/](?=\p{L})/gu, "$&\u00ad").split("\u00ad");
const isLong = (piece: string) => piece.replace(/\P{L}/gu, "").length >= DIVIDED_FROM;

/** Whether a label holds a word long enough to be divided by the language's rules. */
export const mayDivide = (label: string): boolean => label.split(SPACE).flatMap(pieces).some(isLong);

/** What a word needs at least: its widest piece, of a long one the longer half. */
const least = (word: string) =>
  Math.max(...pieces(word).map((piece) => width(piece) * (isLong(piece) ? HALF : 1)));

const widest = (label: string, of: (word: string) => number) =>
  Math.max(...label.split(SPACE).map(of));

/** About how wide the longest word of a label is, in em of its text. */
export const wordRoom = (label: string): number => widest(label, width);

const sum = (some: readonly number[]) => some.reduce((a, b) => a + b, 0);
const hundredths = (em: number) => Math.ceil(em * 100) / 100;

/**
 * The smallest width of every segment of a stretched track, as CSS: what
 * stands beside its longest word, and that word. Where the track is too narrow
 * for all words, each first gets the least it needs, so "Monatlich" stays whole
 * and "Vierteljährlich" becomes "Viertel-jährlich"; what is left goes to the
 * words that could use more. Both are shared fairly: nobody has more than an
 * equal part of what those with a smaller need leave. All of them together
 * always fit. A lock takes only what is left when every word has its room.
 */
export function segmentRooms(
  segments: readonly { label: string; glyph: boolean; lock?: boolean }[],
): string[] {
  const words = segments.map(({ label }) => {
    const need = hundredths(widest(label, least));
    return { need, more: hundredths(wordRoom(label)) - need };
  });
  const glyphs = segments.filter((s) => s.glyph).length;
  const beside = (segments.length - 1) * GAP + glyphs * GLYPH;
  const forWords = `100% - ${beside}rem - ${segments.length * 2} * var(--_segment-pad)`;
  /** The most each of `some` may have once `taken` em are given away: the largest of these parts, whoever needs less. */
  const fair = (some: number[], taken: number) =>
    some
      .sort((a, b) => a - b)
      .map((_, i) => {
        const given = (taken + sum(some.slice(0, i))).toFixed(2);
        return `(${forWords} - ${given}em) / ${some.length - i}`;
      })
      .join(", ");
  const needs = words.map((w) => w.need);
  const first = fair([...needs], 0);
  const then = fair(words.map((w) => w.more).filter((more) => more > 0), sum(needs));
  const locks = segments.filter((s) => s.lock).length;
  const every = sum(words.map((w) => w.need + w.more)).toFixed(2);
  return words.map(({ need, more }, i) => {
    const { glyph, lock } = segments[i]!;
    const own = `2 * var(--_segment-pad)${glyph ? ` + ${GLYPH}rem` : ""}`;
    const rest = more > 0 ? ` + min(${more.toFixed(2)}em, max(0px, ${then}))` : "";
    const sign = lock ? ` + clamp(0px, (${forWords} - ${every}em) / ${locks}, ${LOCK})` : "";
    return `calc(${own} + min(${need.toFixed(2)}em, max(0px, ${first}))${rest}${sign})`;
  });
}

/**
 * How wide the words beside a glyph may be, as CSS: all of them on one line
 * where that fits, else as wide as two balanced lines. A box round wrapped text
 * is as wide as it can get, so the glyph stood at the segment's edge and the
 * words in its middle. Between the two an estimate a tenth too wide would wrap
 * a label that fits, so the line keeps its room up to there, and two lines
 * have a little more than they need, for a wider font.
 */
export function besideGlyph(label: string): string | undefined {
  const words = label.split(SPACE).filter(Boolean).map(width);
  if (words.length < 2) return undefined;
  const line = (some: number[]) => sum(some) + (some.length - 1) * BLANK;
  const two = Math.min(
    ...words.slice(1).map((_, i) => Math.max(line(words.slice(0, i + 1)), line(words.slice(i + 1)))),
  );
  const one = line(words);
  const fits = `(100% - ${GLYPH}rem - ${(0.9 * one).toFixed(2)}em) * 99`;
  return `clamp(${(1.08 * two).toFixed(2)}em, ${fits}, 100%)`;
}
