import Root, {
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
  buttonVariants,
  BUTTON_DONE_MS,
  BUTTON_FIT_CONTAINER,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  BUTTON_SIZE_ALIASES,
  BUTTON_VARIANT_ALIASES,
  resolveButtonSize,
  resolveButtonVariant,
} from "./button.svelte";

export {
  chargeSourceOf,
  registerChargeSource,
  type ChargeSource,
} from "./charge-source.js";

export {
  Root,
  type ButtonProps as Props,
  //
  Root as Button,
  buttonVariants,
  BUTTON_DONE_MS,
  BUTTON_FIT_CONTAINER,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  BUTTON_SIZE_ALIASES,
  BUTTON_VARIANT_ALIASES,
  resolveButtonSize,
  resolveButtonVariant,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
};
