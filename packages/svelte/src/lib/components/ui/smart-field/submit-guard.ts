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
 * `gaps()` lists every control that would stop the form, native ones too, in
 * document order: one list for FormFooter's `missing`, ErrorSummary's `items`
 * and a count-mode FormGateLine. `complete(ids)` answers whether a
 * FormSection's fields are all valid or unusual.
 *
 * A gated submit never sends, so no `submit` event reaches the guard. FormFooter
 * says `formrefuse` on the form instead, and the guard answers with `reveal()`.
 * The footer moves focus to its first gap; pressed with Enter from that gap,
 * focus has nowhere to go, so its sentence is spoken, as after a blocked submit.
 */
import { tick } from "svelte";
import { announce } from "../../../a11y/announce.js";
import { ownRequiredWords } from "../_shared/required-words.js";
import { accessibleLabelText } from "./label-text.js";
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

/** A control that would stop the form. It fits FormFooter's `missing` and ErrorSummary's `items`. */
export interface SmartGuardGap {
  /** Stable while the control is: its id. */
  key: string;
  label: string;
  /** The sentence the control shows once the form was refused. */
  message: string;
  /** The control's id. */
  target: string;
  jump: () => void;
}

/**
 * What a guarded press came to: `blocked` by its gaps, held once for a
 * suggestion, or `passed`. `lapsed` is no press: an edit lifted the hold.
 * A press on a gated FormFooter is `blocked` too, even when `gaps()` is empty
 * by then: the footer reads its list again and, with nothing left in it, sends.
 */
export type SmartGuardOutcome = "blocked" | "soft-stopped" | "passed" | "lapsed";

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
  /** What would stop the form now, in document order. Nothing is marked, spoken or focused. */
  gaps(): SmartGuardGap[];
  /**
   * The product refused a press itself, where no `submit` event fires (a
   * gated Button prevents it): every control that blocks shows its problem as
   * a blocked submit shows it, so the field's own line and the product's error
   * list say the same thing. Focus and speech stay with the product's refusal,
   * which moves to its first gap. A gated FormFooter asks for it by itself.
   */
  reveal(): void;
  complete(inputs: HTMLInputElement[]): boolean;
  /** Called after every guarded submit attempt, after every press on a gated FormFooter and when a hold lapses. */
  subscribe(cb: (outcome: SmartGuardOutcome) => void): () => void;
}

const guards = new WeakMap<HTMLFormElement, SmartGuard>();
let ids = 0;

/**
 * What a native control is called on screen; an answer of a group is called as
 * its question, and a stand-in (a Combobox's) as the field around it.
 */
