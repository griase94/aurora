/**
 * The Field context: what `Field.Root` hands to the one control inside it,
 * and the hook an app's control calls to join (kit controls call `joinField`
 * of `join.ts`, a context lookup; the merge lives in Field.Root).
 *
 * Everything an attribute depends on is a `Field.Root` prop. Svelte writes
 * siblings in order on the server, so the label is written before the
 * control runs any code: a control that registered its own id could not
 * give the label its `for` in the server HTML. Registration is used only for
 * client behaviour (the second-control warning, focus forwarding for a
 * control a `<label for>` cannot name, development checks).
 *
 * The kit controls import only types from here.
 */
import { getContext, hasContext, setContext, untrack } from "svelte";
import { DEV } from "esm-env";
import type { FieldWidth } from "../_shared/control-size.js";

/** Label above (`vertical`) or beside (`horizontal`) the control; `auto` picks by the field's width. */
export type FieldOrientation = "vertical" | "horizontal" | "auto";

/**
 * What a control spreads onto its native element. A type alias, not an
 * interface: it is passed where a `Record<string, unknown>` is expected, and
 * only an alias carries the implicit index signature for that.
 */
export type FieldControlAttrs = {
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  /** "false" only when the control's own `invalid` says so. */
  "aria-invalid"?: "true" | "false";
  "aria-describedby"?: string;
  "aria-labelledby"?: string;
  /** Set instead of `required` on a non-native control (a radiogroup). */
  "aria-required"?: "true";
};

/** The control's own props: each one that is set wins on the control's own element. */
export interface FieldControlInput {
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  /** What the control is; false makes the label name it by id, as `Field.Root labelable={false}` does. Default true. */
  labelable?: boolean;
  /** Called when the label is pressed and the control is not labelable. */
  focus?: () => void;
}

/** What `useFieldControl` returns: the attributes to spread and the resolved state. */
export interface FieldControlState {
  /** Joined: inside a Field and holding its slot (a second control there is not). */
  readonly inField: boolean;
  readonly attrs: FieldControlAttrs;
  readonly invalid: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
}

/** The nearest Field's state, read without joining it. */
export interface FieldState {
  readonly attrs: FieldControlAttrs;
  readonly invalid: boolean;
  readonly disabled: boolean;
  readonly required: boolean;
  readonly readonly: boolean;
  readonly orientation: FieldOrientation;
  readonly width: FieldWidth;
}

/** What `provideFieldDefaults` hands to the Fields inside. */
export interface FieldDefaults {
  orientation?: FieldOrientation;
  disabled?: boolean;
}

/** A control's own attributes, by their native names: what it hands to `joinField`. Internal. */
export type FieldOwnAttrs = Record<string, unknown>;

/** What a control gets back from joining. Internal. */
export interface FieldJoin {
  /** This control holds the Field's slot (the first one in, until it leaves). */
  readonly active: boolean;
  /** The Field's attributes with the control's own set ones over them; undefined while not active. */
  readonly attrs: FieldControlAttrs | undefined;
  /** Each flag: the control's own attribute when set (false too), else the Field's. */
  readonly invalid: boolean;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
  /** The Field's sentence for an empty press, for a control that brings one of its own. */
  readonly requiredMessage: string | undefined;
  /** The id of the Field's label, while one is rendered: a control that names itself by ids puts it first. */
  readonly labelId: string | undefined;
}

/** What Field.Root shares with its label and its control. Internal. */
export interface FieldContext extends FieldState {
  readonly controlId: string;
  readonly labelId: string;
  /** `labelId` while a Field.Label is rendered. */
  readonly renderedLabelId: string | undefined;
  /** Say that a label is rendered (during its initialisation); the returned function takes it back. */
  addLabel(): () => void;
  readonly labelable: boolean;
  readonly optional: boolean;
  /**
   * Join as the control (call during the control's initialisation). The
   * first control in holds the slot; a later one waits and takes it when the
   * holder is destroyed.
   */
  join(
    own: () => FieldOwnAttrs,
    focus?: () => (() => void) | undefined,
    labelable?: boolean,
  ): FieldJoin;
  /** Give focus to the joined control (a non-labelable control's label was pressed). */
  focusControl(): void;
}

/** What a Fieldset shares with the Fields inside it. Internal. */
export interface FieldGroupContext {
  /** Count one invalid Field; the returned function takes it back. */
  invalid(): () => void;
}

