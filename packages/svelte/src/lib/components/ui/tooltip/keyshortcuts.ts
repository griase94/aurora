import type { KbdKey, KbdPlatform } from "../kbd/index.js";

/** What `aria-keyshortcuts` calls each named key (the `KeyboardEvent.key` values). */
const ARIA_KEY: Readonly<Record<string, string>> = {
  command: "Meta",
  control: "Control",
  shift: "Shift",
  alt: "Alt",
  option: "Alt",
  enter: "Enter",
  escape: "Escape",
  tab: "Tab",
  backspace: "Backspace",
  delete: "Delete",
  space: "Space",
  arrowUp: "ArrowUp",
  arrowDown: "ArrowDown",
  arrowLeft: "ArrowLeft",
  arrowRight: "ArrowRight",
  pageUp: "PageUp",
  pageDown: "PageDown",
  home: "Home",
  end: "End",
};

/**
 * One combination as an `aria-keyshortcuts` value: `["mod", "S"]` is
 * `Meta+S` on Apple and `Control+S` elsewhere. A printable key is written
 * as given.
 */
export function keyShortcuts(
  keys: readonly KbdKey[],
  platform: KbdPlatform,
): string {
  return keys
    .map((key) =>
      key === "mod"
        ? platform === "apple"
          ? "Meta"
          : "Control"
        : (Object.hasOwn(ARIA_KEY, key) ? ARIA_KEY[key] : key),
    )
    .join("+");
}
