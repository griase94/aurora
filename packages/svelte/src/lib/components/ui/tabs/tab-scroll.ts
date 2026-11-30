/**
 * Where a scrolling tab strip comes to rest (rounds 1 to 3 each fixed one edge case and left another, „dge 4", „daten", an empty well).
 *
 * The strip's edges fade (OVERFLOW_FADE): the outer `hidden` px are fully
 * transparent, the rest of the fade a gradient, and an edge only fades while
 * content hides past it. Instead of pixel rules, every candidate scroll
 * position is scored on what a person would SEE there, by the label boxes
 * (the tab's text, inside its padding), and the cheapest position wins:
 *
 * - the active label is never faded: where it would reach into a gradient,
 *   that fade gets shorter (down to `hidden` + 8px) instead; a shortened
 *   fade costs a little, so a full one wins a tie;
 * - a leading label cut by the transparent edge, with part of it legible
 *   under the gradient, is the worst outcome (a half word: „daten");
 * - a trailing cut label is the conventional scroll cue, so it costs
 *   nothing, but only when at least CUE_MIN px of it (about three letters)
 *   show before the transparent edge: r4 found a 7px sliver of a „V" read
 *   as a stray „\", not as more content. Hidden content without such a cue
 *   costs a little, so a cue wins a tie. Where no position offers one, Tabs
 *   puts a chevron on that edge (edgeState says where); with `chevrons`
 *   (a fine pointer, which always gets them) a missing cue costs nothing;
 * - an empty stretch before the first visible label (a well) costs by its
 *   width past a normal gap;
 * - moving costs a little, so a strip does not jump on every change.
 *
 * Positions considered: both ends of the range, every position that puts
 * a label edge exactly on a transparent edge, every position that shows
 * exactly CUE_MIN of a trailing label, and the active label just inside
 * either shortest fade or centred between them. With no valid position (a
 * label wider than the strip) the strip shows the active label's start.
 *
 * Where every position cuts a leading label (a short range: the active tab
 * needs all of it), the cheapest still leaves a fragment under the gradient
 * („‹ en" beside the chevron at 390, polish pass). When that fragment is a
 * sliver (up to SLIVER_MAX), rest reports `clearStart`: the leading
 * transparent run widens over it, as long as the active label stays clear
 * of the gradient after it, and the edge counts as bare, so the chevron is
 * its cue. A wider fragment stays a cut label under the fade: clearing it
 * left an empty well before the first tab.
 */
export interface TabLabelBox {
  /** Left edge of the label's text, in scroll coordinates. */
  start: number;
  /** Right edge of the label's text. */
  end: number;
}

export interface RestInput {
  /**
   * Every overflowing edge carries a chevron (fine pointers), so a cut label
   * is not needed as a cue. Default false.
   */
  chevrons?: boolean;
  /** The strip's visible width (clientWidth). */
  width: number;
  /** scrollWidth − clientWidth. */
  max: number;
  /** The current scrollLeft. */
  current: number;
  labels: TabLabelBox[];
  active: number;
  /** Fully transparent outer part of each fade, px. */
  hidden: number;
  /** Whole fade at full length, px (transparent part included). */
  fade: number;
}

export interface Rest {
  /** The scrollLeft to rest at. */
  left: number;
  /** Length of the leading fade at rest, px (`fade` unless shortened). */
  fadeStart: number;
  /** Length of the trailing fade at rest, px. */
  fadeEnd: number;
  /**
   * The leading transparent run at rest when it must cover a cut label, px
   * from the strip's start edge (0: the plain `hidden`).
   */
  clearStart: number;
}

/** The shortest fade: the transparent part plus a short gradient. */
const MIN_GRADIENT = 8;
/** A stretch before the first label longer than this reads as a well. */
const WELL = 24;
/** A cut label is a cue once this much of it shows: about three letters. */
export const CUE_MIN = 24;
/**
 * A leading fragment up to this wide is a stray syllable („en“): the
 * transparent run widens over it. A wider one stays, a cut label under the
 * fade like the trailing cue: hiding it left an empty well up to a whole
 * label wide before the first tab (view-tabs overflow, 12 long view names).
 */
export const SLIVER_MAX = 48;

/** What a person sees at one edge of the strip. */
export type EdgeState =
  /** Nothing hides past this edge. */
  | "none"
  /** Content hides there, and a cut label of at least CUE_MIN px says so. */
  | "cue"
  /** Content hides there with no legible cue: the edge needs a chevron. */
  | "bare";

