/**
 * Specimen stills (specimen pages only): a smart field inside a
 * `SmartStill` behaves as focused without holding the document's focus, and
 * can freeze its timing and motion, so a page can show several moments of
 * the field at once (the ring at 50 %, the ghost, the refused glyph mid-pop,
 * the chip) as plain renders. Docs pages never run play functions; this is
 * how they show what a field does while someone types.
 *
 * Never used by app code: a field outside a SmartStill reads no context and
 * behaves exactly as before.
 */
import { getContext, hasContext, setContext } from "svelte";

export interface SmartStillState {
  /** The field behaves as focused (timing, ghost, line); turning it off is a leave. */
  focused: boolean;
  /**
   * Timing and motion stand still: the typing pause never ends, the refused
   * glyph stays in its pop, the refusal line stays. Off: the field runs its
   * real timing (a problem at rest, a bloom) and the still settles there.
   */
  frozen: boolean;
}

// Symbol.for: one key per realm, so a second copy of this module (a vendored
// one in a docs site) shares the context with the package's own fields.
const KEY = Symbol.for("aurora.smart-still");

export function setSmartStill(state: SmartStillState): void {
  setContext(KEY, state);
}

export function getSmartStill(): SmartStillState | undefined {
  return hasContext(KEY) ? getContext<SmartStillState>(KEY) : undefined;
}

/** The typing pause of a frozen still: longer than any page is looked at. */
export const STILL_PAUSE_MS = 1_000_000_000;

/**
 * Type into a smart input the way a keyboard does (one `beforeinput` per
 * grapheme at the caret), or paste it as one edit. The input need not have
 * focus: the field's engine reads the selection, not the focus.
 */
export function typeInto(
  input: HTMLInputElement,
  text: string,
  how: "type" | "paste" = "type",
): void {
  const send = (data: string, inputType: string) => {
    const end = input.value.length;
    input.setSelectionRange(end, end);
    const e = new InputEvent("beforeinput", { inputType, data, bubbles: true, cancelable: true });
    input.dispatchEvent(e);
    if (e.defaultPrevented) return;
    // A light-mode field (free text) lets the browser edit natively: do what
    // the browser would, then the `input` event the engine reconciles.
    input.setRangeText(data, end, end, "end");
    input.dispatchEvent(new InputEvent("input", { inputType, data, bubbles: true }));
  };
  if (how === "paste") {
    send(text, "insertFromPaste");
    return;
  }
  for (const ch of Array.from(text)) send(ch, "insertText");
}
