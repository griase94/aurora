/**
 * Where the stack stands while a modal surface is open: never over the way
 * out of it. A dialog docked at the bottom edge, or a sheet, keeps its act
 * exactly where a toast would land.
 */
import { topModal, watchModals } from "../overlay/modal-stack.js";
import { TOAST_WIDTH } from "./place.js";

/** What the stack leaves free at the window's edges, in px. */
export interface ModalRoom {
  /** From the bottom edge: the docked surface, or only its footer. */
  bottom: number;
  /** From the end edge: a sheet at that side. */
  end: number;
}

/** Where the stack would stand on its own. */
export interface StackPlace {
  /** Full width at the bottom (a compact box). */
  compact: boolean;
  /** At the inline end, not in the middle. */
  end: boolean;
  /** At the top edge: nothing docked at the bottom is in its way. */
  top: boolean;
  /** How far it stands in from the end edge. */
  inset: number;
}

/**
 * A toast of two lines and an action, and the gaps around it. A docked
 * surface that leaves less than this above it has the stack above its footer
 * instead.
 */
export const TOAST_ROOM = 136;
/** The gap between the stack and a sheet beside it. */
const GAP = 16;

const FOOTER = '[data-slot="dialog-footer"], [data-slot="sheet-footer"]';

/** The edge a surface is attached to; null where it floats. */
function edgeOf(surface: HTMLElement): "bottom" | "start" | "end" | "all" | null {
  const { slot, side, presentation } = surface.dataset;
  if (slot === "sheet-content") return side === "start" || side === "end" || side === "bottom" ? side : null;
  if (presentation === "docked") return "bottom";
  return presentation === "fullscreen" ? "all" : null;
}

/**
 * The room to leave for `surface`, or null when it is not in the stack's way.
 * Read from the layout boxes, which an arrival's transform does not move.
 */
export function roomOver(
  surface: HTMLElement,
  place: StackPlace,
  frame: { width: number; height: number },
): ModalRoom | null {
  const edge = edgeOf(surface);
  if (!edge) return null;
  const width = surface.offsetWidth;
  const height = surface.offsetHeight;
  const footer = surface.querySelector<HTMLElement>(FOOTER)?.offsetHeight ?? 0;
  const aboveFooter = place.top ? null : { bottom: footer, end: 0 };

  if (place.compact) {
    if (edge === "bottom" && frame.height - height >= TOAST_ROOM) return { bottom: height, end: 0 };
    return aboveFooter;
  }
  // The stack's near and far side, counted from the end edge.
  const near = place.end ? place.inset : (frame.width - TOAST_WIDTH) / 2;
  const far = near + TOAST_WIDTH;
  if (edge === "end") {
    if (width <= near) return null;
    const beside = width + GAP;
    if (place.end && beside + TOAST_WIDTH + GAP <= frame.width) return { bottom: 0, end: beside };
    return aboveFooter;
  }
  if (edge === "start") return frame.width - width >= far ? null : aboveFooter;
  if (edge === "all") return aboveFooter;
  if (place.top || (frame.width + width) / 2 <= near) return null;
  return frame.height - height >= TOAST_ROOM ? { bottom: height, end: 0 } : aboveFooter;
}

/**
 * Follows the open modal while toasts show: calls back at once, when a
 * surface opens, closes or changes size, and with the window. Returns the way
 * to stop.
 */
export function followModal(place: StackPlace, onRoom: (room: ModalRoom | null) => void): () => void {
  let watched: HTMLElement | null = null;
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
  function measure() {
    const top = topModal();
    // A preview in a frame of its own covers nothing of the page.
    const surface = top?.closest("[data-overlay-scope]") ? null : top;
    if (surface !== watched) {
      sizes?.disconnect();
      if (surface) sizes?.observe(surface);
      watched = surface;
    }
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    onRoom(surface ? roomOver(surface, place, { width, height }) : null);
  }
  measure();
  const stop = watchModals(measure);
  window.addEventListener("resize", measure);
  return () => {
    stop();
    sizes?.disconnect();
    window.removeEventListener("resize", measure);
  };
}
