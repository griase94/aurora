/**
 * What a form's submit guard says about a native control.
 *
 * A form with a smart field checks its native controls itself, so the
 * browser's bubble never appears. The guard sends every control it stops a
 * bubbling `fieldproblem` with the sentence, focuses the first one and speaks
 * its sentence. Whoever draws the field shows it, until the next edit, a form
 * reset or a submit that finds the control in order (`message: null`): the
 * innermost FieldGroup or Field, and a row or a group that is a whole field by
 * itself (`alone`) only where neither stands around it. The one that shows it
 * takes the event (`preventDefault`), so it stands there once.
 */
export function guardProblem(
  el: () => HTMLElement | null | undefined,
  { alone = false }: { alone?: boolean } = {},
): { readonly message: string | null } {
  let message = $state<string | null>(null);
  $effect(() => {
    const node = el();
    if (!node) return;
    const say = (e: Event) => {
      if (alone && node.parentElement?.closest('[data-slot="field"], [data-slot="field-group"]'))
        return;
      if (e.defaultPrevented) return;
      e.preventDefault();
      message = (e as CustomEvent<{ message: string | null }>).detail?.message ?? null;
    };
    const clear = () => (message = null);
    node.addEventListener("fieldproblem", say);
    node.addEventListener("input", clear);
    node.addEventListener("change", clear);
    return () => {
      node.removeEventListener("fieldproblem", say);
      node.removeEventListener("input", clear);
      node.removeEventListener("change", clear);
    };
  });
  return {
    get message() {
      return message;
    },
  };
}
