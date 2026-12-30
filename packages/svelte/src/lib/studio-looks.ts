/**
 * `@aurora/svelte/studio-looks`: the comparison knobs of the smart fields.
 *
 * Aurora's docs pages and its design reviews render a field in each of its
 * candidate looks, side by side. A few props exist only for that (`problemLook`,
 * `composingLook`, `sumInk`, `statusAt` and their siblings), and this entry
 * exports the names those props take and the look each field ships with.
 *
 * UNSTABLE. Nothing here is part of Aurora's stable API: a name may change,
 * move or go away in any 0.x minor, and the Handbook and `kit.json` do not
 * list it. An application has no reason to import it; to change how a field
 * looks, use the field's documented props and tokens.
 */
export {
  BAR_LIST_RULER,
  type BarListRuler,
} from "./components/ui/bar-list/bar-list-looks.js";
export {
  CALLOUT_TILE_PLACE,
  type CalloutTilePlace,
} from "./components/ui/callout/tile-place.js";
export {
  DATE_STATUS_AT,
  type DateStatusAt,
} from "./components/ui/date-field/date-trail.js";
export {
  GROUPED_LIST_HEAD,
  type GroupedListHead,
} from "./components/ui/grouped-list/grouped-list-looks.js";
export {
  METER_FILL,
  type MeterFill,
} from "./components/ui/meter/meter-looks.js";
export {
  MONEY_COMPOSING,
  MONEY_HERO_TAP,
  MONEY_INVALID_FIGURE,
  MONEY_SIGN_PLACE,
  MONEY_SUM_INK,
  MONEY_SUM_PLACE,
  type MoneyComposingLook,
  type MoneyHeroTap,
  type MoneyInvalidFigure,
  type MoneySignPlace,
  type MoneySumInk,
  type MoneySumPlace,
} from "./components/ui/money-field/money-looks.js";
export {
  PERIOD_PICKER_LOOK,
  type PeriodPickerLook,
} from "./components/ui/period-picker/period-picker-look.js";
export {
  PROBLEM_LOOK,
  problemTone,
  type ProblemLook,
} from "./components/ui/smart-field/problem-look.js";
export {
  RADIO_INDICATOR,
  type RadioIndicator,
} from "./components/ui/radio-group/indicator.js";
export {
  STEPPER_CURRENT_MARK,
  type StepperCurrentMark,
} from "./components/ui/stepper/current-mark.js";
