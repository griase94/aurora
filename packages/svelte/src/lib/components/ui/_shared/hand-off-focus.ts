/**
 * Focus for a control that goes away with its own success: "Try again" once
 * the rows are back, "Discard changes" once nothing is changed. The browser
 * drops focus to `<body>` then, and the next Tab starts at the top of the
 * page (WCAG 2.4.3).
 *
 * `{@attach handOffFocus()}` on the control, or on the box that leaves with
 * it, moves focus on when the element is removed while it holds focus,
 * however late that is (a retry may take seconds). It never takes focus from
 * where a person, a dialog or the caller has put it since, and it leaves a
 * change of page to the router.
 *
 * It goes to `prefer()`, else to the first control that now stands at the
 * place, else to the last control before it; of its own accord never to a
 * text field, which may open suggestions or a touch keyboard. A `prefer`
 * that answers `false` says somebody else takes care of it.
 */
import { tick } from "svelte";
import type { Attachment } from "svelte/attachments";
import { inPinnedSight } from "./sticky-line.js";

/** What can take focus with the keyboard. */
export const FOCUSABLE = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "[tabindex]",
]
  .map((s) => `${s}:not([disabled],[type="hidden"],[tabindex^="-"])`)
  .join();

const DIALOG = "dialog,[role=dialog],[role=alertdialog]";

/** What a person types into. */
const TEXT_ENTRY =
  'input:not([type="button"],[type="checkbox"],[type="color"],[type="file"],[type="image"],[type="radio"],[type="range"],[type="reset"],[type="submit"]),textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"]';

/** An ancestor and what stood before the element inside it, nearest first. */
interface Place {
  parent: Element;
  before: Element[];
}

function placesOf(node: Element): Place[] {
  const places: Place[] = [];
  for (let el = node; el.parentElement; el = el.parentElement) {
    // The page itself is no place: a page that was left has its own focus.
    if (el.matches(`body,main,${DIALOG}`)) break;
    const before: Element[] = [];
    for (let s = el.previousElementSibling; s; s = s.previousElementSibling)
      before.push(s);
    places.push({ parent: el.parentElement, before });
  }
  return places;
}

/** Inert, or disabled by itself or its fieldset. */
function switchedOff(el: Element): boolean {
  return el.matches(":disabled") || !!el.closest("[inert]");
}

function canFocus(el: HTMLElement): boolean {
  return (
    el.isConnected &&
    !switchedOff(el) &&
    (el.checkVisibility?.({ visibilityProperty: true }) ?? true)
  );
}

function follows(a: Element, b: Element): boolean {
  return !!(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function controlsIn(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.matches(TEXT_ENTRY),
  );
}

/** The controls at the place an element has left, then the ones before it. */
function* successors(parent: Element, before?: Element) {
  yield* controlsIn(parent).filter(
    (el) => !before || (follows(el, before) && !before.contains(el)),
  );
  yield* controlsIn(parent.closest(DIALOG) ?? document)
    .filter((el) => follows(parent, el) || parent.contains(el))
    .reverse();
}

/** Whether the place is on screen: below its neighbour, else the parent's top. */
function onScreen(parent: Element, before?: Element): boolean {
  const y =
    before && before.checkVisibility?.() !== false
      ? before.getBoundingClientRect().bottom
      : parent.getBoundingClientRect().top;
  return y >= 0 && y <= window.innerHeight;
}

let heldEnter: AbortController | undefined;

/**
 * Enter repeats its click while it is held: the control that has just been
 * handed focus would be pressed at once. Swallows the repeats until the key
 * is up. One pair of listeners at a time: without a keyboard no key ever ends it.
 */
export function ignoreHeldEnter(): void {
  heldEnter?.abort();
  const over = (heldEnter = new AbortController());
  const on = { capture: true, signal: over.signal };
  const keydown = (e: KeyboardEvent) => {
    if (!e.repeat) return over.abort();
    if (e.key !== "Enter") return;
    // Both: a menu's trigger opens on the key itself, not on its click.
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  document.addEventListener("keydown", keydown, on);
  const keyup = (e: KeyboardEvent) => {
    if (e.key === "Enter") over.abort();
  };
  document.addEventListener("keyup", keyup, on);
}

export function handOffFocus(
  prefer?: () => HTMLElement | null | undefined | false,
): Attachment<HTMLElement> {
  return (node) => {
    let held: { places: Place[]; path: string } | null = null;
    const hold = () => {
      held = { places: placesOf(node), path: location.pathname };
    };
    const holds = () => node.contains(document.activeElement);
    const follow = (e: FocusEvent) => {
      if (node.contains(e.target as Node)) hold();
      else held = null;
    };
    // A press elsewhere once focus is gone: the person has moved on.
    const press = () => {
      if (!holds()) held = null;
    };
    const leave = (e: FocusEvent) =>
      // Browsers fire this for a removal too, and for a control that turns
      // inert or disabled on its way out: neither is the person's leave.
      queueMicrotask(() => {
        if (node.isConnected && !holds() && !switchedOff(e.target as Element))
          held = null;
      });
    if (holds()) hold();
    const gone = new AbortController();
    const on = { capture: true, signal: gone.signal };
    document.addEventListener("focusin", follow, on);
    document.addEventListener("pointerdown", press, on);
    node.addEventListener("focusout", leave, on);
    return () => {
      gone.abort();
      const left = held;
      // The router changes the address before it renders the new page.
      if (!left || left.path !== location.pathname) return;
      void tick().then(() => {
        if (node.isConnected || left.path !== location.pathname) return;
        const now = document.activeElement;
        if (now && now !== document.body) return;
        const wanted = prefer?.();
        if (wanted === false) return;

        const place = left.places.find((p) => p.parent.isConnected);
        const before = place?.before.find(
          (s) => s.parentElement === place.parent,
        );
        // Someone who scrolled away during a slow retry stays where they are.
        const reveal = !!place && onScreen(place.parent, before);
        const take = (el: HTMLElement) => {
          if (!canFocus(el)) return false;
          el.focus({ preventScroll: true });
          if (document.activeElement === now) return false;
          ignoreHeldEnter();
          if (reveal && !inPinnedSight(el))
            el.scrollIntoView({ block: "nearest" });
          return true;
        };
        if ((wanted && take(wanted)) || !place) return;
        // Nothing that stood there stands there still: another view came,
        // and where focus goes in it is not this control's to say.
        if (
          !before &&
          (place.before.length > 0 || place.parent.matches("body,main"))
        )
          return;
        for (const el of successors(place.parent, before)) if (take(el)) return;
      });
    };
  };
}