const FIELD = Symbol.for("aurora.field");
const DEFAULTS = Symbol.for("aurora.field.defaults");
const GROUP = Symbol.for("aurora.field.group");

const warned: Record<string, true> = {};
/** Warn once per message in development. */
export function warnFieldOnce(message: string): void {
  if (!DEV || warned[message]) return;
  warned[message] = true;
  console.warn(message);
}

/** Provide a Field.Root's context. Internal. */
export function setFieldContext(ctx: FieldContext): void {
  setContext(FIELD, ctx);
}

/** The nearest Field.Root's context, or undefined. Internal. */
export function getFieldContext(): FieldContext | undefined {
  return hasContext(FIELD) ? getContext<FieldContext>(FIELD) : undefined;
}

/** Provide a Fieldset's counter to the Fields inside. Internal. */
export function setFieldGroup(group: FieldGroupContext): void {
  setContext(GROUP, group);
}

/** The nearest Fieldset's counter, or undefined. Internal. */
export function getFieldGroup(): FieldGroupContext | undefined {
  return hasContext(GROUP) ? getContext<FieldGroupContext>(GROUP) : undefined;
}

/**
 * Defaults for every Field inside (a Fieldset sets them; a form layout sets
 * `orientation`). A nested call keeps what it leaves out from the one above.
 * Call during component initialisation.
 */
export function provideFieldDefaults(defaults: () => FieldDefaults): void {
  const parent = readDefaults();
  setContext(DEFAULTS, (): FieldDefaults => {
    const own = defaults();
    const up = parent();
    return {
      orientation: own.orientation ?? up.orientation,
      disabled: own.disabled || up.disabled,
    };
  });
}

/** The defaults in effect here, as a getter. Internal. */
export function readDefaults(): () => FieldDefaults {
  return hasContext(DEFAULTS)
    ? getContext<() => FieldDefaults>(DEFAULTS)
    : () => ({});
}

/**
 * Join the nearest Field. Pass a getter so the control's own props stay
 * reactive; spread `attrs` after the control's own attributes. A prop the
 * control sets wins, `false` included; one it leaves undefined comes from the
 * Field. Outside a Field (or while another control holds it) `attrs` are the
 * control's own props and `inField` is false. Call during component
 * initialisation.
 */
export function useFieldControl(own: () => FieldControlInput): FieldControlState {
  const native = (): FieldControlAttrs => {
    const o = own();
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries({
      id: o.id,
      name: o.name,
      required: o.required,
      disabled: o.disabled,
      readonly: o.readonly,
      "aria-invalid": o.invalid === undefined ? undefined : o.invalid ? "true" : "false",
      "aria-describedby": o["aria-describedby"],
    }))
      if (v !== undefined) out[k] = v;
    return out as FieldControlAttrs;
  };
  const field = getFieldContext()?.join(
    native,
    () => own().focus,
    untrack(own).labelable,
  );
  const flag = (k: "invalid" | "disabled" | "readonly" | "required") =>
    field ? field[k] : !!own()[k];
  return {
    get inField() {
      return !!field?.active;
    },
    get attrs() {
      return field?.attrs ?? native();
    },
    get invalid() {
      return flag("invalid");
    },
    get disabled() {
      return flag("disabled");
    },
    get readonly() {
      return flag("readonly");
    },
    get required() {
      return flag("required");
    },
  };
}

/** Read the nearest Field's state without joining it (a counter under the control, a custom label). */
export function useField(): FieldState | null {
  return getFieldContext() ?? null;
}

/**
 * A server error that steps back on the next edit and returns when `error`
 * or `errorKey` changes (client state only: the server HTML shows the
 * error). Internal; Field.Root and Fieldset.Root share it.
 */
export function errorState(
  error: () => string | readonly string[] | null | undefined,
  errorKey: () => unknown,
): { readonly messages: string[]; dismiss(): void } {
  let dismissed = $state(false);
  let lastError = untrack(error);
  let lastKey = untrack(errorKey);
  $effect.pre(() => {
    const e = error();
    const k = errorKey();
    untrack(() => {
      if (e === lastError && k === lastKey) return;
      lastError = e;
      lastKey = k;
      dismissed = false;
    });
  });
  const messages = $derived.by(() => {
    const e = error();
    const list = e == null ? [] : typeof e === "string" ? [e] : [...e];
    return dismissed ? [] : list.filter((m) => m !== "");
  });
  return {
    get messages() {
      return messages;
    },
    dismiss() {
      if (messages.length) dismissed = true;
    },
  };
}
