/**
 * Makes Safari on an iPhone or iPad read the colours at the screen's edges again.
 *
 * It takes its strips from a bar's own fill or the page's colour, but on a page
 * that is scrolled it keeps the old one after a switch of the theme until
 * something moves. The document grows by one pixel for two frames: nothing the
 * reader sees moves, and it works at the page's end too. Seen in the
 * iOS 27.3 simulator with test pages, not with the shell. A body with a fixed
 * height does not grow.
 */

/** Only there: a pixel more would show a scrollbar for a moment on a desktop. */
const strips = () => globalThis.CSS?.supports?.("-webkit-touch-callout", "none") ?? false;

let growing = false;
/** The fills last seen and the second time: the document's, because a claim that asks again starts its watch anew. */
let seen: string | undefined;
let again: ReturnType<typeof setTimeout> | undefined;

/** In a sheet of its own: a scroll lock saves body's style attribute and writes it back later. */
function grow(): void {
  if (growing) return;
  growing = true;
  const sheet = new CSSStyleSheet();
  const own = getComputedStyle(document.body).paddingBottom || "0px";
  sheet.replaceSync(`body { padding-bottom: calc(${own} + 1px) !important; }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      growing = false;
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
    }),
  );
}

/** Call it whenever the theme can have changed, with the parts at the edges and the colour of the upper one. */
export function readEdges(parts: (Element | null | undefined)[], top = ""): void {
  if (!strips()) return;
  const now = [top, ...parts.map((el) => (el ? getComputedStyle(el).backgroundColor : ""))].join();
  const first = seen === undefined;
  if (now === seen) return;
  seen = now;
  if (first) return;
  grow();
  // Once more when a fade or a view transition of the switch is over: it reads nothing under one.
  clearTimeout(again);
  again = setTimeout(grow, 600);
}

/** Nobody claims the page's edges any more. */
export function forgetEdges(): void {
  seen = undefined;
  clearTimeout(again);
}
