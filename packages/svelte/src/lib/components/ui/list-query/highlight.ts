/**
 * Which parts of a visible value to mark as "found". Fold-aware: the match is
 * found in the folded text and mapped back through `foldWithMap`, so `muller`
 * marks all of „Müller“, and `mul` marks „Muel“ in „Mueller“.
 *
 * Only text readings are marked (an amount found as `12,50` is not a substring
 * of `12,50 €` in every format). One-character words are not marked: a single
 * letter matches nearly every row and the marks would read as noise.
 */

import { foldWithMap } from "../../../engines/query/fold.js";
import { matchingTokens, type QueryToken } from "../../../engines/query/tokens.js";

export interface HighlightPart {
  text: string;
  match: boolean;
}

export const HIGHLIGHT_MIN = 2;

/** The folded words a token list searches text for. */
export function textWords(tokens: readonly QueryToken[]): string[] {
  const words = new Set<string>();
  for (const t of matchingTokens(tokens)) {
    for (const r of t.interpretations) {
      if (r.kind === "text" && r.folded.length >= HIGHLIGHT_MIN) {
        words.add(r.folded);
      }
    }
  }
  return [...words];
}

/** Source spans `[start, end)` to mark, sorted and merged. */
export function highlightSpans(
  text: string,
  tokens: readonly QueryToken[],
): Array<[number, number]> {
  const words = textWords(tokens);
  if (!text || words.length === 0) return [];
  const map = foldWithMap(text);
  const spans: Array<[number, number]> = [];
  for (const w of words) {
    let at = map.folded.indexOf(w);
    while (at !== -1) {
      spans.push([map.start[at]!, map.end[at + w.length - 1]!]);
      at = map.folded.indexOf(w, at + 1);
    }
  }
  spans.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
    else merged.push([s[0], s[1]]);
  }
  return merged;
}

/** `text` split into marked and unmarked parts, ready to render. */
export function highlightParts(
  text: string,
  tokens: readonly QueryToken[],
): HighlightPart[] {
  const spans = highlightSpans(text, tokens);
  if (spans.length === 0) return text ? [{ text, match: false }] : [];
  const parts: HighlightPart[] = [];
  let at = 0;
  for (const [s, e] of spans) {
    if (s > at) parts.push({ text: text.slice(at, s), match: false });
    parts.push({ text: text.slice(s, e), match: true });
    at = e;
  }
  if (at < text.length) parts.push({ text: text.slice(at), match: false });
  return parts;
}

/**
 * Where an address may break: after the „@“ and before each dot, never
 * inside a word („…sigmaringen18@ / example / .com“, never „@exa / mple“,
 * at 320). The offsets a `<wbr>` goes before.
 */
export function emailBreaks(text: string): Set<number> {
  const at = new Set<number>();
  for (let i = 1; i < text.length; i++)
    if (text[i] === "." || text[i - 1] === "@") at.add(i);
  return at;
}

/**
 * Cut each part at the break offsets: `wbr` marks a piece a `<wbr>` goes
 * before, also where a break falls on a part's edge (a dot right after a
 * mark), so the mark stays one element.
 */
export function breakParts(
  parts: readonly { text: string; match: boolean }[],
  breaks: ReadonlySet<number>,
): { text: string; match: boolean; pieces: { text: string; wbr: boolean }[] }[] {
  let offset = 0;
  return parts.map((part) => {
    const pieces: { text: string; wbr: boolean }[] = [];
    let start = 0;
    for (let i = 1; i <= part.text.length; i++) {
      if (i === part.text.length || breaks.has(offset + i)) {
        pieces.push({
          text: part.text.slice(start, i),
          wbr: breaks.has(offset + start),
        });
        start = i;
      }
    }
    offset += part.text.length;
    return { ...part, pieces };
  });
}
