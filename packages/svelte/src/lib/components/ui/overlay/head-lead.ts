import type { Component, Snippet } from "svelte";
import type { Tone } from "../../../styles/tone.js";
import { watchContent } from "./watch-content.js";

/** What a surface's header may carry at its leading edge. */
export interface HeadLeadProps {
  /**
   * An icon in a tile at the leading edge, on the title's line: what kind of
   * thing this is about. Decorative: the title names it.
   */
  icon?: Component;
  /**
   * The colour of the icon's tile; default `brand`. A colour of your own:
   * `--au-overlay-head-tile` and `--au-overlay-head-tile-ink` on the header.
   */
  tone?: Tone;
  /** Your own part in the tile's place, such as an avatar; up to 40px. Wins over `icon`. */
  leading?: Snippet;
}

/**
 * Marks a surface whose header has a leading part with what stands beside it
 * (`data-head-lead`), so the title, the tile and the X share a line
 * (overlay.css). Attach it to the text column. A selector cannot tell: the X
 * is not in the header, a nested surface may stand in the same subtree, and
 * CSS does not know that a line has wrapped.
 *
 * - `alone`: a title and no description that shows
 * - `beside`: a title and a description
 * - `under`: the text had no room beside the leading part and stands below it
 */
export function headLead(text: HTMLElement): (() => void) | void {
  const surface = text.closest<HTMLElement>("[data-overlay-surface]");
  const lead = text.previousElementSibling;
  if (!surface || !(lead instanceof HTMLElement)) return;
  const update = () => {
    const under = lead.offsetHeight > 0 && text.offsetTop >= lead.offsetTop + lead.offsetHeight;
    const described = text.querySelector(
      ':is([data-slot="dialog-description"], [data-slot="sheet-description"]):not(.sr-only)',
    );
    surface.setAttribute("data-head-lead", under ? "under" : described ? "beside" : "alone");
  };
  update();
  const stop = watchContent(text, update);
  return () => {
    stop();
    surface.removeAttribute("data-head-lead");
  };
}
