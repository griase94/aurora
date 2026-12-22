/** The Popover's own vocabulary, beside the overlay family's. */
import type { Snippet } from "svelte";
import type { HTMLAttributes } from "svelte/elements";
import type { WithElementRef } from "../../../utils.js";
import type { OverlayBackProps } from "../overlay/back.svelte.js";
import type {
  OverlayAlign,
  OverlayDismissDetails,
  OverlayInitialFocus,
  OverlaySide,
} from "../overlay/types.js";
import type { Density } from "../density/index.js";

/**
 * How the content shows: `auto` (a bottom sheet under a finger on a small
 * screen, anchored otherwise), or one of the two whatever the device.
 */
export type PopoverPresentation = "auto" | "anchored" | "sheet";

/** The anchored width: sm 16rem, md 18rem, lg 24rem. */
export type PopoverSize = "sm" | "md" | "lg";

/** The side of the anchor it opens on; `start` and `end` follow `dir`. */
export type PopoverSide = OverlaySide;

/**
 * The physical sides an older Popover took; they do not mirror.
 * @deprecated Use `start` or `end`.
 */
export type PopoverLegacySide = "left" | "right";

/** Something with a box to anchor to that is not an element (a text range, a pointer). */
export interface PopoverMeasurable {
  getBoundingClientRect(): DOMRect;
}

/** A handler typed for a press alone still fits. */
type OutsideHandler = {
  bivarianceHack(event: PointerEvent | FocusEvent): void;
}["bivarianceHack"];

/** What a press outside or Esc does; the `defer-` values leave it to the layer below. */
export type PopoverLayerBehavior =
  | "close"
  | "ignore"
  | "defer-otherwise-close"
  | "defer-otherwise-ignore";

/** Placement and layer settings of the anchored surface; the sheet ignores them. */
export interface PopoverAnchoredProps {
  /** Shift along the side from the `start` or `end` alignment, in px; default 0. */
  alignOffset?: number;
  /** Padding between an arrow and the surface's corners, in px; default 0. */
  arrowPadding?: number;
  /** Flip and shift to stay in view; default `true`. */
  avoidCollisions?: boolean;
  /** Elements it must stay inside, besides the viewport; default the OverlayScope it sits in. */
  collisionBoundary?: Element | null | (Element | null)[];
  /** Gap kept to the viewport's edges, in px; default 8. */
  collisionPadding?: number | Partial<Record<"top" | "right" | "bottom" | "left", number>>;
  /** `partial` lets go of the edge once the anchor has left, `always` holds on; default `partial`. */
  sticky?: "partial" | "always";
  /** Hide it while its anchor is scrolled out of view; default `true`. */
  hideWhenDetached?: boolean;
  /** `always` places it again on every frame, for an anchor that moves by itself; default `optimized`. */
  updatePositionStrategy?: "optimized" | "always";
  /** The CSS position it is placed with; default `absolute`. */
  strategy?: "absolute" | "fixed";
  /** Keep the page from scrolling while it is open; default `false`. */
  preventScroll?: boolean;
  /** Keep selecting text inside it from selecting the page; default `true`. */
  preventOverflowTextSelection?: boolean;
  /** Called each time it has been placed. */
  onPlaced?: () => void;
  /** Keep it mounted while closed (for a transition of your own in `child`); default `false`. */
  forceMount?: boolean;
  /**
   * `true` keeps Tab cycling inside; default `false`: Tab past the last
   * control closes it and moves on. A sheet always keeps Tab inside.
   */
  trapFocus?: boolean;
}

export type PopoverContentProps = WithElementRef<
  Omit<HTMLAttributes<HTMLDivElement>, "children" | "dir">,
  HTMLElement
> &
  PopoverAnchoredProps &
  OverlayBackProps & {
    /** What it holds: the parts, or any content. */
    children?: Snippet;
    /**
     * Render the anchored surface as your own element: `wrapperProps` on the
     * positioned box, `props` on the surface in it.
     */
    child?: Snippet<
      [{ props: Record<string, unknown>; wrapperProps: Record<string, unknown>; open: boolean }]
    >;
    /**
     * `auto` (default): a bottom sheet when the pointer is coarse and the
     * viewport (or OverlayScope) is small, else anchored; kiosk density stays
     * anchored. `anchored` and `sheet` force one.
     */
    presentation?: PopoverPresentation;
    /**
     * The side of the anchor; default `bottom`. `start` and `end` follow
     * `dir`; the deprecated `left` and `right` still place it physically
     * (warns in development).
     */
    side?: PopoverSide | PopoverLegacySide;
    /** Where it lines up along that side; default `start`. */
    align?: OverlayAlign;
    /** Gap to the anchor in px; default 4, or 8 with a Popover.Title. */
    sideOffset?: number;
    /** Anchored width: sm 16rem, md 18rem (default), lg 24rem. Exact: `--au-popover-width`. */
    size?: PopoverSize;
    /** At least as wide as the anchor (a field's picker); `size` is then the minimum. */
    matchTriggerWidth?: boolean;
    /** Anchor to this element instead of the trigger (a table cell). Focus returns to it when there is no trigger. */
    anchor?: HTMLElement | null;
    /** The density of this popover; absent, the surrounding scope's. */
    density?: Density;
    /** The writing direction; default the nearest `dir` around the anchor, else the Aurora context's. */
    dir?: "ltr" | "rtl";
    /** Where focus lands on open; default `auto` (anchored: the first control, else the surface). */
    initialFocus?: OverlayInitialFocus;
    /** Where focus returns on close; default the trigger, else the anchor. */
    returnFocus?: () => HTMLElement | null;
    /** The person dismissed it, and how; fires before `onOpenChange(false)`, once per open cycle. */
    onDismiss?: (details: OverlayDismissDetails) => void;
    /** Esc was pressed; `preventDefault()` keeps it open. */
    onEscapeKeydown?: (event: KeyboardEvent) => void;
    /** A press or a focus move landed outside; `preventDefault()` keeps it open. */
    onInteractOutside?: OutsideHandler;
    /** Focus moved outside the anchored surface; `onInteractOutside` hears it too. */
    onFocusOutside?: (event: FocusEvent) => void;
    /** Before focus moves in; `preventDefault()` leaves focus to you. Prefer `initialFocus`. */
    onOpenAutoFocus?: (event: Event) => void;
    /** Before focus returns; `preventDefault()` leaves focus to you. Prefer `returnFocus`. */
    onCloseAutoFocus?: (event: Event) => void;
    /** What a press outside does; default `close`. */
    interactOutsideBehavior?: PopoverLayerBehavior;
    /** What Esc does; default `close`. */
    escapeKeydownBehavior?: PopoverLayerBehavior;
    /** Portal target; default the overlay portal in effect. `null` renders in place. */
    portal?: HTMLElement | null;
    /**
     * Deprecated alias, still mapped: the element, selector or box to anchor to.
     * @deprecated Use `anchor`.
     */
    customAnchor?: string | HTMLElement | PopoverMeasurable | null;
    /**
     * Deprecated alias, still mapped: `{ to }` maps to `portal={to}`, `{ disabled: true }` to `portal={null}`.
     * @deprecated Use `portal`.
     */
    portalProps?: { to?: string | Element; disabled?: boolean };
  };
