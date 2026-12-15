import type { KbdKey, KbdPlatform } from "../kbd/index.js";

/** A modifier word as `aria-keyshortcuts` spells it. */
const cap = (word: string) => word[0]!.toUpperCase() + word.slice(1);

/** What `aria-keyshortcuts` calls each named key (the `KeyboardEvent.key` values). */
const ARIA_KEY: Readonly<Record<string, string>> = {
  command: cap("meta"),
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
 * the platform's command key plus S on Apple, the control key plus S elsewhere. A printable key is written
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
          ? cap("meta")
          : "Control"
        : (Object.hasOwn(ARIA_KEY, key) ? ARIA_KEY[key] : key),
    )
    .join("+");
}
