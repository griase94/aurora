/** How long a reason stands when nobody edits on, as in FieldGroup's line. */
const STANDS_MS = 3000;

/**
 * The reason a plain control gives for a key or a paste it refused, or for a
 * value it changed: `refusal` and NumberField send it as a bubbling
 * `fieldrefuse` and speak it themselves. It stands until the next edit, at most
 * three seconds, in the innermost Field or FieldGroup only.
 */
export function fieldRefusal(el: () => HTMLElement | null | undefined): {
  readonly reason: string | null;
} {
  let reason = $state<string | null>(null);
  $effect(() => {
    const node = el();
    if (!node) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      clearTimeout(timer);
      reason = null;
    };
    const say = (e: Event) => {
      const innermost = (e.target as Element).closest(
        '[data-slot="field"], [data-slot="field-group"]',
      );
      if (innermost !== node) return;
      clear();
      reason = (e as CustomEvent<{ reason?: string }>).detail?.reason ?? null;
      timer = setTimeout(clear, STANDS_MS);
    };
    node.addEventListener("fieldrefuse", say);
    node.addEventListener("input", clear);
    node.addEventListener("change", clear);
    return () => {
      clearTimeout(timer);
      node.removeEventListener("fieldrefuse", say);
      node.removeEventListener("input", clear);
      node.removeEventListener("change", clear);
    };
  });
  return {
    get reason() {
      return reason;
    },
  };
}
