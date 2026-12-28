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

/**
 * The rem of a media query, in px: the browser's initial font size, whatever
 * the page sets on its root. A scope counts its thresholds in it, so a preview
 * and the page (`(width < 40rem)`) switch at the same width.
 */
function mediaRem(): number {
  const probe = document.createElement("span");
  probe.style.cssText = "font:initial;display:none";
  document.documentElement.append(probe);
  const px = Number.parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  return Number.isFinite(px) && px > 0 ? px : 16;
}

/** The measured box of one scope, reactive. */
export class ScopeBox {
  /** Inline size in px; `null` until the first measurement. */
  inline = $state<number | null>(null);
  /** Block size in px; `null` until the first measurement. */
  block = $state<number | null>(null);
  #rem = $state(16);
  #cut: boolean;

  /** `cut`: a cut-out of a page (`frameCutsHeight()`), never short. */
  constructor(cut = false) {
    this.#cut = cut;
  }

  get compact(): boolean {
    return this.inline !== null && this.inline < COMPACT_REM * this.#rem;
  }
  get short(): boolean {
    return !this.#cut && this.block !== null && this.block < SHORT_REM * this.#rem;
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
    this.#rem = mediaRem();
    const rect = el.getBoundingClientRect();
    this.measure(rect.width, rect.height);
    scopes.set(el, this);
    if (typeof ResizeObserver === "undefined")
      return () => {
        scopes.delete(el);
      };
    const ro = new ResizeObserver((entries) => {
      // The person may have changed the browser's text size meanwhile.
      this.#rem = mediaRem();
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

const locks = new WeakMap<Element, number>();

/**
 * Lock the scroll of the OverlayScope `el` while a modal is open in it
 * (`data-overlay-locked`, counted, so nested modals release in turn).
 * Returns the release function, safe to call twice.
 */
export function lockScopeScroll(el: HTMLElement): () => void {
  locks.set(el, (locks.get(el) ?? 0) + 1);
  el.setAttribute("data-overlay-locked", "");
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const n = (locks.get(el) ?? 1) - 1;
    if (n > 0) locks.set(el, n);
    else {
      locks.delete(el);
      el.removeAttribute("data-overlay-locked");
    }
  };
}
