/**
 * A press beside an open surface that bits-ui (2.18) does not hear.
 *
 * Right after the opening it hears none at all: it listens from a timer on,
 * and 20 ms later clears what it has noted of a press in between. A page that
 * was at work while the surface opened hands over such a press at once.
 *
 * A finger's tap closes the surface by its click, and bits-ui adds the
 * listener for that click from a timer that starts as the finger goes down.
 * While the page is at work the click comes first: nothing closes, and the
 * next click, wherever it lands, is taken for this one.
 *
 * This listens from the opening on and hands the click over where bits-ui has
 * not handed over the press.
 */

import { pressPath } from "./hide-outside.js";

type Layer = [layer: { opts: { ref: { current: HTMLElement | null } } }, behavior: { current: string }];

/** Whether a press outside is `node`'s to answer: by bits-ui's own list of what is open. */
function answers(node: HTMLElement): boolean {
  const { bitsDismissableLayers } = globalThis as { bitsDismissableLayers?: Iterable<Layer> };
  const layers = [...(bitsDismissableLayers ?? [])];
  // Not in the list yet: `node` has only just opened, above all the others.
  if (!layers.some(([layer]) => layer.opts.ref.current === node)) return true;
  const top = layers.findLast(([, { current }]) => current === "close" || current === "ignore") ?? layers[0];
  return top?.[0].opts.ref.current === node && /close$/.test(top[1].current);
}

/**
 * Whether the press is in the surface after all. Where a press beside it did
 * not close it, bits-ui still waits for a click and takes the next one, which
 * may be in the surface. Asked of the event's path: a control that a click
 * replaces is no longer in the surface by the time the document hears of it.
 */
export function pressInside(node: HTMLElement | null | undefined, event: Event): boolean {
  return !!node && pressPath(event).includes(node);
}

function beside(node: HTMLElement, event: MouseEvent): boolean {
  if (pressInside(node, event)) return false;
  const { clientX, clientY } = event;
  // A layer may lie over the surface without being in it.
  const { left, right, top, bottom } = node.getBoundingClientRect();
  return clientX < left || clientX > right || clientY < top || clientY > bottom;
}

export interface EarlyTap {
  /** Listen while the surface `node` is open; returns the release. */
  hold(node: HTMLElement): () => void;
  /**
   * A press is being handed over. True for one that has had its answer: the
   * click of a short mouse press comes before bits-ui's timer for it.
   */
  heard(): boolean;
}

/** One per surface. `press` gets the click bits-ui came too late for. */
export function createEarlyTap(press: (click: PointerEvent) => void): EarlyTap {
  /** A press began beside the surface, and its click is still to come. */
  let due = false;
  /** This one's click has been handed over here. */
  let answered = false;
  return {
    heard() {
      due = false;
      return answered;
    },
    hold(node) {
      let mine = false;
      answered = false;
      // As it begins: the press itself may open or close a layer.
      const begin = () => {
        due = answered = false;
        mine = answers(node);
      };
      // On the way back up, as bits-ui: a press that something kept to itself is not one beside.
      const down = (e: PointerEvent) => {
        due = mine && e.button === 0 && beside(node, e);
      };
      const gone = () => {
        due = false;
      };
      // Last in line, after the listener bits-ui may have added in time.
      const click = (e: MouseEvent) => {
        if (!due || e.detail === 0) return;
        due = false;
        if (!beside(node, e)) return;
        press(e as PointerEvent);
        answered = true;
      };
      document.addEventListener("pointerdown", begin, true);
      document.addEventListener("pointerdown", down);
      document.addEventListener("pointercancel", gone, true);
      window.addEventListener("click", click);
      return () => {
        due = false;
        document.removeEventListener("pointerdown", begin, true);
        document.removeEventListener("pointerdown", down);
        document.removeEventListener("pointercancel", gone, true);
        window.removeEventListener("click", click);
      };
    },
  };
}
