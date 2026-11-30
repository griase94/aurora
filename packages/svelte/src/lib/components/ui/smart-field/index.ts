import type { ComponentProps } from "svelte";
import SmartField, {
  type FieldCharge,
  type RefusalMode,
  type SmartFieldApi,
  type SmartFieldProps,
  type SmartFieldState,
  type SmartMark,
  type Validation,
} from "./SmartField.svelte";
import SmartSuggestion, {
  type SuggestionKind,
  type SuggestionPart,
} from "./SmartSuggestion.svelte";

export {
  SmartField,
  SmartSuggestion,
  type FieldCharge,
  type RefusalMode,
  type SmartFieldApi,
  type SmartFieldProps,
  type SmartFieldState,
  type SmartMark,
  type SuggestionKind,
  type SuggestionPart,
  type Validation,
};
export * from "./edit-model.js";
export * from "./normalize-text.js";
export * from "./timing.js";
export * from "./messages.js";
export {
  attachMask,
  type BindHooks,
  type EditMeta,
  type MaskBinding,
} from "./bind-input.js";
export {
  smartSubmitGuard,
  type GuardField,
  type SmartGuard,
} from "./submit-guard.js";
// The `problemLook` comparison knob (PROBLEM_LOOK, problemTone) is
// `@aurora/svelte/studio-looks`.
export {
  SUGG_LEAD_ON_INVALID,
  type SuggLeadOnInvalid,
} from "./problem-look.js";
export { attachFormData } from "./form-data.js";
export { keepFocus } from "./keep-focus.js";
export { plainMask, withRefuse, type Refuse } from "./plain-mask.js";
export {
  refusable,
  refusal,
  type FieldRefuseDetail,
  type RefusableMode,
  type RefusableOptions,
} from "./refusable.js";
export {
  gateGap,
  gateReadout,
  gateVerdict,
  listAnd,
  GATE_WORDS_EN,
  type GateGap,
  type GateFieldState,
  type GateWords,
} from "./gate-gap.js";
export type SmartSuggestionProps = ComponentProps<typeof SmartSuggestion>;
/** @deprecated since 0.1, remove in 0.2: use the same name from `@aurora/svelte/locales/de`. */
export { GATE_WORDS_DE } from "../../../locales/de/gate.js";
/** @deprecated since 0.1, remove in 0.2: use the same name from `@aurora/svelte/locales/de`. */
export { smartMessagesDe } from "../../../locales/de/smart-field.js";
