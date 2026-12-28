/**
 * The panels that are in the page, by strip and tab. A strip cannot see a
 * `TabPanel` that stands elsewhere, and `aria-controls` must not name one that
 * is not there. Only effects write here, so the server never does: its HTML
 * and the first client render both leave the attribute out.
 */
import { SvelteMap } from "svelte/reactivity";

const panels = new SvelteMap<string, { id: string }>();

const place = (strip: string, tab: string) => `${strip}\0${tab}`;

/** The element id of the tab's panel, while that panel is in the page. */
export const panelInPage = (strip: string, tab: string): string | undefined =>
  panels.get(place(strip, tab))?.id;

/** Called from the panel's effect; the returned function takes it out again. */
export function enterPage(strip: string, tab: string, id: string): () => void {
  const at = place(strip, tab);
  const entry = { id };
  panels.set(at, entry);
  return () => {
    // A panel that replaced this one has written its own entry by now.
    if (panels.get(at) === entry) panels.delete(at);
  };
}
