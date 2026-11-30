/**
 * Source reading for the zero-token guards, with the two precautions that
 * caught us out THREE times in the elevation pass.
 *
 * 1. COMMENTS GO BEFORE THE SEARCH. A guard that cannot tell prose from code
 *    fires on its own reasoning ("why `transition: all` is banned" contains
 *    the banned text), and is defused at the first false alarm instead of
 *    obeyed.
 * 2. CLASSES ARE READ FROM STRING LITERALS, NOT FROM A `class=` REGEX.
 *    The kit overlays build their classes with `cn(MOTION, "…", className)`.
 *    A `class=` regex loses the long literal while backtracking and finds a
 *    piece of markup behind it instead: on sheet-content.svelte it returned
 *    two hits of length 124 and 22, and neither was the 600-character class
 *    string that mattered. The guard therefore never saw the real string in
 *    ALL FOUR kit overlays and was green while the double edge stood right
 *    beside it.
 */
import { readFileSync } from "node:fs";

/** Read a file without its block, line and HTML comments. */
export function readStripped(file: string): string {
  return (
    readFileSync(file, "utf-8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      // `//` only as a line comment, not as part of `https://` and the like
      .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1")
  );
}

/**
 * Every string literal's content (", ' and `) of `minLength` characters or
 * more. Long enough that class strings are in and identifiers, paths and
 * testids stay out; the threshold is generous on purpose, because a missed
 * class string costs more than one more identifier checked.
 */
export function stringLiterals(src: string, minLength = 20): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/"([^"\\]*)"|'([^'\\]*)'|`([^`\\]*)`/g)) {
    const value = m[1] ?? m[2] ?? m[3] ?? "";
    if (value.length >= minLength) out.push(value);
  }
  return out;
}

/** Trägt dieser Klassenstring eine echte border-Utility? */
export const hasBorderUtility = (cls: string): boolean =>
  /(?:^|\s|:)border(?:$|\s|-(?![a-z]*-?(?:transparent|none)\b))/.test(cls);
