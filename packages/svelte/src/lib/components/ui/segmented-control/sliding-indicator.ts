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
 * `tail` (a chip row): the part at an item's end that says nothing without
 * the words before it, a chip's count. An item cut at the START keeps only its
 * end, so under a plain fade a count can stand there without its label and
 * read as a wrong number. Where less than a word of the label is left, the
 * fade then takes the whole item down to the edge of its capsule. At the END
 * an item keeps its first words, and the plain fade shows them running out:
 * the cue that there is more; where only a tail has lost its last digits it goes
 * whole („1.2" of „1.204"), and one that is all there stays.
 * An item that ends inside the track is never faded over its words or its
 * count: what dissolves is what lies behind them. That is the part of the next
 * capsule that shows, from its leading edge to nothing at the track's edge,
 * growing into the plain fade. Shows less of it than a sliver, it is the end of the
 * whole item's own capsule, from its last text on, so the row never looks
 * complete. The lengths are written per check, from the items' own boxes.
 */
export interface OverflowFadeOptions {
  /** Selector of the part of an item that needs the rest of it. */
  tail?: string;
  /** Selector of the one child that holds the items, where the track does not hold them itself. Its end padding is clearance, not content; a negative margin of the same length keeps the clearance out of the track's own width. */
  line?: string;
}

