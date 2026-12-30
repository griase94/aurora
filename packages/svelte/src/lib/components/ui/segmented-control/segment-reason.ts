/**
 * Internal to SegmentedControl: the bubble that shows why a segment is off.
 *
 * One bubble per control, in the top layer (`popover="manual"`), so no scroll
 * parent clips it and no two segments show one at once. It belongs to the
 * segment with the visible focus or a tap, else to the one under the mouse.
 * The reason itself is a hidden text in the segment, its description; this
 * only draws it.
 */
/** The least distance from the screen's side edges. */
const EDGE_PX = 8;
/** Of the empty padding above the words (SEGMENT_REASON_LAYER), what may leave the screen. */
const PADDING_PX = 8;

/**
 * Above the segment and in its middle; below without room above. It stays
 * within the track's sides while it fits between them, and on the screen always.
 */
export function placeReason(
  segment: Pick<DOMRect, "left" | "right" | "top" | "bottom">,
  bubble: Pick<DOMRect, "width" | "height">,
  track: Pick<DOMRect, "left" | "right">,
  viewWidth: number,
): { left: number; top: number } {
  const within = (left: number, from: number, to: number) =>
    Math.max(from, Math.min(left, to - bubble.width));
  const middle = (segment.left + segment.right - bubble.width) / 2;
  const fits = bubble.width <= track.right - track.left;
  const above = segment.top - bubble.height;
  return {
    left: within(
      fits ? within(middle, track.left, track.right) : middle,
      EDGE_PX,
      viewWidth - EDGE_PX,
    ),
    top: above >= -PADDING_PX ? above : segment.bottom,
  };
}

/**
 * Runs the bubble, a child of the track whose first element takes the words.
 * `refresh` after the items changed: it follows a changed reason and closes
 * without one.
 */
export function segmentReasons(bubble: HTMLElement) {
  const track = bubble.parentElement;
  const words = bubble.firstElementChild;
  const view = bubble.ownerDocument.defaultView;
  // Without popovers the reason is still the segment's description.
  if (!track || !words || !view || typeof bubble.showPopover !== "function")
    return { refresh() {}, destroy() {} };

  /** The segment the focus or a tap holds; it wins over the hovered one. */
  let held: HTMLElement | null = null;
  let hovered: HTMLElement | null = null;
  let shown: HTMLElement | null = null;
  /** Closed with Escape: quiet until the pointer or the focus went elsewhere. */
  let dismissed: HTMLElement | null = null;
  /** Shown since the last frame: a scroll now is the focus coming into view. */
  let fresh = false;

  const segmentAt = (e: Event) =>
    (e.target as Element).closest<HTMLButtonElement>("button");
  const inBubble = (e: Event) => bubble.contains(e.target as Node);
  const reasonOf = (segment: HTMLElement | null) =>
    (segment && track.contains(segment) && !segment.matches(":disabled")
      ? segment.querySelector('[data-slot="segment-reason"]')?.textContent
      : "") ?? "";

  /** The segment, when it has a reason to show. */
  function claim(segment: HTMLElement | null) {
    if (!segment || segment === dismissed) return null;
    dismissed = null;
    return reasonOf(segment) ? segment : null;
  }

  function place() {
    if (!shown) return;
    const { left, top } = placeReason(
      shown.getBoundingClientRect(),
      bubble.getBoundingClientRect(),
      track!.getBoundingClientRect(),
      bubble.ownerDocument.documentElement.clientWidth,
    );
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
  }

  function sync() {
    const next = [held, hovered].find(reasonOf) ?? null;
    if (!next) {
      if (shown) bubble.hidePopover();
      shown = null;
      return;
    }
    words!.textContent = reasonOf(next);
    if (!shown) bubble.showPopover();
    if (next !== shown) {
      fresh = true;
      view!.requestAnimationFrame(() => (fresh = false));
    }
    shown = next;
    place();
  }

  function close() {
    held = hovered = null;
    sync();
  }

  const listening = new AbortController();
  const { signal } = listening;
  const early = { signal, capture: true };

  track.addEventListener(
    "focusin",
    (e) => {
      const segment = segmentAt(e);
      held = segment?.matches(":focus-visible") ? claim(segment) : null;
      sync();
    },
    { signal },
  );
  track.addEventListener(
    "focusout",
    () => {
      held = dismissed = null;
      sync();
    },
    { signal },
  );
  track.addEventListener(
    "click",
    (e) => {
      // A mouse has shown it by hovering already.
      if (inBubble(e) || (e as PointerEvent).pointerType === "mouse") return;
      const segment = segmentAt(e);
      // First: Safari focuses no button on a tap, and the blur of another
      // segment would close what the tap opens.
      if (segment && reasonOf(segment)) segment.focus();
      held = claim(segment);
      sync();
    },
    { signal },
  );
  track.addEventListener(
    "pointerover",
    (e) => {
      if (e.pointerType === "touch") return;
      hovered = inBubble(e) ? shown : claim(segmentAt(e));
      sync();
    },
    { signal },
  );
  // Beside `pointerover`: a disabled neighbour may send none.
  track.addEventListener(
    "pointerout",
    (e) => {
      const to = e.relatedTarget as Node | null;
      if (to && (segmentAt(e)?.contains(to) || bubble.contains(to))) return;
      hovered = null;
      if (!to || !track.contains(to)) dismissed = null;
      sync();
    },
    { signal },
  );

  // The window's capture phase comes first: a dialog around the control stays
  // open on the Escape that closes the bubble.
  view.addEventListener(
    "keydown",
    (e) => {
      if (!shown || e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      dismissed = shown;
      close();
    },
    early,
  );
  view.addEventListener(
    "scroll",
    (e) => {
      if (e.target instanceof view.Element && !e.target.contains(track)) return;
      if (fresh) place();
      else close();
    },
    early,
  );
  view.addEventListener("resize", close, { signal });
  // On iOS a tap on the bare page leaves the focus where it is.
  view.addEventListener(
    "pointerdown",
    (e) => {
      if (shown && !track.contains(e.target as Node)) close();
    },
    early,
  );

  return {
    refresh() {
      if (shown) sync();
    },
    destroy() {
      close();
      listening.abort();
    },
  };
}
