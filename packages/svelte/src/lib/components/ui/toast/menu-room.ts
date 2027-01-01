/**
 * An account or actions menu opens at the top end of the window, where the
 * stack stands on a very wide one, and the toasts' layer is above it. While
 * such a menu is open the stack stands beside it.
 */
import { innerRoom, TOAST_EDGE, TOAST_WIDTH } from "./place.js";
import { TOAST_ROOM } from "./modal-room.js";

/** The gap between the stack and a menu beside it. */
const GAP = 16;

/** What an anchored surface (a menu, a popover, a list of options) is placed in, at the end of `body`. */
const ANCHORED = ":scope > [data-bits-floating-content-wrapper]";

/** Drawn over the page for a moment and not to be pressed, or mounted and not open. */
const PASSING = '[data-slot="tooltip-content"], [data-state="closed"]';
const inTheWay = (el: Element) =>
  !el.querySelector(`:scope > :is(${PASSING})`) && getComputedStyle(el).visibility !== "hidden";

/** Counted from the window's end edge, and from its top. */
export interface MenuBox {
  near: number;
  far: number;
  top: number;
  bottom: number;
}

/**
 * How far a stack that stands `start` in from the end edge has to move to pass
 * the open `menus`, or 0 when none is in its way or nothing fits beside them. A submenu that opens
 * towards the start takes it along.
 */
export function besideMenus(menus: MenuBox[], top: number, windowWidth: number, start = TOAST_EDGE): number {
  let end = 0;
  for (const menu of [...menus].sort((a, b) => a.near - b.near)) {
    const near = end || start;
    if (menu.top < top + TOAST_ROOM && menu.bottom > top && menu.near < near + TOAST_WIDTH && menu.far > near)
      end = Math.ceil(menu.far) + GAP;
  }
  return end + TOAST_WIDTH + GAP <= windowWidth ? end : 0;
}

/** Follows the menus over the page while toasts stand at the top end; returns the way to stop. */
export function followMenus(
  toaster: HTMLElement,
  dir: "ltr" | "rtl",
  start: number,
  onEnd: (end: number) => void,
): () => void {
  let watched: Element[] = [];
  const opened = new MutationObserver(measure);
  // A menu is drawn first and placed a moment later, by its style.
  const placed = new MutationObserver(measure);
  function measure() {
    const all = [...document.body.querySelectorAll(ANCHORED)];
    if (all.length !== watched.length || all.some((el, i) => el !== watched[i])) {
      placed.disconnect();
      for (const el of all) placed.observe(el, { attributes: true, attributeFilter: ["style", "data-state"], subtree: true });
      watched = all;
    }
    const width = innerRoom();
    const top = toaster.querySelector("[data-sonner-toaster]")?.getBoundingClientRect().top ?? TOAST_EDGE;
    const boxes = all
      .filter(inTheWay)
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width > 0)
      .map(({ left, right, top, bottom }) =>
        dir === "rtl" ? { near: left, far: right, top, bottom } : { near: width - right, far: width - left, top, bottom },
      );
    onEnd(besideMenus(boxes, top, width, start));
  }
  measure();
  opened.observe(document.body, { childList: true });
  window.addEventListener("resize", measure);
  return () => {
    opened.disconnect();
    placed.disconnect();
    window.removeEventListener("resize", measure);
  };
}