/** The lengths below are for a 16px root; the mask is in rem and grows with it. */
const rem = () => (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
/** How much of a cut item's capsule stays when its words are gone: its edge. */
const PEEK_PX = 8;
/** The least of a capsule that is a cue: less of the next one does not show, and a cut one needs it behind its count. */
const SLIVER_PX = 4;
/** The ramp from opaque to gone, ending at the peek. */
const RAMP_PX = 10;
/** The plain fade (OVERFLOW_FADE): its transparent part, and the ramp before it. */
const HIDE_PX = 12;
const FADE_RAMP_PX = 28;
/** Label left of a cut item for its words to be read through the fade (its own length, 2.5rem). */
const WORD_PX = 40;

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
  const line = (options.line && track.querySelector<HTMLElement>(`:scope > ${options.line}`)) || track;
  const setEdge = (edge: "start" | "end", hide?: number, fade?: number) => {
    for (const [name, px] of [[`--hide-${edge}`, hide], [`--fade-${edge}`, fade]] as const)
      if (px === undefined) track.style.removeProperty(name);
      else track.style.setProperty(name, `${Math.round(px)}px`);
  };
  /** The last part of an item that shows: its count, or its label where it has none. */
  function lastPart(el: Element): Element {
    const inner = Array.from(el.children).findLast((part) => part.getBoundingClientRect().width);
    return inner ? lastPart(inner) : el;
  }
  type Edge = (el: Element) => { start: number; end: number };
  /** The padding of an item that is bare text (the reset): it paints nothing there. */
  const blank = (el: Element, side: "paddingInlineStart" | "paddingInlineEnd") =>
    el.children.length ? 0 : parseFloat(getComputedStyle(el)[side]) || 0;
  /** An item's capsule, which can be narrower than its touch target. */
  const capsule = (el: Element) => (el.children.length === 1 ? (el.firstElementChild ?? el) : el);
  const visibleStart = (el: Element, edge: Edge) => edge(capsule(el)).start + blank(el, "paddingInlineStart");
  const wordsEnd = (el: Element, edge: Edge) => edge(lastPart(el)).end - blank(el, "paddingInlineEnd");
  /** The fade at the end: over what lies behind the last whole item's words; over a cut item plain, or from its tail on where it would cut that. */
  function endEdge(tail: string) {
    const rtl = isRtl(track);
    const edge = (el: Element) => inlineEdges(el.getBoundingClientRect(), rtl);
    const end = edge(track).end;
    const items = Array.from(line.children).filter((el) => el.getBoundingClientRect().width);
    const cut = items.find((el) => edge(el).end > end + 0.5);
    // Nothing follows the last item: nothing to announce.
    if (!cut) return setEdge("end", 0, 0);
    const [sliver, plainHide, ramp] = [SLIVER_PX * rem(), HIDE_PX * rem(), FADE_RAMP_PX * rem()];
    const plain = plainHide + ramp;
    const room = end - visibleStart(cut, edge);
    const whole = items[items.indexOf(cut) - 1];
    if (whole && room < sliver) {
      // The next capsule does not show: the whole one dissolves behind its last text.
      return setEdge("end", Math.max(0, end - edge(capsule(whole)).end - 1), Math.floor(end - wordsEnd(whole, edge)));
    }
    const rest = cut.querySelector(tail);
    const count = rest?.getBoundingClientRect().width ? edge(rest) : undefined;
    // How far the plain fade has come in: with the part of the next capsule that shows,
    // and over a label with the part that is cut.
    let fade = Math.min(plain, room);
    if (count && count.start < end) {
      const behind = end - count.end;
      // All of the count is there, and enough of its capsule behind it to dissolve.
      if (behind >= sliver) return setEdge("end", 0, Math.floor(Math.min(behind, plain)));
    } else if (!count) {
      const behind = edge(cut).end - wordsEnd(cut, edge);
      fade = Math.min(fade, behind + edge(cut).end - end);
    }
    let hide = Math.max(0, Math.min(plainHide, fade - plainHide));
    if (count && count.start < end) {
      hide = Math.max(hide, end - count.start);
      fade = Math.min(room, hide + ramp);
    }
    if (hide === plainHide && fade === plain) setEdge("end");
    // Rounded down, so the leading edge keeps its full strength.
    else setEdge("end", hide, Math.floor(fade));
  }
  /** The fade at the start: none over a whole item, plain over words, all of an item that has only its tail left. */
  function startEdge(tail: string) {
    const rtl = isRtl(track);
    const edge = (el: Element) => inlineEdges(el.getBoundingClientRect(), rtl);
    const start = edge(track).start;
    const cut = Array.from(line.children).find((el) => {
      const r = edge(el);
      return r.end > r.start && r.start < start - 0.5 && r.end > start + 0.5;
    });
    if (!cut) return setEdge("start", 0, 0);
    const end = edge(cut).end;
    // A tail that is not shown has no box: the words run to the item's end.
    const rest = cut.querySelector(tail);
    const words = rest?.getBoundingClientRect().width ? edge(rest).start : end;
    if (words - start >= WORD_PX * rem()) return setEdge("start");
    const hide = Math.max(0, end - PEEK_PX * rem() - start);
    setEdge("start", hide, hide + RAMP_PX * rem());
  }
  function check() {
    const max = track.scrollWidth - track.clientWidth;
    // The clearance stands there because the row overflows: it is no reason to.
    // It reaches over the track's own end padding, which stands there anyway.
    const pad = (el: Element) => parseFloat(getComputedStyle(el).paddingInlineEnd) || 0;
    const clearance = line === track ? 0 : Math.max(0, pad(line) - pad(track));
    if (max - clearance <= 1) {
      track.removeAttribute("data-overflow");
      return;
    }
    const from = scrollFromStart(track);
    const atStart = from <= 1;
    const atEnd = from >= max - 1;
    const at = atStart ? "end" : atEnd ? "start" : "both";
    track.dataset.overflow = at;
    if (opts.tail && at !== "end") startEdge(opts.tail);
    if (opts.tail && at !== "start") endEdge(opts.tail);
  }
  // The track keeps its size while its content grows (a web font landing,
  // counts arriving): the children are watched too, or the fade never comes.
  const unwatch = [track, ...(line === track ? [] : [line])].map((el) => watchChildren(el, check));
  track.addEventListener("scroll", check, { passive: true });
  check();
  return {
    update(next: OverflowFadeOptions = {}) {
      opts = next;
      check();
    },
    destroy() {
      for (const stop of unwatch) stop();
      track.removeEventListener("scroll", check);
    },
  };
}
