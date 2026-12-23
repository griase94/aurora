/**
 * Shared bookkeeping of the app shell: who owns the published insets, whether
 * a field in main still holds the on-screen keyboard up, and whether that
 * keyboard is open.
 */

/**
 * The published insets and shell tokens, in px.
 *
 * `tabbar` and `fabOverhang` are the shell tokens other fixed chrome reads
 * (StickyActionBar): the bottom bar's height without the safe-area inset, and
 * how far its raised centre action stands above the bar. Both are 0 while the
 * bar is not shown (wider layouts, keyboard open) and the overhang is 0
 * without an action.
 */
export interface ShellInsets {
  top: number;
  bottom: number;
  start: number;
  tabbar?: number;
  fabOverhang?: number;
}

const PROPS = {
  top: "--au-app-shell-inset-top",
  bottom: "--au-app-shell-inset-bottom",
  start: "--au-app-shell-inset-start",
  tabbar: "--tabbar-h",
  fabOverhang: "--fab-overhang",
} as const;

/** One mounted shell's claim on the insets. */
export interface InsetClaim {
  /** Remember the shell's measured insets; written to `html` only while it is the latest mounted shell. */
  publish(insets: ShellInsets): void;
  /** The shell is gone: leave the stack. The new top rewrites its own values, or the properties are cleared. */
  release(): void;
}

/** The shells that are mounted, oldest first; the last one writes. */
const mounted: Array<{ insets: ShellInsets | null }> = [];

function write(root: HTMLElement, insets: ShellInsets | null) {
  for (const key of Object.keys(PROPS) as Array<keyof typeof PROPS>) {
    if (insets) root.style.setProperty(PROPS[key], `${insets[key] ?? 0}px`);
    else root.style.removeProperty(PROPS[key]);
  }
}

/** Join the stack of mounted shells. Only the latest one writes the properties. */
export function claimInsets(root: HTMLElement = document.documentElement): InsetClaim {
  const me: { insets: ShellInsets | null } = { insets: null };
  mounted.push(me);
  return {
    publish(insets) {
      me.insets = insets;
      if (mounted[mounted.length - 1] === me) write(root, insets);
    },
    release() {
      const at = mounted.indexOf(me);
      if (at < 0) return;
      const wasWriter = at === mounted.length - 1;
      mounted.splice(at, 1);
      if (wasWriter) write(root, mounted[mounted.length - 1]?.insets ?? null);
    },
  };
}

const EDITABLE =
  'input:not([type="checkbox"],[type="radio"],[type="button"],[type="submit"],[type="reset"],[type="range"],[type="color"],[type="file"]), textarea, [contenteditable]:not([contenteditable="false"])';

/** True for a field that raises an on-screen keyboard. */
export function editable(el: EventTarget | Element | null): el is HTMLElement {
  return el instanceof HTMLElement && el.matches(EDITABLE);
}

/**
 * Whether a field inside `main` still has focus. The shell hides its bottom
 * bar while this holds; recomputed on any focus change and on visibility, so
 * a field that vanished without a focusout cannot leave the bar hidden.
 */
export function keyboardHeld(active: Element | null, main: Element | null): boolean {
  return editable(active) && !!main?.contains(active);
}

/** A visual viewport shorter than the window by less than this is a browser bar, not a keyboard. */
const KEYBOARD_MIN_PX = 120;

/**
 * Whether the on-screen keyboard covers the window's end right now; null when
 * the page is zoomed (a zoom shrinks the visual viewport too) or the browser
 * does not say. The heights alone count: iOS pans the page under an open
 * keyboard, and `offsetTop` then comes near the keyboard's own height.
 */
export function keyboardOpen(vv: VisualViewport | null | undefined = window.visualViewport): boolean | null {
  if (!vv || vv.scale > 1.01) return null;
  return window.innerHeight - vv.height >KEYBOARD_MIN_PX;
}
