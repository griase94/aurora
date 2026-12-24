import type { ComponentProps } from "svelte";
import AmountField, {
  HERO_PHONE_SUMS,
  type HeroPhoneSums,
  type AmountFieldProps,
  type AmountSign,
} from "./AmountField.svelte";
import type {
  AmountDirection,
  AmountType,
  SignCaptionDirection,
  SignCaptionType,
} from "./direction.js";
/** @deprecated Use `ui/date-field` DateField with `size="hero"`. */
import DateField, { type DateFieldProps } from "./DateField.svelte";
import SignCaption, {
  signCaptionText,
  type SignCaptionProps,
} from "./SignCaption.svelte";
import HeroPair, {
  HERO_PAIR_LAYOUT,
  HERO_PAIR_COLUMNS,
  type HeroPairLayout,
} from "./HeroPair.svelte";

// The family, for `useMessages`: the words `signCaptionText` takes.
export { signCaptionMessages } from "./messages.js";

export {
  AmountField,
  HERO_PHONE_SUMS,
  type HeroPhoneSums,
  DateField,
  HeroPair,
  SignCaption,
  signCaptionText,
  type SignCaptionProps,
  type SignCaptionDirection,
  type SignCaptionType,
  HERO_PAIR_LAYOUT,
  HERO_PAIR_COLUMNS,
  type AmountFieldProps,
  type AmountDirection,
  type AmountType,
  type AmountSign,
  type DateFieldProps,
  type HeroPairLayout,
};
export type HeroPairProps = ComponentProps<typeof HeroPair>;
// The hero shell's classes, for a hero-sized field a form builds itself.
export {
  HERO_WRAP,
  HERO_WRAP_ERROR,
  HERO_INVALID_ICON,
  HERO_PREFIX,
  HERO_INPUT,
  HERO_MASK,
  HERO_SUFFIX,
} from "./hero-field-class.js";
