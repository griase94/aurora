/**
 * The overlay family's one phone switch. Portalled overlays position against
 * the viewport, so their switch is a viewport query by nature; it is
 * computed here, once, and every surface stamps the result
 * (`data-presentation`, `data-short`) instead of carrying viewport classes
 * or a `matchMedia` of its own.
 */
import { getContext } from "svelte";
import { MediaQuery } from "svelte/reactivity";
import { useOverlayPolicy, SHEET_RULE, type OverlaySheetRule } from "./policy.js";
import { getScopeBox, scopeOf, type ScopeBox } from "./scope.svelte.js";

/** What `overlayPresentation()` answers. Every field is reactive. */
export interface OverlayPresentationState {
  /** Inline size under 40rem: a dialog docks at the bottom edge. */
  readonly compact: boolean;
  /** Block size under 30rem: a surface pins less chrome. */
  readonly short: boolean;
  /** The device's primary pointer is coarse (a finger). */
  readonly coarse: boolean;
  /** An anchored surface opens as a bottom sheet (per the sheet rule). */
  readonly sheet: boolean;
}

/** The three inputs and the 768px width the sheet rules read. */
export interface OverlayPresentationInputs {
  compact: boolean;
  short: boolean;
  coarse: boolean;
  /** Inline size under 768px (the `narrow-viewport` rule). */
  narrow: boolean;
}

/** Whether an anchored surface opens as a sheet under `rule`. */
export function sheetFor(rule: OverlaySheetRule, i: OverlayPresentationInputs): boolean {
  switch (rule) {
    case "never":
      return false;
    case "narrow-viewport":
      return i.narrow;
    case "touch-small":
      return i.coarse && (i.compact || i.short);
  }
}

const QUERIES = {
  compact: "(width < 40rem)",
  short: "(height < 30rem)",
  coarse: "(pointer: coarse)",
  narrow: "(width < 768px)",
} as const;
type QueryName = keyof typeof QUERIES;

// Created on first read in the browser only, so a server never touches
// matchMedia. One object per query for the whole document.
const media: Partial<Record<QueryName, MediaQuery>> = {};
function viewport(name: QueryName): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  let q = media[name];
  if (!q) {
    // kit-api-allow C-RESP-1: portalled overlays dock to the viewport
    q = new MediaQuery(QUERIES[name], false);
    media[name] = q;
  }
  return q.current;
}

/** Forget the cached queries (tests swap `matchMedia`). */
export function resetPresentationQueries(): void {
  for (const name of Object.keys(media) as QueryName[]) delete media[name];
}

/** Run `read` when called during component initialisation, else return undefined. */
function duringInit<T>(read: () => T): T | undefined {
  try {
    // getContext throws outside component initialisation.
    getContext(Symbol.for("aurora.overlay-probe"));
  } catch {
    return undefined;
  }
  return read();
}

type Target = HTMLElement | null | undefined | (() => HTMLElement | null | undefined);

/**
 * The presentation inputs for an overlay: the viewport's, or the
 * OverlayScope's box when `target` sits in one (or when called inside a
 * scope's subtree). `coarse` is always the device's. `sheet` follows the
 * sheet rule (`touch-small` by default). Reactive, client only: on the
 * server every field is false.
 *
 * Call during component initialisation to follow the nearest scope and the
 * policy override; elsewhere pass `target` and, if needed, `sheetRule`.
 */
export function overlayPresentation(
  target?: Target,
  options: { sheetRule?: OverlaySheetRule } = {},
): OverlayPresentationState {
  const near: ScopeBox | undefined = duringInit(getScopeBox);
  const rule = options.sheetRule ?? duringInit(useOverlayPolicy)?.sheetRule ?? SHEET_RULE;
  const box = (): ScopeBox | undefined => {
    const el = typeof target === "function" ? target() : target;
    return scopeOf(el) ?? near;
  };
  const read = (name: "compact" | "short" | "narrow"): boolean => {
    if (typeof window === "undefined") return false;
    const b = box();
    return b ? b[name] : viewport(name);
  };
  const state: OverlayPresentationState = {
    get compact() {
      return read("compact");
    },
    get short() {
      return read("short");
    },
    get coarse() {
      return viewport("coarse");
    },
    get sheet() {
      if (typeof window === "undefined") return false;
      return sheetFor(rule, {
        compact: read("compact"),
        short: read("short"),
        coarse: viewport("coarse"),
        narrow: read("narrow"),
      });
    },
  };
  return state;
}
