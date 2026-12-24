/** The name a menu's sheet wears as its title. Internal. */

/** The words of an element as they are read out: a label or an `alt` before its text. */
const words = (el: Element): string =>
  el.getAttribute("aria-label")?.trim() || el.getAttribute("alt")?.trim() || [...el.childNodes].map(read).join("");

/** Two elements beside each other are two words; what is hidden from a screen reader says nothing. */
function read(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  return node instanceof Element && node.getAttribute("aria-hidden") !== "true" ? ` ${words(node)} ` : "";
}

const said = (el: Element | null | undefined): string => (el ? words(el).replace(/\s+/g, " ").trim() : "");

function byIds(ids: string | null | undefined): string {
  if (!ids || typeof document === "undefined") return "";
  return ids
    .split(/\s+/)
    .map((id) => said(document.getElementById(id)))
    .filter(Boolean)
    .join(" ");
}

/**
 * The menu's own name (`aria-labelledby`, `aria-label`), else the one its
 * trigger is read out with: "Actions for Anna Huber" on a row's three dots.
 */
export function nameOf(
  label: string | null | undefined,
  labelledby: string | null | undefined,
  trigger: HTMLElement | null | undefined,
): string {
  return (
    byIds(labelledby) ||
    label?.trim() ||
    byIds(trigger?.getAttribute("aria-labelledby")) ||
    said(trigger) ||
    trigger?.title.trim() ||
    ""
  );
}
