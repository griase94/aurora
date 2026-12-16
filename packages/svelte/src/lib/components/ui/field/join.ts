/**
 * The one call a kit control makes to join the nearest Field: a context
 * lookup. Everything else (the merge with the control's own attributes, the
 * slot, the warnings) lives in Field.Root, so a control outside a Field pays
 * for this lookup only. Keep this module free of anything else.
 */
import { getContext } from "svelte";
import type { FieldContext, FieldJoin, FieldOwnAttrs } from "./context.svelte.js";

/**
 * Join the nearest Field with the control's own attributes (a getter, so
 * they stay reactive); undefined outside a Field. Spread `attrs` after the
 * control's own attributes. Call during component initialisation. A control
 * a label cannot name (a radio group) passes `labelable` false and the
 * `focus` its label calls when pressed.
 */
export const joinField = (
  own: () => FieldOwnAttrs,
  focus?: () => (() => void) | undefined,
  labelable?: boolean,
): FieldJoin | undefined =>
  getContext<FieldContext | undefined>(Symbol.for("aurora.field"))?.join(
    own,
    focus,
    labelable,
  );
