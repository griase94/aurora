/**
 * The box an OverlayScope measures: one ResizeObserver on the scope, read by
 * `overlayPresentation()` for every overlay opened inside it. Internal.
 */
import { getContext, hasContext, setContext } from "svelte";

/** Inline size under this many rem: compact (a dialog docks). */
export const COMPACT_REM = 40;
/** Block size under this many rem: short. */
export const SHORT_REM = 30;
/** Inline size under this many px: narrow, for the `narrow-viewport` sheet rule. */
export const NARROW_PX = 768;

/** The root font size in px, the rem the thresholds count in. */
export function rootRem(): number {
  if (typeof document === "undefined") return 16;
  const px = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(px) && px > 0 ? px : 16;
}

/** The measured box of one scope, reactive. */
export class ScopeBox {
  /** Inline size in px; `null` until the first measurement. */
  inline = $state<number | null>(null);
  /** Block size in px; `null` until the first measurement. */
  block = $state<number | null>(null);

  get compact(): boolean {
    return this.inline !== null && this.inline < COMPACT_REM * rootRem();
  }
  get short(): boolean {
    return this.block !== null && this.block < SHORT_REM * rootRem();
  }
  get narrow(): boolean {
    return this.inline !== null && this.inline < NARROW_PX;
  }

  /** Record a measurement (the scope's ResizeObserver calls this). */
  measure(inline: number, block: number): void {
    this.inline = inline;
    this.block = block;
  }

  /**
   * Observe `el` and keep the box current; returns the stop function.
   * Measures once at once, so a read right after mount is not stale.
   */
  observe(el: HTMLElement): () => void {
    const rect = el.getBoundingClientRect();
    this.measure(rect.width, rect.height);
    scopes.set(el, this);
    if (typeof ResizeObserver === "undefined")
      return () => {
        scopes.delete(el);
      };
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const size = e.borderBoxSize?.[0];
        if (size) this.measure(size.inlineSize, size.blockSize);
        else this.measure(e.contentRect.width, e.contentRect.height);
      }
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      scopes.delete(el);
    };
  }
}

const scopes = new WeakMap<Element, ScopeBox>();
const KEY = Symbol.for("aurora.overlay-scope");

/** The scope a node sits in, found through the DOM (a portalled surface). */
export function scopeOf(node: Element | null | undefined): ScopeBox | undefined {
  const el = node?.closest?.("[data-overlay-scope]");
  return el ? scopes.get(el) : undefined;
}

/** Provide the box to the scope's subtree. Call during component initialisation. */
export function setScopeBox(box: ScopeBox): void {
  setContext(KEY, box);
}

/** The nearest scope's box, or undefined. Call during component initialisation. */
export function getScopeBox(): ScopeBox | undefined {
  return hasContext(KEY) ? getContext<ScopeBox>(KEY) : undefined;
}
