import Root, {
  DATE_ENGINE,
  HERO_DATE_ANATOMY,
  type DateEngine,
  type DateFieldProps,
  type HeroDateAnatomy,
} from "./DateField.svelte";

export {
  Root,
  type DateFieldProps as Props,
  //
  Root as DateField,
  type DateFieldProps,
  // One date field, two engines: SmartDateField is DateField's `engine="smart"`,
  // never a component of its own (DateField.svelte).
  DATE_ENGINE,
  type DateEngine,
  // The shipped look of `size="hero"` and the names `heroAnatomy` takes.
  HERO_DATE_ANATOMY,
  type HeroDateAnatomy,
};
// The `statusAt` comparison knob (DATE_STATUS_AT) is `@aurora/svelte/studio-looks`.
export { dateMessages } from "./date-messages.js";
export {
  dateChromeEn,
  dateChromeMessagesEn,
  dateChromeMessages,
  datePlaceholder,
  type DateChromeMessages,
  type DatePlaceholderLetters,
} from "./date-chrome.js";
// The numeric order of a locale (en-US month first, de-DE day first). From
// this entry, not `@aurora/svelte/date`, until the date engine's entry is
// free to change.
export {
  dateOrderOf,
  DMY_DOT,
  type DateDisplayOrder,
  type DateOrder,
} from "../../../engines/date/order.js";
/** @deprecated since 0.1, remove in 0.2: use the same name from `@aurora/svelte/locales/de`. */
export { dateChromeDe, dateMessagesDe } from "../../../locales/de/date.js";
export {
  dateMessagesEn,
  readDate,
  stepDate,
  datePayload,
  type DateMessages,
  type DateReading,
  type SmartDateOptions,
  // The named `plausible` windows and their spans, in years.
  PLAUSIBLE_RECENT_YEARS,
  PLAUSIBLE_PAST_YEARS,
  PLAUSIBLE_FUTURE_YEARS,
  type PlausibleOption,
} from "./smart-date.js";
export { createDateMask } from "./date-mask.js";

export {
  default as DatePicker,
  type DatePickerProps,
} from "./DatePicker.svelte";

export default Root;
