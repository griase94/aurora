/**
 * A finger's tap beside an open surface, when the page is busy.
 *
 * Such a tap closes the surface by its click. bits-ui (2.18) adds the listener
 * for that click from a timer that starts as the finger goes down. While the
 * page is at work the click comes first: nothing closes, and the next click,
 * wherever it lands, is taken for this one. This listens from the opening on
 * and hands the click over when bits-ui has not.
 */

import { pressPath } from "./hide-outside.js";

type Layer = [layer: { opts: { ref: { current: HTMLElement | null } } }, behavior: { current: string }];

/** Whether a press outside is `node`'s to answer: by bits-ui's own list of what is open. */
function answers(node: HTMLElement): boolean {
  const { bitsDismissableLayers } = globalThis as { bitsDismissableLayers?: Iterable<Layer> };
  const layers = [...(bitsDismissableLayers ?? [])];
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
  /** bits-ui has handed a press over itself. */
  heard(): void;
}

/** One per surface. `press` gets the click bits-ui came too late for. */
export function createEarlyTap(press: (click: PointerEvent) => void): EarlyTap {
  /** A finger went down beside the surface, and its click is still to come. */
  let due = false;
  return {
    heard() {
      due = false;
    },
    hold(node) {
      let mine = false;
      // As it begins: the press itself may open or close a layer.
      const begin = () => {
        due = false;
        mine = answers(node);
      };
      // On the way back up, as bits-ui: a press that something kept to itself is not one beside.
      const down = (e: PointerEvent) => {
        due = mine && e.pointerType === "touch" && beside(node, e);
      };
      const gone = () => {
        due = false;
      };
      // Last in line, after the listener bits-ui may have added in time.
      const click = (e: MouseEvent) => {
        if (!due || e.detail === 0) return;
        due = false;
        if (beside(node, e)) press(e as PointerEvent);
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
