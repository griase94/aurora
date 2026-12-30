export interface FieldProblemDetail {
  /** The sentence, or `null`: the control is in order again. */
  message: string | null;
  /** The control it is about, where that is not the event's target. */
  of?: EventTarget;
  /** The person has just acted and this is the answer: an older error of the caller steps back. */
  answers?: boolean;
}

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
 *
 * The control is the event's target, or `detail.of` where the sentence is taken
 * back from outside it. Only the control a sentence is about can take it back:
 * another one in the same field has nothing to say about it.
 *
 * `answered` runs with a sentence that answers what the person just did (`detail.answers`).
 */
export function guardProblem(
  el: () => HTMLElement | null | undefined,
  { alone = false, answered }: { alone?: boolean; answered?: () => void } = {},
): { readonly message: string | null } {
  let message = $state<string | null>(null);
  let about: EventTarget | null = null;
  $effect(() => {
    const node = el();
    if (!node) return;
    const say = (e: Event) => {
      if (alone && node.parentElement?.closest('[data-slot="field"], [data-slot="field-group"]'))
        return;
      if (e.defaultPrevented) return;
      e.preventDefault();
      const detail = (e as CustomEvent<Partial<FieldProblemDetail>>).detail;
      const of = detail?.of ?? e.target;
      if (!detail?.message && of !== about) return;
      message = detail?.message ?? null;
      about = of;
      if (message && detail?.answers) answered?.();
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
