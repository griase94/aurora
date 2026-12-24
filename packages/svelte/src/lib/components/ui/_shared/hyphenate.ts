/**
 * Long German compounds hyphenate, where the page says its language: only
 * words of 12 letters and more, with 5 on each side. Safari reads the -webkit
 * pair. The caller says what a word without a break point does
 * (`overflow-wrap`). Not for an email address or an identifier: a hyphen in it
 * would read as part of it.
 */
export const HYPHENATE =
  "hyphens-auto [hyphenate-limit-chars:12_5_5] [-webkit-hyphenate-limit-before:5] [-webkit-hyphenate-limit-after:5]";