function nativeLabel(el: HTMLInputElement): string {
  const named =
    (el.type === "radio" && el.closest<HTMLElement>('fieldset, [role="radiogroup"]')) || el;
  const text = (label?: Element | null) =>
    label ? accessibleLabelText(label) || label.getAttribute("aria-label") : "";
  return (
    text(
      named.ownerDocument.getElementById(
        named.getAttribute("aria-labelledby")?.split(" ")[0] ?? "",
      ),
    ) ||
    text(named.querySelector("legend")) ||
    (named === el && text(el.labels?.[0])) ||
    named.getAttribute("aria-label") ||
    text(
      named
        .closest('[data-slot="field"], [data-slot="field-group"]')
        ?.querySelector('[data-slot="field-label"], label'),
    ) ||
    el.name
  );
}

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
  const listeners = new Set<(outcome: SmartGuardOutcome) => void>();
  const soft = createSoftStop();
  let softStopped = false;
  /** The field the last soft stop held. */
  let held: HTMLInputElement | null = null;

  /** Document order, whatever order a collection keeps (a control added later can sit last). */
  const inOrder = <T>(list: T[], at: (item: T) => Node) =>
    list.sort((a, b) =>
      at(a) === at(b)
        ? 0
        : at(a).compareDocumentPosition(at(b)) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
    );
  const inDomOrder = () => inOrder([...fields], (f) => f.input);
  const notify = (outcome: SmartGuardOutcome) => listeners.forEach((cb) => cb(outcome));

  /**
   * The guard set `noValidate` for the whole form; every control that is not a
   * smart field (a required consent checkbox, a plain Input with a pattern)
   * keeps its native validation through this check.
   */
  function nativeBlockers(): HTMLInputElement[] {
    const smart = new Set<Element>([...fields].map((f) => f.input));
    const refused = inOrder(
      ([...form.elements] as HTMLInputElement[]).filter(
        (el) => !smart.has(el) && el.willValidate === true && !el.validity.valid,
      ),
      (el) => el,
    );
    // Every radio of an unanswered group is invalid: its first one speaks.
    return refused.filter(
      (el, i) =>
        el.type !== "radio" ||
        !el.name ||
        !refused.slice(0, i).some((o) => o.type === "radio" && o.name === el.name),
    );
  }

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
    const natives = nativeBlockers();
    quietOthers(natives);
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
      for (const el of natives) {
        // The browser's own `invalid` event, for a handler of the page.
        el.checkValidity();
        if (!(nativeFirst && el === native)) markNative(el);
      }
      if (nativeFirst) sayNative(native!);
      else if (form.ownerDocument.activeElement === first!.input)
        first!.speak(first!.problemText());
      else first!.focus();
      const stay = holdInView(form.ownerDocument.activeElement);
      notify("blocked");
      stay();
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
        notify("soft-stopped");
        return;
      }
    }
    softStopped = false;
    notify("passed");
  }

  /**
   * The page answers a refusal, often with a summary above the fields, and that pushes the field
   * in focus down: where the browser does not anchor the scroll, under a pinned footer. Looked at
   * once the page has drawn its answer, before the next paint.
   */
  function holdInView(el: Element | null) {
    const top = el?.getBoundingClientRect().top ?? 0;
    return () =>
      void tick().then(() => {
        if (!el || !form.contains(el) || el !== form.ownerDocument.activeElement) return;
        if (Math.abs(el.getBoundingClientRect().top - top) > 1) el.scrollIntoView({ block: "center" });
      });
  }

  // A native control that blocks gets the same voice as a smart field: focus,
  // a sentence from the kit's message pack (never the browser's bubble in the
  // browser's language), spoken, and shown by the field around it (FieldGroup,
  // Field, a CheckboxRow or RadioGroup of its own) through a bubbling
  // `fieldproblem` event (detail: { message }).
  function nativeMessage(el: HTMLInputElement): string {
    // The control's own words, where it has any (a RadioGroup, a NumberField, a caller's check).
    // An unanswered group wrote them down when it was drawn: the form's are read as they are now.
    if (el.validity.customError)
      return (
        (el.type === "radio" && el.validity.valueMissing && ownRequiredWords(el)) ||
        el.validationMessage
      );
    const m = guardMessages.get(form)?.() ?? smartFieldMessagesEn;
    if (!el.validity.valueMissing) return m.notYet;
    return ownRequiredWords(el) || m.required;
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
  /** One that was filled in without an edit (a prefill, a calendar) goes quiet. */
  const quietOthers = (natives: HTMLInputElement[]) =>
    marked.forEach((el) => !natives.includes(el) && unmark(el));
  const onReset = () => marked.forEach(unmark);
  function sayNative(el: HTMLInputElement) {
    // Read first: a NumberField clears its own sentence when it gets focus.
    const message = nativeMessage(el);
    el.focus();
    markNative(el, message);
    announce(message, { from: el });
  }

  function reveal() {
    const list = inDomOrder().filter((f) => !f.input.disabled);
    for (const f of list) f.settle();
    for (const f of list) if (f.blocking()) f.showProblem();
    const natives = nativeBlockers();
    quietOthers(natives);
    natives.forEach((el) => markNative(el));
  }

  /** Every control that stops the form now, in document order. */
  function openGaps() {
    const gap = (el: HTMLInputElement, label: string, message: string, jump: () => void) => {
      // A control without an id gets one: a list leads to it by its id.
      el.id ||= `gap-${++ids}`;
      return { el, gap: { key: el.id, label, message, target: el.id, jump } };
    };
    return inOrder(
      [
        ...[...fields]
          .filter((f) => !f.input.disabled && f.blocking())
          .map((f) => gap(f.input, f.label(), f.problemText(), () => f.focus())),
        ...nativeBlockers().map((el) =>
          gap(el, nativeLabel(el), nativeMessage(el), () => el.focus()),
        ),
      ],
      (g) => g.el,
    );
  }

  const onRefuse = () => {
    reveal();
    const at = form.ownerDocument.activeElement;
    notify("blocked");
    // Enter pressed in the gap the footer leads to: focus stays, so nothing would be
    // read. Asked once the press is over, since the footer has a list of its own; a
    // summary on the page says the refusal itself.
    queueMicrotask(() => {
      if (form.ownerDocument.activeElement !== at) return;
      const here = openGaps().find((g) => g.el === at);
      if (here && !form.querySelector('[data-slot="error-summary"]'))
        announce(here.gap.message, { from: here.el });
    });
  };

  // The guard IS the validator: the browser's own bubble must never appear
  // (a `required` or a custom validity would otherwise stop the submit event
  // before the guard ever sees it).
  const hadNoValidate = form.noValidate;
  form.noValidate = true;
  form.addEventListener("submit", onSubmit, { capture: true });
  form.addEventListener("reset", onReset);
  form.addEventListener("formrefuse", onRefuse);

  const guard: SmartGuard = {
    register(field) {
      fields.add(field);
      return () => {
        fields.delete(field);
        if (!fields.size) {
          form.removeEventListener("submit", onSubmit, { capture: true });
          form.removeEventListener("reset", onReset);
          form.removeEventListener("formrefuse", onRefuse);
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
      notify("lapsed");
    },
    gaps: () => openGaps().map((g) => g.gap),
    reveal,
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
