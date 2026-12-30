/** Internal class helper: Tabs wears it, one set of classes per look; no entry exports it. */
import { cn } from "../../../utils.js";
import {
  OVERFLOW_FADE,
  SEGMENT_BASE,
  SEGMENT_CHIP_PLAIN,
  SEGMENT_CORNER,
  SEGMENT_INDICATOR,
  SEGMENT_OFF,
  SEGMENT_ON,
  SEGMENT_SIZE,
  SEGMENT_TRACK_GROUP,
  SEGMENT_TRACK_SHAPE,
  SEGMENT_TRACK_SURFACE,
} from "../segmented-control/segment-class.js";
import { OVERFLOW_FADE_RTL } from "../segmented-control/sliding-indicator.js";

export type TabsLook = "underline" | "soft" | "segmented";

/**
 * The strip reaches outside its frame, so what is seen first stands on the edge
 * of the title above it: the first LABEL (`underline`: one tab's padding), or
 * the first SHAPE (`soft`: the 4px a tab keeps around it). A filled area that
 * started left of the column would look out of line with everything under it.
 * Only at the start: at the end it would widen a page without a gutter. The
 * frame keeps its column, so a caller's margin, padding and width mean what
 * they say.
 */
const BLEED = { underline: "-ms-2", soft: "-ms-1", segmented: "" };
/** The frame's hairline. The strip lies over it (`-mb-px`), so the active rule covers it instead of standing on it. */
const LINE = "border-b border-(--au-edge-hairline)";

/**
 * The frame: what stays whole while the strip scrolls. `segmented`: the well
 * (edge, fill, radius), so a strip that overflows at 390 fades its segments
 * and keeps its own right edge. It grows round the segments; in a row scope it
 * is the row height border-box and the segments stretch into it. `plain`: its
 * chip keeps only the faint edge of its lift.
 */
export const frameClass = (
  look: TabsLook,
  line: boolean,
  hug: boolean,
  plain: boolean,
) =>
  look === "segmented"
    ? cn(
        SEGMENT_TRACK_SURFACE,
        SEGMENT_TRACK_SHAPE.md,
        "flex min-w-0 px-1",
        hug && "w-fit max-w-full",
        plain && SEGMENT_CHIP_PLAIN,
      )
    : cn("flex min-w-0", line && LINE);

/** The lane inside the frame: the strip, and the chevrons over its ends. */
export const laneClass = (look: TabsLook, line: boolean) =>
  cn(
    "relative flex min-w-0 flex-1",
    BLEED[look],
    look !== "segmented" && line && "-mb-px",
  );

/**
 * A scrolling strip fades the edge content hides behind (overflowFade).
 * Forced colours drop the fade: text stays full strength, and the chevron
 * says that there is more.
 */
const FADE = `${OVERFLOW_FADE} ${OVERFLOW_FADE_RTL} forced-colors:[mask-image:none]!`;

/**
 * The rule stands on the strip's edge. While its own tab holds the focus it
 * moves inside the ring, which would lie on it: the ring says where the focus
 * is, the rule which tab is open, and the two can differ: on a strip of links,
 * with manual activation, on a tab that is off.
 * The strip says it through a property: a `group-has-*` on the rule would be
 * checked again for everything in the strip.
 */
const RULE = "bottom-(--rule-lift,0px) h-0.5 rounded-full";
const RULE_LIFT =
  "has-[[data-active=true]:focus-visible]:[--rule-lift:0.25rem]";

const PAGE_STRIP = "group/track scroll-x-quiet relative isolate flex min-w-0";

export const stripClass = (look: TabsLook) =>
  look === "segmented"
    ? cn(
        SEGMENT_TRACK_GROUP,
        // -my-px lays the scroller over the frame's 1px border, so it is the
        // frame's full height and clips no segment's touch region on a
        // phone (the border would eat a pixel each side); py-[5px]
        // keeps the segments exactly where py-1 inside the border had them.
        // `overflow-y-hidden`: a segment's 44px touch region (hit-area) is
        // taller than the strip, and an overflow-x scroller would otherwise
        // scroll it vertically under touch.
        "scroll-x-quiet -my-px flex min-w-0 flex-1 gap-1 overflow-y-hidden overscroll-x-contain py-[5px]",
        FADE,
      )
    : cn(PAGE_STRIP, look === "soft" ? "gap-0" : ["gap-2", RULE_LIFT], FADE);

/**
 * What both page-section looks share of the travelling indicator: its place
 * from the inline start and its width, once the strip is measured. The
 * forced-colours form is important because the group variants outrank it;
 * there the active tab keeps its own mark.
 */
const INDICATOR =
  "pointer-events-none absolute hidden translate-x-(--ind-start) " +
  "transition-[translate,width] duration-(--dur-base) ease-(--ease-out-expo) motion-reduce:transition-none " +
  "group-data-[indicator=placing]/track:block group-data-[indicator=placing]/track:transition-none " +
  "group-data-[indicator=ready]/track:block forced-colors:hidden!";

/** `rule`: the fill of the underline. */
export function indicatorClass(look: TabsLook, rule: string): string {
  if (look === "segmented")
    // A chip that travels the strip takes the ladder's longer step.
    return cn(
      SEGMENT_INDICATOR,
      SEGMENT_CORNER.md,
      "duration-(--dur-base) ease-(--ease-out-expo)",
    );
  return look === "soft"
    ? cn(
        INDICATOR,
        "inset-y-1 start-1 -z-10 w-[calc(var(--ind-w)-0.5rem)] rounded-inner bg-(--au-selected-tint)",
      )
    : cn(
        INDICATOR,
        "start-2 w-[calc(var(--ind-w)-1rem)]",
        RULE,
        rule,
      );
}

