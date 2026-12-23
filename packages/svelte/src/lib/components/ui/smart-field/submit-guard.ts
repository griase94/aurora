/**
 * submit-guard — one per form, installed by the first smart field that
 * registers in it. Nothing to set up by hand.
 *
 * A CAPTURE-phase `submit` listener, registered before SvelteKit's `enhance`
 * sees the event:
 *  1. SKIP entirely when the submitter has `formnovalidate` or
 *     `data-guard="off"` (Entwurf speichern, Zurück, Löschen): a half-typed
 *     optional IBAN must never stop a draft. (A NumberField that dropped an
 *     entry still holds one press with `data-guard="off"`: `value` is the old
 *     number then, and the form's own check cannot see it.)
 *  2. SETTLE every registered field (Enter in a field is not a leave;
 *     `12,50 +` must become `12,50` before judging).
 *  3. BLOCK when any field's verdict blocks (invalid, malformed, partial
 *     non-empty, empty + required): every such field shows its problem and
 *     focus moves to the FIRST in DOM order, whose line is then read through
 *     aria-describedby. If that field is already focused (Enter pressed in
 *     it), focus cannot announce anything, so its problem is spoken once.
 *  4. SOFT STOP (doctrine 7): when nothing blocks but a field holds a
 *     confident suggestion nobody answered and opted in, the FIRST submit for
 *     that value shows the suggestion instead and keeps focus in the field
 *     (a second Enter sends); the next press goes through.
 *     `softStopped` lets the product relabel its action („Trotzdem senden").
 *
 * `gaps()` names the fields still open (label + jump), for a count-mode
 * FormGateLine; `complete(ids)` answers whether a FormSection's fields are
 * all valid or unusual.
 */
import { announce } from "../../../a11y/announce.js";
import { guardedForms } from "./guarded-forms.js";
import { smartFieldMessagesEn, type SmartFieldMessages } from "./messages.js";

/** The sentences a guard says for a native control that blocks. */
export type GuardMessages = Pick<SmartFieldMessages, "required" | "notYet">;
const guardMessages = new WeakMap<HTMLFormElement, () => GuardMessages>();
import { createSoftStop } from "./timing.js";

export interface GuardField {
  input: HTMLInputElement;
  /** The field's label, for gaps. */
  label(): string;
  /** Canonical settle (pad, collapse an expression) before judging. */
  settle(): void;
  blocking(): boolean;
  /** Valid or unusual (a section counts it complete). */
  complete(): boolean;
  /** Show the problem as a submit shows it (timing `submit`). */
  showProblem(): void;
  /** The problem sentence, spoken when the field is already focused. */
  problemText(): string;
  focus(): void;
  speak(text: string): void;
  /** A confident, unanswered suggestion under a soft-stop field: its value key, else null. */
  softStop?(): string | null;
  /** Show the suggestion and say it; focus stays in (or returns to) the field. */
  focusSuggestion?(): void;
}

export interface SmartGuard {
  register(field: GuardField): () => void;
  /** The last submit was soft-stopped; the next one goes through. */
  readonly softStopped: boolean;
  /**
   * The held field's value changed (an edit, a taken chip): the stop was
   * about the old value, so `softStopped` lapses and subscribers hear it
   * (the action's „Trotzdem senden" goes back to its own label).
   */
  lapse(input: HTMLInputElement): void;
  gaps(): { label: string; jump: () => void }[];
  /**
   * The product refused a press itself, where no `submit` event fires (a
   * gated Button prevents it): every blocking field settles and shows its
   * problem as a blocked submit shows it, so the field's own line and the
   * product's error list say the same thing. Focus and speech stay with the
   * product's refusal, which moves to its first gap.
   */
  reveal(): void;
  complete(inputs: HTMLInputElement[]): boolean;
  /** Called after every guarded submit attempt (blocked, soft-stopped or passed). */
  subscribe(cb: () => void): () => void;
}

const guards = new WeakMap<HTMLFormElement, SmartGuard>();

/** The guard of a form, installing it on first use. */
/**
 * The guard of `form`, made on first call. `messages` (a getter, so it follows
 * a runtime language switch) gives the sentences for native controls; a smart
 * field passes its own resolved pack. Without one the guard speaks English.
 */
