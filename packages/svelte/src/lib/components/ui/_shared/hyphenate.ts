/**
 * Long German compounds hyphenate, where the page says its language: only
 * words of 14 characters and more, with 5 on each side. Chromium counts the
 * mark behind a word, so at 12 "eingegangen." broke where the word would have
 * fitted on the next line. Safari has no such limit and reads the -webkit
 * pair: 6 on each side leave a word of eleven letters whole there too. The
 * caller says what a word without a break point does (`overflow-wrap`). Not
 * for an email address or an identifier: a hyphen in it would read as part
 * of it.
 */
export const HYPHENATE =
  "hyphens-auto [hyphenate-limit-chars:14_5_5] [-webkit-hyphenate-limit-before:6] [-webkit-hyphenate-limit-after:6]";
