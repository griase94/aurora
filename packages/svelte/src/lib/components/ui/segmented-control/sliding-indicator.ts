/** Whether `el` lays out right to left: its computed direction, so a `dir` on any ancestor counts. */
export const isRtl = (el: Element) => getComputedStyle(el).direction === "rtl";

/**
 * How far a strip is scrolled from its inline start, never negative. In RTL
 * `scrollLeft` starts at 0 and runs to minus the scroll range.
 */
export const scrollFromStart = (el: Element) =>
  isRtl(el) ? -el.scrollLeft : el.scrollLeft;

/** A box's inline edges on an axis that grows in the writing direction. */
export const inlineEdges = (box: DOMRect, rtl: boolean) =>
  rtl
    ? { start: -box.right, end: -box.left }
    : { start: box.left, end: box.right };

/**
 * Calls `onChange` when the track or one of its children changes size, and
 * when children are added, removed or reordered (new ones are watched too).
 * The indicator is left out: its size is what the measurement writes, and
 * watching it would loop the observer.
 */
function watchChildren(track: HTMLElement, onChange: () => void) {
  const ro =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onChange);
  const observe = () => {
    ro?.disconnect();
    ro?.observe(track);
    for (const child of Array.from(track.children))
      if (!(child as HTMLElement).dataset.slot?.endsWith("indicator"))
        ro?.observe(child);
  };
  observe();
  const mo = new MutationObserver(() => {
    observe();
    onChange();
  });
  mo.observe(track, { childList: true });
  return () => {
    ro?.disconnect();
    mo.disconnect();
  };
}

/**
 * slidingIndicator: the one authored motion of the selection family. The
 * selected chip of a SegmentedControl or a segmented Tabs track slides to its
 * new place instead of jumping.
 *
 * The track renders a single `[data-slot="segment-indicator"]` element and its
 * segments; this action measures the selected segment and writes its box as
 * custom properties on the track (`--ind-x`, `--ind-w`). The indicator
 * moves on `translate` (a transform, no layout) and takes the new width; a
 * width change on an absolutely positioned element reflows nothing around it.
 *
 * Until the first measurement the selected SEGMENT paints its own chip
 * (server render, no JS, a hidden tab); the track gets `data-indicator="ready"`
 * after it, and only then does the segment hand its chip to the indicator.
 * The first placement never animates (`data-indicator="placing"` for one
 * frame), so a page never opens with a chip sliding in from the left edge.
 *
 * A track that mounts hidden (ListHead's `max-md:hidden` wrapper, a closed
 * panel) measures 0x0. It stays unplaced until it has a size: the
 * ResizeObserver calls back when it appears, and the first real measurement
 * is again a `placing` one, so the chip never grows in from the corner.
 *
 * Reduced motion is CSS, not script: the indicator's transition is dropped
 * under `motion-reduce:` (an instant swap) and the segment ink keeps its
 * `--dur-fast` colour cross-fade.
 */
export interface SlidingIndicatorOptions {
  /** Selector of the selected segment inside the track. */
  selected: string;
  /** Anything that changes when the selection changes (the value). */
  key?: unknown;
}

export function slidingIndicator(
  track: HTMLElement,
  options: SlidingIndicatorOptions,
) {
  let opts = options;
  let frame = 0;

  function measure() {
    const el = track.querySelector<HTMLElement>(opts.selected);
    if (!el || track.offsetWidth === 0 || el.offsetWidth === 0) {
      cancelAnimationFrame(frame);
      track.removeAttribute("data-indicator");
      return;
    }
    // offsetLeft is relative to the offsetParent, which is the track itself
    // (it is `relative`), and it already includes the track's scroll content.
    track.style.setProperty("--ind-x", `${el.offsetLeft}px`);
    // The same place from the inline start (negative in RTL), for an indicator
    // that is positioned with `start-0`.
    const fromStart = isRtl(track)
      ? el.offsetLeft + el.offsetWidth - track.clientWidth
      : el.offsetLeft;
    track.style.setProperty("--ind-start", `${fromStart}px`);
    track.style.setProperty("--ind-y", `${el.offsetTop}px`);
    track.style.setProperty("--ind-w", `${el.offsetWidth}px`);
    track.style.setProperty("--ind-h", `${el.offsetHeight}px`);
    if (!track.dataset.indicator) {
      track.dataset.indicator = "placing";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        track.dataset.indicator = "ready";
      });
    }
  }

  const unwatch = watchChildren(track, measure);
  measure();

  return {
    update(next: SlidingIndicatorOptions) {
      opts = next;
      // The DOM of the new selection is patched before the action updates.
      measure();
    },
    destroy() {
      cancelAnimationFrame(frame);
      unwatch();
    },
  };
}

