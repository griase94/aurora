/**
 * What an Avatar derives from a name: its initials and its hue. Pure and
 * free of the DOM, so the server and the browser come to the same result.
 */

/** The hues a name can get, in degrees: twelve steps of 30 from 15. */
export const AVATAR_HUES: readonly number[] = Array.from(
  { length: 12 },
  (_, step) => 15 + step * 30,
);

/** One spelling per name: composed characters, single spaces, no outer space. */
const tidy = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ");

let segmenter: Intl.Segmenter | null | undefined;

/**
 * The first letter of a word with the marks that belong to it, or "" without a
 * letter. Every browser Aurora supports has a segmenter; an older one gets the
 * letter and its marks, which can be less in scripts that join letters.
 */
function firstLetter(word: string): string {
  const at = word.search(/\p{L}/u);
  if (at < 0) return "";
  const rest = word.slice(at);
  segmenter ??=
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;
  for (const { segment } of segmenter?.segment(rest) ?? []) return segment;
  return /^\p{L}\p{M}*/u.exec(rest)?.[0] ?? "";
}

/**
 * The first letter of the first and of the last word, in upper case; one
 * letter for one word, "" for a name without a letter. A word without a
 * letter (an emoji, a number) does not count. Two Arabic letters are kept
 * apart by a zero-width non-joiner: side by side they would join into a word.
 * Georgian letters stay as they are: names are not written in its capitals.
 */
export function initialsOf(name: string, locale?: string): string {
  const letters = tidy(name).split(" ").map(firstLetter).filter(Boolean);
  const first = letters[0] ?? "";
  const last = letters.length > 1 ? letters[letters.length - 1]! : "";
  const joiner = last && /\p{Script=Arabic}/u.test(first) ? "\u200c" : "";
  const both = first + joiner + last;
  return /\p{Script=Georgian}/u.test(both)
    ? both
    : both.toLocaleUpperCase(locale);
}

/** The hue of a name: the same name always gets the same one of AVATAR_HUES. */
export function hueOf(name: string): number {
  let hash = 0x811c9dc5;
  for (const char of tidy(name))
    hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193);
  // The low bits alone spread short names poorly: fold the high ones in.
  return AVATAR_HUES[((hash ^ (hash >>> 16)) >>> 0) % AVATAR_HUES.length]!;
}
