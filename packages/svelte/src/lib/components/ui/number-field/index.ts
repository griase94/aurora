import type { ComponentProps } from "svelte";
import NumberField from "./NumberField.svelte";

export { NumberField };
export type NumberFieldProps = ComponentProps<typeof NumberField>;
export type { NumberFieldState } from "./NumberField.svelte";
export type { NumberFieldSteppers } from "./steppers.js";
export {
  numberMessages,
  numberMessagesEn,
  type NumberMessages,
} from "./messages.js";
