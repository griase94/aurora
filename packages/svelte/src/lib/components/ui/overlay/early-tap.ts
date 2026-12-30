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
 * not handed over the press. A press from before the surface was there counts
 * for nothing: a page that was at work delivers it late, and it never meant
 * the surface.
 */

import { pressPath } from "./hide-outside.js";

type Layer = [layer: { opts: { ref: { current: HTMLElement | null } } }, behavior: { current: string }];

const listed = () => [...((globalThis as { bitsDismissableLayers?: Iterable<Layer> }).bitsDismissableLayers ?? [])];

/** The open surfaces that listen here, in the order they opened. */
const held: HTMLElement[] = [];

/** The surface that has only just opened: bits-ui does not know it yet, and it stands above all that it knows. */
function newest(): HTMLElement | undefined {
  const known = listed().map(([layer]) => layer.opts.ref.current);
  return held.findLast((node) => !known.includes(node));
}

/** Whether a press outside is `node`'s to answer: by bits-ui's own list of what is open. */
function answers(node: HTMLElement): boolean {
  const layers = listed();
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
   * A press is being handed over, here or by bits-ui. True for one to refuse:
   * it has had its answer, was made before the surface was there, or belongs
   * to another surface: one above that bits-ui does not know yet, or the
   * question that a quick tap beside this one has opened.
   */
  heard(): boolean;
}

/** One per surface. `press` gets the click of a press bits-ui did not hear. */
export function createEarlyTap(press: (click: PointerEvent) => void): EarlyTap {
  /** What a press beside the surface came down on, while its click is still to come. */
  let due: Node | null = null;
  /** The latest press is over for this surface: see `heard`. */
  let over = false;
  return {
    heard() {
      const was = over;
      over = true;
      due = null;
      return was;
    },
    hold(node) {
      const since = performance.now();
      let mine = false;
      over = false;
      held.push(node);
      // As it begins: the press itself may open or close a layer.
      const begin = (e: PointerEvent) => {
        due = null;
        const young = newest();
        mine = !(e.isTrusted && e.timeStamp < since) && (young ? young === node : answers(node));
        // Also one that another surface answers: bits-ui hands it over here
        // only as the click it still waits for from a tap beside this one.
        over = !mine;
      };
      // On the way back up, as bits-ui: a press that something kept to itself is not one beside.
      const down = (e: PointerEvent) => {
        due = mine && e.button === 0 && beside(node, e) ? (e.target as Node) : null;
      };
      const gone = () => {
        due = null;
      };
      // Last in line, after the listener bits-ui may have added in time.
      const click = (e: MouseEvent) => {
        if (!due || e.detail === 0) return;
        // As bits-ui: what the press itself took off the page is not beside.
        const there = due.isConnected;
        due = null;
        if (there && beside(node, e)) press(e as PointerEvent);
      };
      document.addEventListener("pointerdown", begin, true);
      document.addEventListener("pointerdown", down);
      document.addEventListener("pointercancel", gone, true);
      window.addEventListener("click", click);
      return () => {
        due = null;
        held.splice(held.lastIndexOf(node), 1);
        document.removeEventListener("pointerdown", begin, true);
        document.removeEventListener("pointerdown", down);
        document.removeEventListener("pointercancel", gone, true);
        window.removeEventListener("click", click);
      };
    },
  };
}
