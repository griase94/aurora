import type { ComponentProps } from "svelte";
import AmountField, {
  HERO_PHONE_SUMS,
  type HeroPhoneSums,
  type AmountFieldProps,
  type AmountType,
  type AmountSign,
} from "./AmountField.svelte";
/** @deprecated Use `ui/date-field` DateField with `size="hero"`. */
import DateField, { type DateFieldProps } from "./DateField.svelte";
import SignCaption, {
  signCaptionText,
  type SignCaptionType,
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
  type SignCaptionType,
  HERO_PAIR_LAYOUT,
  HERO_PAIR_COLUMNS,
  type AmountFieldProps,
  type AmountType,
  type AmountSign,
  type DateFieldProps,
  type HeroPairLayout,
};
export type HeroPairProps = ComponentProps<typeof HeroPair>;
export type SignCaptionProps = ComponentProps<typeof SignCaption>;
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
