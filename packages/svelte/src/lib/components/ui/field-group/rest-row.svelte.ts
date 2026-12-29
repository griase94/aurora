import { untrack } from "svelte";
import { afterPress, trackPress } from "../_shared/after-press.js";

/**
 * Whether the row after a field's line is open (`restPlace` = `after`).
 *
 * It opens with a problem and keeps its room while `held` says so (the field
 * is focused, or has a hint and so always a row), so the first keystroke of
 * the repair does not pull the form up; and neither change lands under a press
 * (`afterPress`). While it is open it holds the resting row, also once the line
 * has nothing to say: chips in the line would lie under this row, out of reach. Before the first effect, on the server too, it is where the
 * place says.
 */
export function createRestRow(place: () => "line" | "after" | null, held: () => boolean) {
  let open = $state<boolean | null>(null);
  // Tab into the row leaves the field: closing then would take the focused chip away.
  let inside = $state(false);
  $effect(trackPress);
  $effect(() => {
    const at = place();
    // The row went elsewhere, and a focus in it with it: no `focusout` says so.
    if (at === null) inside = false;
    const hold = held() || inside;
    return afterPress(() => {
      if (at === "after") open = true;
      else if (!hold) open = false;
      else open = untrack(() => open) ?? false;
    });
  });
  return {
    get open() {
      return open ?? place() === "after";
    },
    /** On the row's element: it stays while the focus is in it. */
    focusin: () => {
      inside = true;
    },
    focusout: (e: FocusEvent) => {
      // A task later the focus is where it goes: on the next chip, back in the
      // field, or still here because only the window lost it.
      const row = e.currentTarget as HTMLElement;
      setTimeout(() => {
        if (!row.contains(document.activeElement)) inside = false;
      });
    },
  };
}
