import type { FieldRefuseDetail } from "../smart-field/refusable.js";
import { afterPress, trackPress } from "./after-press.js";

/** How long a reason stands when nobody edits on, as in FieldGroup's line. */
const STANDS_MS = 3000;

/**
 * The reason a plain control gives for a key or a paste it refused, or for a
 * value it changed: `refusal` and NumberField send it as a bubbling
 * `fieldrefuse` and speak it themselves. It stands until the next edit, at most
 * three seconds, in the innermost Field or FieldGroup only. A number changes as
 * the field is left: the eyes are on the next field by then, so its reason says
 * `stays` and has no such end; `fieldrefuse-over` takes it back when the value
 * moves on without an edit. The field is often left by a press on the submit:
 * the line then opens after the click, so the button does not move away under
 * the pointer.
 */
export function fieldRefusal(el: () => HTMLElement | null | undefined): {
  readonly reason: string | null;
} {
  let reason = $state<string | null>(null);
  $effect(() => {
    const node = el();
    if (!node) return;
    trackPress();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancel = () => {};
    const clear = () => {
      cancel();
      clearTimeout(timer);
      reason = null;
    };
    const say = (e: Event) => {
      const innermost = (e.target as Element).closest(
        '[data-slot="field"], [data-slot="field-group"]',
      );
      if (innermost !== node) return;
      cancel();
      cancel = afterPress(() => {
        clearTimeout(timer);
        const detail = (e as CustomEvent<Partial<FieldRefuseDetail>>).detail;
        reason = detail?.reason ?? null;
        if (!detail?.stays) timer = setTimeout(clear, STANDS_MS);
      });
    };
    node.addEventListener("fieldrefuse", say);
    node.addEventListener("fieldrefuse-over", clear);
    // On the way down: a control may refuse part of a text while it handles this very event.
    node.addEventListener("input", clear, true);
    node.addEventListener("change", clear, true);
    return () => {
      cancel();
      clearTimeout(timer);
      node.removeEventListener("fieldrefuse", say);
      node.removeEventListener("fieldrefuse-over", clear);
      node.removeEventListener("input", clear, true);
      node.removeEventListener("change", clear, true);
    };
  });
  return {
    get reason() {
      return reason;
    },
  };
}
