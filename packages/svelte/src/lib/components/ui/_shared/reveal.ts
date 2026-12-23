/**
 * Scrolls `el` into the visible part of its own scroller and touches nothing
 * else: `scrollIntoView` would also move the page around a navigation. The
 * jump is instant, and `room` px stay free beside the edge it lands on.
 */
export function revealIn(scroller: HTMLElement, el: Element, axis: "x" | "y" = "y", room = 24): void {
  const box = scroller.getBoundingClientRect();
  const at = el.getBoundingClientRect();
  if (axis === "y") {
    if (scroller.scrollHeight <= scroller.clientHeight) return;
    if (at.top < box.top + room) scroller.scrollTop += at.top - box.top - room;
    else if (at.bottom > box.bottom - room) scroller.scrollTop += at.bottom - box.bottom + room;
  } else {
    if (scroller.scrollWidth <= scroller.clientWidth) return;
    if (at.left < box.left + room) scroller.scrollLeft += at.left - box.left - room;
    else if (at.right > box.right - room) scroller.scrollLeft += at.right - box.right + room;
  }
}
