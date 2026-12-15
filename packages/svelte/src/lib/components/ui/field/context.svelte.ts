/**
 * The Field context: what `Field.Root` hands to the one control inside it,
 * and the hook any control (kit or app) calls to join.
 *
 * Everything an attribute depends on is a `Field.Root` prop. Svelte writes
 * siblings in order on the server, so the label is written before the
 * control runs any code: a control that registered its own id could not
 * give the label its `for` in the server HTML. Registration is used only for
 * client behaviour (the second-control warning, focus forwarding for a
 * control a `<label for>` cannot name, development checks).
 *
 * This module is imported by every control that joins a Field (Input,
 * Textarea, Select, Checkbox): keep it small and free of components.
 */
import { getContext, hasContext, onDestroy, setContext, untrack } from "svelte";
import { DEV } from "esm-env";
import type { FieldWidth } from "../_shared/control-size.js";

/** Label above (`vertical`) or beside (`horizontal`) the control; `auto` picks by the field's width. */
export type FieldOrientation = "vertical" | "horizontal" | "auto";

/** What a control spreads onto its native element. */
export interface FieldControlAttrs {
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  "aria-invalid"?: "true";
  "aria-describedby"?: string;
  "aria-labelledby"?: string;
  /** Set instead of `required` on a non-native control (a radiogroup). */
  "aria-required"?: "true";
}

/** The control's own props: each one that is set wins on the control's own element. */
export interface FieldControlInput {
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  /** What the control is; checked against `Field.Root labelable` in development. Default true. */
  labelable?: boolean;
  /** Called when the label is pressed and the control is not labelable. */
  focus?: () => void;
}

/** What `useFieldControl` returns: the attributes to spread and the resolved state. */
export interface FieldControlState {
  /** Inside a Field. */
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

/** What Field.Root shares with its label and its control. Internal. */
export interface FieldContext extends FieldState {
  readonly controlId: string;
  readonly labelId: string;
  readonly labelable: boolean;
  readonly optional: boolean;
  /** Join as the control: the function that leaves again, or null when another control already joined. */
  join(
    focus: () => (() => void) | undefined,
    labelable: boolean,
  ): (() => void) | null;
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

/** `attrs` without the keys whose value is undefined, so a spread never clears an attribute. */
function defined(attrs: FieldControlAttrs): FieldControlAttrs {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) out[k] = v;
  return out as FieldControlAttrs;
}

/** The control's own props as attributes: what a control outside a Field (or a second one) spreads. */
function ownAttrs(o: FieldControlInput): FieldControlAttrs {
  return defined({
    id: o.id,
    name: o.name,
    required: o.required,
    disabled: o.disabled,
    readonly: o.readonly,
    "aria-invalid": o.invalid ? "true" : undefined,
    "aria-describedby": o["aria-describedby"],
  });
}

/**
 * Join the nearest Field. Pass a getter so the control's own props stay
 * reactive; spread `attrs` after the control's own attributes. Outside a
 * Field it returns the control's own props unchanged (`inField: false`).
 * Call during component initialisation.
 */
export function useFieldControl(own: () => FieldControlInput): FieldControlState {
  const ctx = getFieldContext();
  // Outside a Field, or a second control in one: the control's own props only.
  const release = ctx
    ? untrack(() => {
        const o = own();
        if (o.id !== undefined && o.id !== ctx.controlId)
          warnFieldOnce("Field: set the control's id on Field.Root `for`");
        const leave = ctx.join(() => own().focus, o.labelable ?? ctx.labelable);
        if (leave) onDestroy(leave);
        else warnFieldOnce("Field holds two controls; use a Fieldset");
        return leave;
      })
    : null;

  const state = $derived.by(() => {
    const o = own();
    const field = release ? ctx : undefined;
    const invalid = o.invalid ?? field?.invalid;
    const disabled = o.disabled ?? field?.disabled;
    const readonly = o.readonly ?? field?.readonly;
    const required = o.required ?? field?.required;
    if (!field)
      return { attrs: ownAttrs(o), invalid, disabled, readonly, required };
    const labelable = o.labelable ?? field.labelable;
    return {
      attrs: defined({
        ...field.attrs,
        id: o.id ?? field.controlId,
        name: o.name ?? field.attrs.name,
        required: labelable ? required || undefined : undefined,
        "aria-required": !labelable && required ? "true" : undefined,
        disabled: disabled || undefined,
        readonly: readonly || undefined,
        "aria-invalid": invalid ? "true" : undefined,
        "aria-describedby":
          [o["aria-describedby"], field.attrs["aria-describedby"]]
            .filter(Boolean)
            .join(" ") || undefined,
      }),
      invalid,
      disabled,
      readonly,
      required,
    };
  });

  return {
    inField: !!ctx,
    get attrs() {
      return state.attrs;
    },
    get invalid() {
      return !!state.invalid;
    },
    get disabled() {
      return !!state.disabled;
    },
    get readonly() {
      return !!state.readonly;
    },
    get required() {
      return !!state.required;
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

/** A native control's own attributes, as what it brings to `useFieldControl`. Internal. */
export function nativeOwn(attrs: {
  id?: string | null;
  name?: string | null;
  required?: boolean | null;
  disabled?: boolean | null;
  readonly?: boolean | null;
  "aria-invalid"?: unknown;
  "aria-describedby"?: string | null;
}): FieldControlInput {
  const invalid = attrs["aria-invalid"];
  return {
    id: attrs.id ?? undefined,
    name: attrs.name ?? undefined,
    required: attrs.required ?? undefined,
    disabled: attrs.disabled ?? undefined,
    readonly: attrs.readonly ?? undefined,
    invalid:
      invalid == null ? undefined : invalid === true || invalid === "true",
    "aria-describedby": attrs["aria-describedby"] ?? undefined,
  };
}
