// The `look` comparison knob (PERIOD_PICKER_LOOK) is `@aurora/svelte/studio-looks`;
// the period arithmetic (periodOf, periodRange, shiftPeriod, …) is `@aurora/svelte/date`.
export {
  default as PeriodPicker,
  type PeriodPickerContentProps,
  type PeriodPickerLayout,
  type PeriodPickerProps,
  type PeriodStatus,
} from "./PeriodPicker.svelte";
export type { PeriodUnit } from "../../../engines/date/period.js";