/**
 * overflowFade: a scrolling track says that it scrolls. Sets `data-overflow`
 * on the track to `start`, `end` or `both` (inline edges, so `start` is the
 * right one in RTL) while content hides past an edge; the track's CSS fades
 * that edge with a mask.
 *
 * `whole: true` (a chip row): the fade ends on a chip's boundary, never in
 * its words. An item cut by an edge shows only the first or last few pixels
 * of its capsule, the "more this way" cue, and none of its label or count.
 * The mask's `--fade-*` / `--hide-*` lengths are written per check, from the
 * items' own boxes.
 */
export interface OverflowFadeOptions {
  whole?: boolean;
}

/** How much of a cut item's capsule stays visible: its edge, never a glyph. */
const PEEK_PX = 8;
/** The ramp from opaque to gone, ending at the peek. */
const RAMP_PX = 10;

/**
 * OVERFLOW_FADE (segment-class.ts) for a right-to-left strip: a gradient has
 * no logical direction, so each of its three masks has a mirrored twin.
 */
export const OVERFLOW_FADE_RTL =
  "rtl:data-[overflow=end]:[mask-image:linear-gradient(to_left,black_calc(100%-var(--fade-end,2.5rem)),transparent_calc(100%-var(--hide-end,0.75rem)))] " +
  "rtl:data-[overflow=start]:[mask-image:linear-gradient(to_right,black_calc(100%-var(--fade-start,2.5rem)),transparent_calc(100%-var(--hide-start,0.75rem)))] " +
  "rtl:data-[overflow=both]:[mask-image:linear-gradient(to_left,transparent_var(--hide-start,0.75rem),black_var(--fade-start,2.5rem),black_calc(100%-var(--fade-end,2.5rem)),transparent_calc(100%-var(--hide-end,0.75rem)))]";

export function overflowFade(track: HTMLElement, options: OverflowFadeOptions = {}) {
  let opts = options;
  function wholeEdges(at: "start" | "end" | "both") {
    const rtl = isRtl(track);
    const box = inlineEdges(track.getBoundingClientRect(), rtl);
    const items = Array.from(track.children)
      .map((c) => c.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => inlineEdges(r, rtl));
    let hideEnd = 0;
    let hideStart = 0;
    if (at !== "start") {
      const cut = items.find((r) => r.end > box.end + 0.5);
      // Nothing of the next item shows: no fade over a whole one.
      if (cut && cut.start < box.end - 0.5) hideEnd = Math.max(0, box.end - (cut.start + PEEK_PX));
    }
    if (at !== "end") {
      const cut = [...items].reverse().find((r) => r.start < box.start - 0.5);
      if (cut && cut.end > box.start + 0.5) hideStart = Math.max(0, cut.end - PEEK_PX - box.start);
    }
    const set = (name: string, px: number) => track.style.setProperty(name, `${Math.round(px)}px`);
    set("--hide-end", hideEnd);
    set("--fade-end", hideEnd > 0 ? hideEnd + RAMP_PX : 0);
    set("--hide-start", hideStart);
    set("--fade-start", hideStart > 0 ? hideStart + RAMP_PX : 0);
  }
  function check() {
    const max = track.scrollWidth - track.clientWidth;
    if (max <= 1) {
      track.removeAttribute("data-overflow");
      return;
    }
    const from = scrollFromStart(track);
    const atStart = from <= 1;
    const atEnd = from >= max - 1;
    const at = atStart ? "end" : atEnd ? "start" : "both";
    track.dataset.overflow = at;
    if (opts.whole) wholeEdges(at);
  }
  // The track keeps its size while its content grows (a web font landing,
  // counts arriving): the children are watched too, or the fade never comes.
  const unwatch = watchChildren(track, check);
  track.addEventListener("scroll", check, { passive: true });
  check();
  return {
    update(next: OverflowFadeOptions = {}) {
      opts = next;
      check();
    },
    destroy() {
      unwatch();
      track.removeEventListener("scroll", check);
    },
  };
}
