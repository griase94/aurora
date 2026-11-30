import Root, {
  type GateLineProps,
  type GateOption,
  type GateStatus,
} from "./GateLine.svelte";
import FormGateLine, {
  formGateLineVariants,
  type FormGateLineProps,
  type FormGateLineTextProps,
  type FormGateLineCountProps,
} from "./FormGateLine.svelte";

import GateReason, { GATED_ACTION_ROW, type GateReasonProps } from "./GateReason.svelte";
import { GATE_GRAMMAR, GATE_WRONG_MARK, type GateGrammar, type GateWrongMark } from "./grammar.js";

export {
  Root,
  type GateLineProps as Props,
  //
  Root as GateLine,
  FormGateLine,
  GateReason,
  GATED_ACTION_ROW,
  GATE_GRAMMAR,
  GATE_WRONG_MARK,
  type GateGrammar,
  type GateWrongMark,
  type GateReasonProps,
  formGateLineVariants,
  type FormGateLineProps,
  type FormGateLineTextProps,
  type FormGateLineCountProps,
  type GateLineProps,
  type GateOption,
  type GateStatus,
};
