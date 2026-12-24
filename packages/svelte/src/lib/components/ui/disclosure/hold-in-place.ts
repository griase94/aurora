/**
 * Keeps an element where it stands on screen while something above it opens or
 * closes. The browser's own scroll anchoring pauses while a height is in
 * transition (and WebKit has none), so the scroll offset follows the element
 * frame by frame instead. Call it before the change.
 *
 * At the very start or end of the scroll range there is nothing left to give:
 * there the element moves by what is missing.
 */
export function holdInPlace(el: HTMLElement, moving: HTMLElement): void {
  const scroller = scrollerOf(el);
  const top = el.getBoundingClientRect().top;
  const person = new AbortController();
  let frames = 0;

  // One of the two moves the page, or the browser's anchoring adds to ours.
  const page = (scroller as HTMLElement).style;
  if (page.getPropertyValue("overflow-anchor") !== "none") {
    page.setProperty("overflow-anchor", "none");
    person.signal.addEventListener("abort", () =>
      page.removeProperty("overflow-anchor"),
    );
  }

  // The person scrolls or presses again: the page is theirs.
  for (const type of ["wheel", "touchmove", "pointerdown", "keydown"])
    window.addEventListener(type, () => person.abort(), {
      capture: true,
      passive: true,
      signal: person.signal,
    });

  function step() {
    if (person.signal.aborted) return;
    const off = el.isConnected ? el.getBoundingClientRect().top - top : 0;
    if (Math.abs(off) >= 0.5)
      scroller.scrollBy?.({ top: off, behavior: "instant" });
    frames += 1;
    if (el.isConnected && (frames < 3 || inTransition(moving)))
      requestAnimationFrame(step);
    else person.abort();
  }
  requestAnimationFrame(step);
}

/** Whether a transition runs in `root`, its generated boxes included. A spinner is an animation and does not count. */
function inTransition(root: HTMLElement): boolean {
  return (root.getAnimations?.({ subtree: true }) ?? []).some(
    (a) => "transitionProperty" in a && a.playState === "running",
  );
}

function scrollerOf(el: HTMLElement): Element {
  for (let box = el.parentElement; box; box = box.parentElement) {
    if (box === document.body || box === document.documentElement) break;
    if (
      box.scrollHeight > box.clientHeight &&
      /auto|scroll/.test(getComputedStyle(box).overflowY)
    )
      return box;
  }
  return document.scrollingElement ?? document.documentElement;
}