/** The active tab's own mark: before the strip is measured, and in forced colours. */
export const markClass = (look: "underline" | "soft", rule: string) =>
  cn(
    "absolute group-data-[indicator]/track:opacity-0 forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:group-data-[indicator]/track:opacity-100",
    look === "soft"
      ? "inset-1 -z-10 rounded-inner bg-(--au-selected-tint)"
      : ["inset-x-2", RULE, rule],
  );

// `text-body`, the same type role as the segmented variant: one strip,
// one size, whichever anatomy (never a raw 14px text-sm here).
const PAGE_TAB =
  "relative inline-flex min-h-control-md shrink-0 items-center justify-center gap-1.5 whitespace-nowrap text-body " +
  "font-medium transition-[color,background-color,scale] duration-(--dur-fast) focus-visible:focus-ring-inset pointer-coarse:min-w-11";

/** A press answers on the tab itself: on touch there is no hover before it. */
const UNDERLINE_PRESS =
  "active:bg-[color-mix(in_oklab,currentColor_8%,transparent)] active:duration-(--dur-instant)";
/** Under the pointer an inactive tab shows where its rule would be. */
const UNDERLINE_OFF =
  "text-ink-500 hover:text-foreground " +
  "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--au-edge-hairline) after:opacity-0 " +
  "after:transition-opacity after:duration-(--dur-fast) hover:after:opacity-100";

/**
 * `soft`: every tab is a 4px margin around its shape, so the shapes keep
 * 4px of air to the strip and 8px between each other, and the tab's
 * focus ring (control corner) runs parallel to the shape (inner corner).
 * The label keeps 12px to both ends of the shape and stands in its middle;
 * after a count, which is smaller and lighter, 10px look the same.
 * Hover and press lay a neutral fill where the shape would be.
 */
const SOFT_OFF =
  "press-scale text-ink-500 hover:text-foreground " +
  "before:absolute before:inset-1 before:-z-10 before:rounded-inner before:bg-secondary before:opacity-0 " +
  "before:transition-opacity before:duration-(--dur-fast) hover:before:opacity-100 active:before:opacity-100";
const SOFT_ON =
  "font-semibold text-(--au-selected-text) forced-colors:forced-color-adjust-none forced-colors:text-[HighlightText]";

/** A tab that is off answers neither pointer nor press, with a reason or without. */
const DISABLED = "cursor-not-allowed text-ink-300";
/** Not on the active tab: grey on its Highlight fill could not be read. */
const DISABLED_FORCED = "forced-colors:text-[GrayText]";

export function tabClass(
  look: TabsLook,
  tab: {
    active: boolean;
    disabled: boolean;
    first: boolean;
    hug: boolean;
    counted: boolean;
  },
): string {
  const off = tab.disabled && [DISABLED, !tab.active && DISABLED_FORCED];
  if (look === "segmented")
    return cn(
      SEGMENT_BASE,
      SEGMENT_SIZE.md,
      // `flex-1` spreads the track evenly AS LONG AS the labels fit;
      // past that the TRACK scrolls (scroll-x-quiet + the edge fade),
      // never the page. `shrink-0` keeps a label whole.
      "shrink-0 transition-[color,background-color,box-shadow,scale]",
      tab.hug
        ? "in-data-[control-scope=row]:px-4"
        : "flex-1 px-2 in-data-[control-scope=row]:px-2",
      tab.active ? SEGMENT_ON : !tab.disabled && [SEGMENT_OFF, "press-scale"],
      off,
    );
  return cn(
    PAGE_TAB,
    look === "soft"
      ? [
          "rounded-control px-4",
          tab.counted && "pe-3.5",
          tab.active ? SOFT_ON : !tab.disabled && SOFT_OFF,
        ]
      : [
          "rounded-inner px-2",
          // A short first label keeps the title's edge in its 44px target.
          tab.first && "pointer-coarse:justify-start",
          !tab.disabled && UNDERLINE_PRESS,
          tab.active ? "text-foreground" : !tab.disabled && UNDERLINE_OFF,
        ],
    off,
  );
}

/**
 * A label longer than the strip can show between its two chevron runs ends
 * in an ellipsis instead of under a fade: the strip's width (the nearest
 * container's until it is measured) less both runs and their shortest
 * gradients (1.75rem + 0.5rem a side), so the active label always finds a
 * resting place clear of both.
 */
export const LABEL_CAP = "max-w-[calc(var(--tabs-w,100cqw)-4.5rem)]";

/**
 * The scroll chevron: a button over the fade's transparent run, and on it a
 * 24px round that lights up under the pointer.
 */
export const CHEVRON =
  "group/chevron absolute inset-y-0 z-10 grid w-7 place-items-center text-ink-500 " +
  "press-scale [--press-scale:0.96] transition-[color,scale] duration-(--dur-fast) hover:text-ink-900 forced-colors:text-[ButtonText]";

/** The row under the strip a reason stands in; only the bubble itself takes the pointer. */
export const REASON_ROW =
  "pointer-events-none absolute inset-x-0 top-full z-20 flex";
/**
 * Why a tab is off: the bubble the calendar shows for a day that is off. Its
 * invisible top edge bridges the gap to the tab, so the pointer can move onto
 * it; in the track the segments end 4px above the edge.
 */
export const reasonClass = (look: TabsLook) =>
  (look === "segmented" ? "before:h-2 " : "before:h-1 ") +
  "pointer-events-auto relative mt-1 w-max max-w-[min(100%,18rem)] shrink-0 rounded-inner bg-ink-900 px-2.5 py-1.5 " +
  "text-meta leading-snug font-semibold text-background shadow-elev-3 " +
  "before:absolute before:inset-x-0 before:bottom-full " +
  "forced-colors:border forced-colors:border-[CanvasText]";
