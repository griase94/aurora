/**
 * Focus for a control that goes away with its own success: "Try again" once
 * the rows are back, "Discard changes" once nothing is changed. The browser
 * drops focus to `<body>` then, and the next Tab starts at the top of the
 * page (WCAG 2.4.3).
 *
 * `{@attach handOffFocus()}` on the control, or on the box that leaves with
 * it, moves focus on when the element is removed while it holds focus,
 * however late that is (a retry may take seconds). It never takes focus from
 * where a person, a dialog or the caller has put it since.
 *
 * It goes to `prefer()`, else to the first control that now stands at the
 * place, else to the last control before it. A `prefer` that answers `false`
 * says somebody else takes care of it.
 */
import { tick } from "svelte";
import type { Attachment } from "svelte/attachments";

/** What can take focus with the keyboard. */
export const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled],[type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** An ancestor and what stood before the element inside it, nearest first. */
interface Place {
  parent: Element;
  before: Element[];
}

function placesOf(node: Element): Place[] {
  const places: Place[] = [];
  for (let el = node; el.parentElement; el = el.parentElement) {
    // The page itself is no place: a page that was left has its own focus.
    if (el.matches("body, main, dialog, [role=dialog], [role=alertdialog]"))
      break;
    const before: Element[] = [];
    for (let s = el.previousElementSibling; s; s = s.previousElementSibling)
      before.push(s);
    places.push({ parent: el.parentElement, before });
  }
  return places;
}

function canFocus(el: HTMLElement): boolean {
  return (
    el.isConnected && !el.closest("[inert]") && (el.checkVisibility?.() ?? true)
  );
}

function follows(a: Element, b: Element): boolean {
  return !!(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/** The control at the place an element has left, or the last one before it. */
function successor(places: Place[]): HTMLElement | null {
  const place = places.find((p) => p.parent.isConnected);
  if (!place) return null;
  const before = place.before.find((s) => s.parentElement === place.parent);
  // Nothing that stood there stands there still: another page or view came,
  // and where focus goes in it is not this control's to say.
  if (!before && (place.before.length > 0 || place.parent.matches("body, main")))
    return null;
  const inPlace = [
    ...place.parent.querySelectorAll<HTMLElement>(FOCUSABLE),
  ].filter(canFocus);
  const next = inPlace.find(
    (el) => !before || (follows(el, before) && !before.contains(el)),
  );
  if (next) return next;
  const scope =
    place.parent.closest("dialog, [role=dialog], [role=alertdialog]") ??
    document;
  return (
    [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)]
      .filter((el) => follows(place.parent, el) || inPlace.includes(el))
      .findLast(canFocus) ?? null
  );
}

export function handOffFocus(
  prefer?: () => HTMLElement | null | undefined | false,
): Attachment<HTMLElement> {
  return (node) => {
    let places: Place[] | null = null;
    const enter = () => {
      places = placesOf(node);
    };
    const leave = () =>
      // Some browsers fire this for the removal too: only a person's leave
      // finds the element still in the page.
      queueMicrotask(() => {
        if (node.isConnected && !node.contains(document.activeElement))
          places = null;
      });
    if (node.contains(document.activeElement)) enter();
    node.addEventListener("focusin", enter);
    node.addEventListener("focusout", leave);
    return () => {
      node.removeEventListener("focusin", enter);
      node.removeEventListener("focusout", leave);
      const left = places;
      if (!left) return;
      void tick().then(() => {
        if (node.isConnected) return;
        const now = document.activeElement;
        if (now && now !== document.body) return;
        const wanted = prefer?.();
        if (wanted === false) return;
        (wanted && canFocus(wanted) ? wanted : successor(left))?.focus();
      });
    };
  };
}
