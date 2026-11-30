/**
 * The numbered pin an Anatomy and a Stage overlay draw on a part.
 *
 * An ink tag, not a pink disc: the product's own count badges are pink
 * discs with a white numeral (ListHead's actions badge read as a stray pin
 * 3), and in forced colours both became the same outlined
 * circle. The tag differs from every component part in colour AND shape, so
 * it still reads as an annotation where forced colours erase the colour.
 * `ring-card`: a 2px ring in the card colour, so the tag stands off any part
 * it lands on (the duo gradient, an ink fill).
 * `outline-transparent`: invisible on screen; forced colours paint it in
 * CanvasText, which keeps a tag that the forced Canvas fill would erase.
 */
export const PIN_LOOK =
  "bg-ink-900 text-card text-micro ring-card rounded-inner font-semibold tabular-nums ring-2 outline-1 outline-transparent";

export const PIN_CLASS = `${PIN_LOOK} flex size-5 items-center justify-center`;

/** A legend badge for a part with no pin here. */
export const PIN_ABSENT_CLASS =
  "text-micro text-ink-500 border-ink-300 rounded-inner flex size-5 items-center justify-center border border-dashed font-semibold tabular-nums";

/** Two pins closer than this on both axes would overlap. */
const PIN_GAP = 24;

/** Half the tag (10px) plus its 2px ring. */
export const PIN_REACH = 12;

/**
 * A part smaller than this on either axis is covered by a pin centred on its
 * edge: a 20px tag on a 16px chevron, an 8px dot or a 12px glyph hid 50 to
 * 100% of what it named (13 anatomies).
 */
export const SMALL_PART = 32;

/**
 * A part whose text's line box starts closer than this to its top edge
 * would have its words under a pin centred on that edge (the tag reaches
 * 10px down; a line box starts a few pixels above its glyphs).
 */
const TEXT_CLEARANCE = 10;

export interface PinAnchor {
  n: number;
  x: number;
  y: number;
}

/** What anchorFor needs to know about a part, in the host's coordinates. */
export interface PartGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  /** A run of words rather than a box: no fill, no edge, text of its own. */
  textLike: boolean;
  /**
   * The first line of a text part's words: a right-aligned sentence starts
   * far right of its element box.
   */
  firstLine?: {
    left: number;
    top: number;
    height: number;
    width?: number;
  } | null;
  /** Top of the highest text the part holds, its own or a child's. */
  textTop?: number | null;
  /** The part holds another listed part (a hull, a group, a row). */
  container: boolean;
  /** The part paints nothing of its own (no fill, edge or shadow). */
  unpainted: boolean;
}

/**
 * Where a pin goes on a part.
 *
 * Only a large painted box keeps its pin centred on its top edge (a button,
 * a field, a card), and only while its text starts below the tag. A run of
 * text takes the pin in the margin beside its first line, the way a
 * drawing's callout sits beside what it names: above the line it
 * reached into the line before it and onto the first letter (ErrorScreen's
 * eyebrow, heading and hint). Without a margin it goes above the line.
 * Every other part takes the pin OUTSIDE its top-left corner:
 *  - a small part (a chevron, a dot, a glyph, a connector), which a tag
 *    centred on its edge covered;
 *  - a part that paints nothing (a fieldset, a strip), whose centred pin
 *    floated in empty space;
 *  - a hull that paints nothing (a strip, a screen), so its pin marks the
 *    corner instead of landing on its children's words; a painted hull (a
 *    card, a bar) takes its pin on its own top-left corner;
 *  - a box whose text starts right under its top edge (a badge, a chip).
 * The x is clamped so the tag stays inside the host: a part on the host's
 * left edge put its tag 2px from the screen edge at 390.
 */
export function anchorFor(part: PartGeometry): { x: number; y: number } {
  return candidatesFor(part)[0]!;
}