export function smartSubmitGuard(
  form: HTMLFormElement,
  messages?: () => GuardMessages,
): SmartGuard {
  if (messages) guardMessages.set(form, messages);
  const existing = guards.get(form);
  if (existing) return existing;

  const fields = new Set<GuardField>();
  const listeners = new Set<() => void>();
  const soft = createSoftStop();
  let softStopped = false;
  /** The field the last soft stop held. */
  let held: HTMLInputElement | null = null;

  const inDomOrder = () =>
    [...fields].sort((a, b) =>
      a.input === b.input
        ? 0
        : a.input.compareDocumentPosition(b.input) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
    );
  const notify = () => listeners.forEach((cb) => cb());

  function onSubmit(e: SubmitEvent) {
    const submitter = e.submitter as
      | HTMLButtonElement
      | HTMLInputElement
      | null;
    if (
      submitter &&
      (submitter.formNoValidate || submitter.dataset?.["guard"] === "off")
    )
      return;
    const list = inDomOrder().filter((f) => !f.input.disabled);
    for (const f of list) f.settle();
    const blockers = list.filter((f) => f.blocking());
    // The guard set `noValidate` for the whole form; every control that is
    // not a smart field (a required consent checkbox, a plain Input with a
    // pattern) keeps its native validation through this check.
    const smart = new Set<Element>([...fields].map((f) => f.input));
    const all = [...form.elements] as HTMLInputElement[];
    const natives = all.filter(
      (el, i) =>
        !smart.has(el) &&
        el.willValidate === true &&
        !el.checkValidity() &&
        // Every radio of an unanswered group is invalid: its first one speaks.
        !(
          el.type === "radio" &&
          el.name &&
          all
            .slice(0, i)
            .some(
              (o) =>
                o.type === "radio" && o.name === el.name && o.willValidate && !o.validity.valid,
            )
        ),
    );
    // One that was filled in without an edit (a prefill, a calendar) goes quiet.
    for (const el of marked) if (!natives.includes(el)) unmark(el);
    // Document order, whatever order the collection keeps (a control added
    // later can sit last in `form.elements`).
    if (natives.length > 1) {
      const order = [...form.querySelectorAll("input, select, textarea")];
      natives.sort((x, y) => order.indexOf(x) - order.indexOf(y));
    }
    const native = natives[0];
    if (blockers.length || native) {
      e.preventDefault();
      e.stopImmediatePropagation();
      softStopped = false;
      for (const f of blockers) f.showProblem();
      // The FIRST blocking control in DOM order gets the attention, smart or not.
      const first = blockers[0];
      const nativeFirst =
        !!native &&
        (!first ||
          !!(native.compareDocumentPosition(first.input) & Node.DOCUMENT_POSITION_FOLLOWING));
      // Every blocking control shows its sentence, native ones too: the guard
      // marked only the first plain control, so an empty Straße stood
      // unflagged beside a flagged PLZ/Ort pair. Focus and the spoken
      // sentence still go to the first one only.
      for (const el of natives) if (!(nativeFirst && el === native)) markNative(el);
      if (nativeFirst) sayNative(native!);
      else if (form.ownerDocument.activeElement === first!.input)
        first!.speak(first!.problemText());
      else first!.focus();
      notify();
      return;
    }
    for (const f of list) {
      const key = f.softStop?.();
      if (key && soft.shouldStop(`${f.input.id}|${key}`)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        softStopped = true;
        held = f.input;
        f.focusSuggestion?.();
        notify();
        return;
      }
    }
    softStopped = false;
    notify();
  }

  // A native control that blocks gets the same voice as a smart field: focus,
  // a sentence from the kit's message pack (never the browser's bubble in the
  // browser's language), spoken, and shown by the field around it (FieldGroup,
  // Field, a CheckboxRow or RadioGroup of its own) through a bubbling
  // `fieldproblem` event (detail: { message }).
  function nativeMessage(el: HTMLInputElement): string {
    // The control's own words, where it has any (a RadioGroup, a NumberField, a
    // caller's check).
    if (el.validity.customError) return el.validationMessage;
    const m = guardMessages.get(form)?.() ?? smartFieldMessagesEn;
    return el.validity.valueMissing ? m.required : m.notYet;
  }
  /** The native controls that show a sentence of this guard. */
  const marked = new Set<HTMLInputElement>();
  // Cancelable: the innermost field that shows the sentence takes the event.
  const tell = (el: HTMLInputElement, message: string | null) =>
    el.dispatchEvent(
      new CustomEvent("fieldproblem", { bubbles: true, cancelable: true, detail: { message } }),
    );
  function markNative(el: HTMLInputElement, message = nativeMessage(el)) {
    marked.add(el);
    tell(el, message);
  }
  function unmark(el: HTMLInputElement) {
    marked.delete(el);
    tell(el, null);
  }
  const onReset = () => marked.forEach(unmark);
  function sayNative(el: HTMLInputElement) {
    // Read first: a NumberField clears its own sentence when it gets focus.
    const message = nativeMessage(el);
    el.focus();
    markNative(el, message);
    announce(message, { from: el });
  }

  // The guard IS the validator: the browser's own bubble must never appear
  // (a `required` or a custom validity would otherwise stop the submit event
  // before the guard ever sees it).
  const hadNoValidate = form.noValidate;
  form.noValidate = true;
  form.addEventListener("submit", onSubmit, { capture: true });
  form.addEventListener("reset", onReset);

  const guard: SmartGuard = {
    register(field) {
      fields.add(field);
      return () => {
        fields.delete(field);
        if (!fields.size) {
          form.removeEventListener("submit", onSubmit, { capture: true });
          form.removeEventListener("reset", onReset);
          // Gone with the last smart field: the form validates natively again.
          form.noValidate = hadNoValidate;
          guards.delete(form);
          guardedForms.delete(form);
        }
      };
    },
    get softStopped() {
      return softStopped;
    },
    lapse(input) {
      if (!softStopped || held !== input) return;
      softStopped = false;
      held = null;
      notify();
    },
    gaps() {
      return inDomOrder()
        .filter((f) => !f.input.disabled && f.blocking())
        .map((f) => ({ label: f.label(), jump: () => f.focus() }));
    },
    reveal() {
      const list = inDomOrder().filter((f) => !f.input.disabled);
      for (const f of list) f.settle();
      for (const f of list) if (f.blocking()) f.showProblem();
    },
    complete(inputs) {
      const set = new Set(inputs);
      return inDomOrder()
        .filter((f) => set.has(f.input))
        .every((f) => f.complete());
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
  guards.set(form, guard);
  guardedForms.add(form);
  return guard;
}
