/**
 * Where the stack stands while a modal surface is open: never over the way
 * out of it. A dialog docked at the bottom edge, or a sheet, keeps its act
 * exactly where a toast would land.
 */
import { openModals, watchModals } from "../overlay/modal-stack.js";
import { TOAST_WIDTH } from "./place.js";

/** What the stack leaves free at the window's edges, in px. */
export interface ModalRoom {
  /** From the bottom edge: the docked surface, or only its footer. */
  bottom: number;
  /** From the end edge: a sheet at that side. */
  end: number;
  /** The surface reaches under a stack at the top edge, where its close button is. */
  topTaken?: boolean;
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

/** The open surface that shuts the page out, the top one; a preview in an OverlayScope covers nothing of the page. */
export function pageModal(): HTMLElement | null {
  return openModals().filter((surface) => !surface.closest("[data-overlay-scope]")).at(-1) ?? null;
}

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
  const aboveFooter = { bottom: footer, end: 0, ...(place.top ? { topTaken: true } : {}) };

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
  // A bottom sheet stands in the middle: the stack may pass it on either side.
  const beside = (frame.width - width) / 2;
  if (place.top || far <= beside || near >= frame.width - beside) return null;
  return frame.height - height >= TOAST_ROOM ? { bottom: height, end: 0 } : aboveFooter;
}

/**
 * Follows the open modal while toasts show: calls back at once, when a
 * surface opens, closes or changes size, and with the window and the
 * on-screen keyboard. Returns the way to stop.
 */
export function followModal(
  toaster: HTMLElement,
  place: StackPlace,
  onRoom: (room: ModalRoom | null) => void,
): () => void {
  let watched: HTMLElement[] = [];
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
  function measure() {
    const surface = pageModal();
    const footer = surface?.querySelector<HTMLElement>(FOOTER);
    const parts = [surface, footer].filter((part) => !!part);
    if (parts.length !== watched.length || parts.some((part, i) => part !== watched[i])) {
      sizes?.disconnect();
      for (const part of parts) sizes?.observe(part);
      watched = parts;
    }
    const { clientWidth: width, clientHeight } = document.documentElement;
    // The stack and a docked surface both stand on the keyboard, which leaves the layout viewport as tall as it was.
    const keyboard = parseFloat(getComputedStyle(toaster).getPropertyValue("--_au-toast-kb")) || 0;
    onRoom(surface ? roomOver(surface, place, { width, height: clientHeight - keyboard }) : null);
  }
  measure();
  const stop = watchModals(measure);
  const viewport = window.visualViewport;
  window.addEventListener("resize", measure);
  viewport?.addEventListener("resize", measure);
  return () => {
    stop();
    sizes?.disconnect();
    window.removeEventListener("resize", measure);
    viewport?.removeEventListener("resize", measure);
  };
}