/** Where a pin may go on a part, best first (anchorFor is the first). */
export function candidatesFor(part: PartGeometry): { x: number; y: number }[] {
  const clamp = (x: number) => Math.max(PIN_REACH, x);
  const along = (x: number, y: number) =>
    [0, 1, 2, 3].map((k) => ({ x: clamp(x) + k * (PIN_GAP + 2), y }));
  const right = part.left + part.width;
  if (part.textLike) {
    const line: { left: number; top: number; height: number; width?: number } =
      part.firstLine ?? {
        left: part.left,
        top: part.top,
        height: Math.min(part.height, 20),
      };
    // The tag's right edge, ring included, 4px before the first letter.
    const beside = line.left - 4 - PIN_REACH;
    const mid = line.top + line.height / 2;
    const around = [
      ...along(line.left - 4, line.top - PIN_REACH),
      // After the line's last letter (SaldoVerlauf's hero figure sits
      // between its eyebrow and its date, with room only to its right).
      ...(line.width != null
        ? along(line.left + line.width + 4 + PIN_REACH, mid)
        : []),
      ...along(part.left - 4, part.top + part.height + PIN_REACH),
    ];
    return beside >= PIN_REACH ? [{ x: beside, y: mid }, ...around] : around;
  }
  const small = part.width < SMALL_PART || part.height < SMALL_PART;
  const textUnderPin =
    part.textTop != null && part.textTop - part.top < TEXT_CLEARANCE;
  const bottom = part.top + part.height;
  const outside = [
    ...along(part.left - 4, part.top - PIN_REACH),
    // Under the part, for one whose top edge is taken (StatCardStrip's
    // summary sits right under the meter).
    ...along(part.left - 4, bottom + PIN_REACH),
    // Beside it, for one in a row of neighbours (a chip's glyph).
    { x: right + 4 + PIN_REACH, y: part.top + part.height / 2 },
    { x: part.left - 4 - PIN_REACH, y: part.top + part.height / 2 },
  ].filter((c) => c.x >= PIN_REACH);
  // An unpainted block of words (StatCard's value: a figure and its cents
  // in spans) takes the margin beside its first line first, like a text
  // run: above it the tag climbed past the label to the card's top edge,
  // 70 px off what it named.
  if (part.unpainted && !small && part.firstLine) {
    const beside = part.firstLine.left - 4 - PIN_REACH;
    if (beside >= PIN_REACH)
      return [
        { x: beside, y: part.firstLine.top + part.firstLine.height / 2 },
        ...outside,
      ];
  }
  if (small || part.unpainted || textUnderPin) return outside;
  // A large painted hull (a card, a bar) marks its own corner: its padding
  // keeps the tag off its children, and outside it the tag landed on the
  // line above (OptionGrid's question) or read as the next card's.
  if (part.container)
    return [
      { x: clamp(part.left), y: Math.max(-PIN_REACH, part.top) },
      ...outside,
    ];
  return [{ x: clamp(part.left + part.width / 2), y: part.top }, ...outside];
}

/** A box in the host's coordinates. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The 20px tag at an anchor (its ring left out: it may touch a line). */
function tagAt(c: { x: number; y: number }): Rect {
  const half = PIN_REACH - 2;
  return {
    left: c.x - half,
    top: c.y - half,
    right: c.x + half,
    bottom: c.y + half,
  };
}

function hits(a: Rect, b: Rect): boolean {
  // 1px of slack: a tag that touches a line box is not on it.
  return (
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
  );
}

/**
 * Places every pin, in reading order. Each takes its first candidate that
 * stays inside the host and clears the pins already placed, every line of
 * text in the specimen and every small part (a meter, a dot, a chevron).
 * Failing that, the first that clears the pins and its own part's words;
 * failing that, its first candidate, pushed sideways off the other pins,
 * to the right if the tag stays inside the host, else to the left.
 * Round 3 pushed every collision sideways, which moved a pin onto the words
 * beside it (MultiselectChip's "Zweckbetrieb", StatCard's label) and onto
 * StatCardStrip's meter.
 */
/** Pins closer than this in height are drawn on one line. */
const PIN_ROW_SNAP = 3;

