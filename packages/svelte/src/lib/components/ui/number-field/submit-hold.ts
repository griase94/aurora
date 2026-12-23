/**
 * The one look before a number nobody meant is sent. A form that checks itself
 * reads `value`, not the browser's validity: a click on its button left the
 * field, the last number came back, and the same click would save it unseen. So
 * a submit is held while a NumberField waits, whatever `novalidate` or
 * `data-guard="off"` say. `formnovalidate` and `formmethod="dialog"` let it
 * through. All waiting fields of a form are answered by one hold.
 */
import { guardedForms } from "../smart-field/guarded-forms.js";
import { DOUBLE_CLICK_MS } from "./timing.js";

export interface HoldField {
  readonly input: HTMLInputElement;
  /** Takes the typed number into `value`; true when there is none and the submit has to wait. */
  waits(): boolean;
  /** Mark the native validity for a guard that reads it. */
  mark(): void;
  /** This press answered the field: its mark goes. */
  seen(): void;
  /** The reason in the field's line; `speak` says it as well. */
  explain(speak: boolean): void;
}

const fields = new Set<HoldField>();
/** Every field listens; the first one to hear a submit answers for all. */
const answered = new WeakSet<Event>();
const lastHold = new WeakMap<HTMLFormElement, { at: number; input: HTMLInputElement }>();

function onSubmit(e: Event) {
  if (answered.has(e)) return;
  answered.add(e);
  const form = e.target as HTMLFormElement;
  const by = (e as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
  if (e.defaultPrevented || by?.formNoValidate || by?.getAttribute("formmethod")?.toLowerCase() === "dialog") return;

  const stop = () => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const last = lastHold.get(form);
  // Only a button is double-clicked: a form that saves by itself may well be back this soon.
  if (last && by && (by as Element) !== form && performance.now() - last.at < DOUBLE_CLICK_MS) {
    stop();
    last.input.focus();
    return;
  }

  const waiting = [...fields]
    .filter((f) => f.input.form === form)
    .sort((a, b) => (a.input.compareDocumentPosition(b.input) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .filter((f) => f.waits());
  const first = waiting[0];
  if (!first) return;
  lastHold.set(form, { at: performance.now(), input: first.input });

  // The library's guard holds it and speaks for every field: it reads the marks, which go after
  // this press. On the form itself (see `attach`) the guard may have run already.
  if (guardedForms.has(form) && by?.dataset?.["guard"] !== "off" && e.currentTarget !== form) {
    for (const f of waiting) f.mark();
    setTimeout(() => waiting.forEach((f) => f.seen()));
    return;
  }
  stop();
  for (const f of waiting) f.seen();
  first.input.focus();
  for (const f of waiting) f.explain(f === first);
}

/** Hold the submits of this field's form while it waits; returns the way out. */
export function holdSubmits(field: HoldField): () => void {
  const { input } = field;
  // A listener of its own per field, so one field leaving never takes another's away.
  const listen = (e: Event) => onSubmit(e);
  const heard = new Set<EventTarget>();
  // Above the form, so it runs before every listener on it, whoever came first. On the form too, and
  // looked up again on focus, for a field that was mounted before it joined the page.
  const attach = () => {
    for (const target of [input.getRootNode(), input.form]) {
      if (!target || heard.has(target)) continue;
      heard.add(target);
      target.addEventListener("submit", listen, { capture: true });
    }
  };
  attach();
  fields.add(field);
  input.addEventListener("focus", attach);
  return () => {
    fields.delete(field);
    input.removeEventListener("focus", attach);
    for (const target of heard) target.removeEventListener("submit", listen, { capture: true });
  };
}
