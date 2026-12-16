/**
 * `@aurora/svelte/field`: one control with its label, description and
 * error. The control joins through `useFieldControl`; everything an attribute
 * depends on is a `Field.Root` prop, so the server HTML is already wired.
 */
import Root, { type FieldRootProps } from "./FieldRoot.svelte";
import Label, { type FieldLabelProps } from "./FieldLabel.svelte";
import Control, { type FieldControlProps } from "./FieldControl.svelte";

export {
  Root,
  Label,
  Control,
  //
  Root as Field,
  Label as FieldLabel,
  Control as FieldControl,
};
export {
  provideFieldDefaults,
  useField,
  useFieldControl,
  type FieldControlState,
  type FieldControlAttrs,
  type FieldControlInput,
  type FieldDefaults,
  type FieldOrientation,
  type FieldState,
} from "./context.svelte.js";
export type {
  FieldRootProps,
  FieldRootProps as FieldProps,
  FieldLabelProps,
  FieldControlProps,
};
