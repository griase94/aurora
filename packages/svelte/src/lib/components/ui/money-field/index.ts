import MoneyField, { type MoneyFieldProps } from "./MoneyField.svelte";

export { MoneyField, type MoneyFieldProps };
// The comparison knobs of the amount field (MONEY_COMPOSING and its siblings)
// are `@aurora/svelte/studio-looks`.
export {
  createMoneyMask,
  validateMoney,
  type MoneyMaskHooks,
  type MoneyParsed,
} from "./money-mask.js";
export {
  evaluateMoney,
  formatAmountRaw,
  moneyConfig,
  prettyExpression,
  settleMoney,
  type MoneyConfig,
  type MoneyEval,
  type MoneyGroupCut,
  type MoneyOptions,
  type MoneyPasteBeside,
  type MoneySettled,
} from "./money-expr.js";
export {
  normalizeMoneyPaste,
  parseMoneyText,
  pasteInto,
  readPastedAmount,
  type MoneyChoice,
  type MoneyNote,
} from "./money-paste.js";
export {
  moneyMessages,
  moneyMessagesEn,
  type MoneyMessages,
} from "./money-messages.js";
/** @deprecated Use the same name from `@aurora/svelte/locales/de`. */
export { moneyMessagesDe } from "../../../locales/de/money.js";
