/**
 * Makes Safari on an iPhone or iPad read the colours at the screen's edges again.
 *
 * It takes its strips from a bar's own fill or the page's colour, but on a page
 * that is scrolled it keeps the old one after a switch of the theme until
 * something moves. The document grows by one pixel for two frames: nothing the
 * reader sees moves, and it works at the page's end too. Seen in the
 * iOS 27.3 simulator.
 */

/** Only there: a pixel more would show a scrollbar for a moment on a desktop. */
const strips = () => globalThis.CSS?.supports?.("-webkit-touch-callout", "none") ?? false;

let growing = false;

function grow(): void {
  const { body } = document;
  if (growing || !body) return;
  growing = true;
  const { style } = body;
  const own = style.getPropertyValue("padding-bottom");
  const priority = style.getPropertyPriority("padding-bottom");
  style.setProperty("padding-bottom", `calc(${getComputedStyle(body).paddingBottom || "0px"} + 1px)`, "important");
  const ours = style.getPropertyValue("padding-bottom");
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      growing = false;
      // A dialog that locked the scroll meanwhile keeps what it wrote.
      if (style.getPropertyValue("padding-bottom") !== ours) return;
      if (own) style.setProperty("padding-bottom", own, priority);
      else style.removeProperty("padding-bottom");
    }),
  );
}

/** Watches the fills of these parts: call the function it returns whenever the theme can have changed. */
export function edgeReader(parts: () => (Element | null | undefined)[]): { read: () => void; stop: () => void } {
  if (!strips()) return { read: () => {}, stop: () => {} };
  const look = () => parts().map((el) => (el ? getComputedStyle(el).backgroundColor : "")).join();
  let seen = look();
  let again: ReturnType<typeof setTimeout> | undefined;
  return {
    read() {
      const now = look();
      if (now === seen) return;
      seen = now;
      grow();
      // Once more when a fade or a view transition of the switch is over: it reads nothing under one.
      clearTimeout(again);
      again = setTimeout(grow, 600);
    },
    stop: () => clearTimeout(again),
  };
}
