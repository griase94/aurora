/**
 * Closes the gap a cut name shows in its middle. The browser's ellipsis takes
 * whole glyphs away and leaves the rest of the width empty, so "scan…" and
 * "2026.pdf" stood apart as if a space were there. This narrows the cut part
 * to the glyphs that show; the text stays whole for a screen reader. Where not
 * one glyph fits, the browser would keep the first and clip the ellipsis
 * ("s.2026.pdf"): `data-cut` then leaves the ellipsis alone. Without
 * script, or before it, the plain ellipsis stands.
 */

import { graphemes } from "../smart-field/normalize-text.js";

/** The width of the longest start of a name that fits beside its ellipsis; `ends[i]` is where glyph i ends. */
export function cutWidth(ends: readonly number[], ellipsis: number, room: number): number {
  let width = ellipsis;
  for (const end of ends) if (end + ellipsis <= room) width = end + ellipsis;
  return width;
}

/** An attachment for the name: its start is the part that gives way. */
export function closeGap(name: HTMLElement): (() => void) | undefined {
  const start = name.querySelector<HTMLElement>(
    '[data-slot="file-field-name-start"]',
  );
  const text = start?.firstChild;
  if (!start || !text || typeof ResizeObserver === "undefined") return;
  const pen = document.createElement("canvas").getContext("2d");
  if (!pen) return;

  function fit() {
    start!.style.maxInlineSize = "";
    start!.removeAttribute("data-cut");
    // In layout pixels: a dialog opens a little smaller than it is, and only what is drawn shrinks.
    const drawn = start!.getBoundingClientRect().width;
    const room = parseFloat(getComputedStyle(start!).width) || drawn;
    const scale = drawn / room || 1;
    if (start!.scrollWidth <= Math.ceil(room)) return;
    const range = document.createRange();
    range.setStart(text!, 0);
    const ends: number[] = [];
    let at = 0;
    for (const glyph of graphemes(text!.textContent ?? "")) {
      at += glyph.length;
      range.setEnd(text!, at);
      ends.push(range.getBoundingClientRect().width / scale);
    }
    const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(start!);
    pen!.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
    const ellipsis = pen!.measureText("…").width;
    if ((ends[0] ?? 0) + ellipsis > room) start!.setAttribute("data-cut", "");
    // Half a pixel: a width rounded down would cut one glyph more.
    else
      start!.style.maxInlineSize = `${cutWidth(ends, ellipsis, room) + 0.5}px`;
  }

  // The name is as wide as its column, whatever its start takes: no loop.
  const watch = new ResizeObserver(fit);
  watch.observe(name);
  void document.fonts?.ready.then(() => name.isConnected && fit());
  return () => watch.disconnect();
}
