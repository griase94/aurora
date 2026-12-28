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
 * `stays` and has no such end; `fieldrefuse-over`, sent to the field with the
 * control as its detail, takes it back when the value moves on without an edit.
 * Another control in the same field takes nothing back. The field is often left by a press on the submit:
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
    let of: EventTarget | null = null;
    const clear = () => {
      cancel();
      clearTimeout(timer);
      reason = null;
    };
    const edited = (e: Event) => {
      if (e.target === of) clear();
    };
    const over = (e: Event) => {
      if ((e as CustomEvent<EventTarget>).detail === of) clear();
    };
    const say = (e: Event) => {
      const innermost = (e.target as Element).closest(
        '[data-slot="field"], [data-slot="field-group"]',
      );
      if (innermost !== node) return;
      cancel();
      of = e.target;
      cancel = afterPress(() => {
        clearTimeout(timer);
        const detail = (e as CustomEvent<Partial<FieldRefuseDetail>>).detail;
        reason = detail?.reason ?? null;
        if (!detail?.stays) timer = setTimeout(clear, STANDS_MS);
      });
    };
    node.addEventListener("fieldrefuse", say);
    node.addEventListener("fieldrefuse-over", over);
    // On the way down: a control may refuse part of a text while it handles this very event.
    node.addEventListener("input", edited, true);
    node.addEventListener("change", edited, true);
    return () => {
      cancel();
      clearTimeout(timer);
      node.removeEventListener("fieldrefuse", say);
      node.removeEventListener("fieldrefuse-over", over);
      node.removeEventListener("input", edited, true);
      node.removeEventListener("change", edited, true);
    };
  });
  return {
    get reason() {
      return reason;
    },
  };
}