/** A label cut by the trailing transparent edge at `edge`, with CUE_MIN of it legible. */
function trailingCue(labels: TabLabelBox[], edge: number): boolean {
  return labels.some((l) => l.start <= edge - CUE_MIN && l.end > edge + 1);
}

/** A label cut by the leading transparent edge at `edge`, with CUE_MIN of it legible. */
function leadingCue(labels: TabLabelBox[], edge: number): boolean {
  return labels.some((l) => l.end >= edge + CUE_MIN && l.start < edge - 1);
}

/**
 * The state of both edges at scroll position `left` (Tabs reads it after a
 * placement and on every scroll, to decide where a chevron shows).
 */
export function edgeState(input: {
  width: number;
  max: number;
  left: number;
  labels: TabLabelBox[];
  hidden: number;
}): { start: EdgeState; end: EdgeState } {
  const { width, max, left, labels, hidden } = input;
  if (max <= 1) return { start: "none", end: "none" };
  const start: EdgeState =
    left <= 1 ? "none" : leadingCue(labels, left + hidden) ? "cue" : "bare";
  const end: EdgeState =
    left >= max - 1
      ? "none"
      : trailingCue(labels, left + width - hidden)
        ? "cue"
        : "bare";
  return { start, end };
}

export function restingScroll(input: RestInput): Rest {
  const { width, max, current, labels, active, hidden, fade } = input;
  const chevrons = input.chevrons ?? false;
  const target = labels[active];
  const whole = { left: 0, fadeStart: fade, fadeEnd: fade, clearStart: 0 };
  if (!target || max <= 1) return whole;
  const minFade = hidden + MIN_GRADIENT;

  const candidates = new Set<number>([0, Math.round(max)]);
  for (const l of labels) {
    for (const x of [
      l.start - hidden,
      l.end - hidden,
      l.end - (width - hidden),
      l.start - (width - hidden),
      // A trailing label that shows exactly a legible cue.
      l.start + CUE_MIN - (width - hidden),
    ])
      candidates.add(Math.round(Math.min(max, Math.max(0, x))));
  }
  // The active label between the two shortest fades: in a tight strip (a
  // label as wide as Tabs lets it be) these are its only resting
  // places, and none of the edges above lands on them.
  for (const x of [
    target.start - minFade,
    target.end - (width - minFade),
    // Centred between the shortest fades.
    (target.start + target.end - width) / 2,
  ])
    candidates.add(Math.round(Math.min(max, Math.max(0, x))));

  let best: Rest | null = null;
  let bestCost = Infinity;
  for (const left of [...candidates].sort((a, b) => a - b)) {
    const scored = score(left);
    if (scored && scored.cost < bestCost) {
      best = scored.rest;
      bestCost = scored.cost;
    }
  }
  if (best) return best;
  return {
    left: Math.round(Math.min(max, Math.max(0, target.start - fade))),
    fadeStart: fade,
    fadeEnd: fade,
    clearStart: 0,
  };

  function score(left: number): { rest: Rest; cost: number } | null {
    const fadesStart = left > 0.5;
    const fadesEnd = left < max - 0.5;
    // Each fade as long as it may be without reaching the active label.
    const fadeStart = fadesStart ? Math.min(fade, target!.start - left) : fade;
    const fadeEnd = fadesEnd
      ? Math.min(fade, left + width - target!.end)
      : fade;
    if (fadeStart < minFade || fadeEnd < minFade) return null;

    let cost = Math.abs(left - current) * 0.05;
    if (fadeStart < fade) cost += 20 + (fade - fadeStart);
    if (fadeEnd < fade) cost += 20 + (fade - fadeEnd);
    let clearStart = 0;
    if (fadesStart) {
      const edge = left + hidden;
      for (const l of labels) {
        if (l.start < edge - 1 && l.end > edge + 2) {
          cost += 1000 + (l.end - edge);
          if (l.end - edge <= SLIVER_MAX)
            clearStart = Math.max(clearStart, Math.ceil(l.end - left) + 1);
        }
      }
      // The fragment can only go transparent while the active label keeps
      // the shortest gradient's width clear after it.
      if (clearStart + MIN_GRADIENT > target!.start - left) clearStart = 0;
      const clearEdge = clearStart ? left + clearStart : edge;
      const first = labels.find((l) => l.end > clearEdge + 2);
      if (first && first.start - clearEdge > WELL)
        cost += (first.start - clearEdge - WELL) * 3;
    }
    if (fadesEnd && !chevrons && !trailingCue(labels, left + width - hidden))
      cost += 50;
    return { rest: { left, fadeStart, fadeEnd, clearStart }, cost };
  }
}
