/** The name a menu's sheet wears as its title. Internal. */

/**
 * Does it show? A label only a wide screen shows (`hidden sm:inline`) is no
 * word on a narrow one. `display: contents` has no box of its own to show, but
 * its words do: a Button with `pending` wraps its label so.
 */
const shows = (el: Element): boolean =>
  el.checkVisibility?.({ visibilityProperty: true }) !== false || getComputedStyle(el).display === "contents";

/**
 * The words of an element as they are read out: a label or an `alt` before its
 * text. Two elements beside each other are two words, and what is hidden from
 * a screen reader says nothing (`all`: the element itself does not show, as a
 * hidden label may, so its parts are not asked).
 */
function words(el: Element, all: boolean): string {
  const label = el.getAttribute("aria-label")?.trim() || el.getAttribute("alt")?.trim();
  if (label) return label;
  let text = "";
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) text += node.textContent;
    else if (node instanceof Element && node.getAttribute("aria-hidden") !== "true" && (all || shows(node)))
      text += ` ${words(node, all)} `;
  }
  return text;
}

const said = (el: Element | null | undefined): string =>
  el ? words(el, !shows(el)).replace(/\s+/g, " ").trim() : "";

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