export function placePins<
  T extends {
    n: number;
    candidates: { x: number; y: number }[];
    ownText: Rect[];
  },
>(
  items: T[],
  obstacles: Rect[],
  bounds: { width: number; top?: number; bottom?: number },
): (Omit<T, "candidates" | "ownText"> & PinAnchor)[] {
  const placed: { x: number; y: number }[] = [];
  const out: (Omit<T, "candidates" | "ownText"> & PinAnchor)[] = [];
  const clear = (c: { x: number; y: number }) =>
    !placed.some(
      (p) => Math.abs(p.x - c.x) < PIN_GAP && Math.abs(p.y - c.y) < PIN_GAP,
    );
  // The region's padding holds a tag 12px above the host and none beside it;
  // a frame has no padding above or below it (`top`, `bottom`: a pin there
  // was cut by the frame's edge or drawn below it, Atlas r4).
  const inside = (c: { x: number; y: number }) =>
    c.x >= PIN_REACH &&
    c.x <= bounds.width - PIN_REACH &&
    c.y >= (bounds.top ?? -PIN_REACH) &&
    c.y <= (bounds.bottom ?? Infinity);
  // Last resort: the first candidate, pushed sideways off the other pins,
  // rightwards while that stays inside the host, else leftwards. Only when
  // neither fits does the tag leave the host (rightwards, as before).
  const nudge = (c: { x: number; y: number }) => {
    for (const step of [PIN_GAP + 2, -(PIN_GAP + 2)]) {
      const next = { ...c };
      while (!clear(next) && inside(next)) next.x += step;
      if (inside(next)) return next;
    }
    const next = { ...c };
    while (!clear(next)) next.x += PIN_GAP + 2;
    return next;
  };
  for (const item of [...items].sort((a, b) => a.n - b.n)) {
    const { candidates, ownText, ...rest } = item;
    const first = candidates[0]!;
    const pick =
      candidates.find(
        (c) =>
          inside(c) && clear(c) && !obstacles.some((t) => hits(tagAt(c), t)),
      ) ??
      candidates.find(
        (c) => inside(c) && clear(c) && !ownText.some((t) => hits(tagAt(c), t)),
      ) ??
      nudge(first);
    placed.push({ x: pick.x, y: pick.y });
    out.push({
      ...(rest as Omit<T, "candidates" | "ownText">),
      n: item.n,
      x: pick.x,
      y: pick.y,
    });
  }
  // Pins a few pixels apart in height read as a jitter, not as two rows:
  // they share the topmost one's line.
  for (const pin of out) {
    const row = out.filter((o) => Math.abs(o.y - pin.y) <= PIN_ROW_SNAP);
    pin.y = Math.min(...row.map((o) => o.y));
  }
  return out;
}

/**
 * Nudges pins that would overlap sideways, in reading order, so two parts
 * that share a corner (a hull and its first child) keep two readable pins.
 */
export function spreadPins<T extends PinAnchor>(pins: T[]): T[] {
  const placed: T[] = [];
  for (const pin of [...pins].sort((a, b) => a.n - b.n)) {
    const next = { ...pin };
    while (
      placed.some(
        (p) =>
          Math.abs(p.x - next.x) < PIN_GAP && Math.abs(p.y - next.y) < PIN_GAP,
      )
    ) {
      next.x += PIN_GAP + 2;
    }
    placed.push(next);
  }
  return placed;
}

/** The share of a part's box that a pin's 20px tag covers (ring excluded). */
export function coverage(
  pin: { x: number; y: number },
  part: { left: number; top: number; width: number; height: number },
): number {
  const half = PIN_REACH - 2;
  const ix =
    Math.min(pin.x + half, part.left + part.width) -
    Math.max(pin.x - half, part.left);
  const iy =
    Math.min(pin.y + half, part.top + part.height) -
    Math.max(pin.y - half, part.top);
  if (ix <= 0 || iy <= 0) return 0;
  return (ix * iy) / Math.max(1, part.width * part.height);
}
