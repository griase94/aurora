import type { ComponentProps } from "svelte";
import Combobox from "./combobox.svelte";

export {
  Combobox,
  //
  Combobox as Root,
};

export type ComboboxOption = { value: string; label: string };

/**
 * The component's own props, derived rather than restated: a hand-written
 * copy drifted (it lacked `id`, `aria-invalid`, `aria-describedby` and
 * `disabled` once the trigger learnt to join a FieldGroup).
 */
export type ComboboxProps = ComponentProps<typeof Combobox>;
