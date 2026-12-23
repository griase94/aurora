import type { ComponentProps } from "svelte";
import NumberField from "./NumberField.svelte";

export { NumberField };
export type NumberFieldProps = ComponentProps<typeof NumberField>;
export type { NumberFieldState, NumberFieldSteppers } from "./NumberField.svelte";
export {
  numberMessages,
  numberMessagesEn,
  type NumberMessages,
} from "./messages.js";
