/**
 * Did a part come with the page, or did it appear in a page that was already
 * running? Only the second is news: worth saying, or worth a moment.
 *
 * Call both during the component's initialisation, before its first render.
 */

/** Whether the person has pressed anything since the page came; `undefined` where the browser cannot tell. */
const hasActed = (): boolean | undefined => navigator.userActivation?.hasBeenActive;

/**
 * The part was there from the start: rendered by the server, or mounted while
 * the page still loads and nobody has done anything yet. `id` is the id the
 * part gives an element, made from `$props.id()`: while hydrating it is the
 * server's, so an element that has it already can only be the server's.
 */
export function cameWithPage(id: string): boolean {
  if (typeof document === "undefined") return true;
  if (document.getElementById(id)) return true;
  return document.readyState !== "complete" && !hasActed();
}

/**
 * The part follows something the person did here. An app without server
 * rendering can mount its first page after the load event, so the event alone
 * does not tell; an answer needs an act before it.
 */
export function followsAnAct(id: string): boolean {
  return !cameWithPage(id) && hasActed() !== false;
}
