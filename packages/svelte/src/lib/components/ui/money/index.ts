/**
 * `@aurora/svelte/money-display`: `<Money>`, one amount set in the app's
 * locale and currency, with its booking helpers and the money-type glyphs.
 * The folder is `money`, but `@aurora/svelte/money` is the framework-free
 * money engine (server-safe, no component), so the component family takes
 * this name (scripts/aurora-entries.mjs). The engine's parts are re-exported
 * here for figures set in more than one run.
 */
import Root, {
  type MoneyProps,
  type MoneyForceSign,
  type MoneyKind,
  formatMoney,
  moneyBooked,
  moneyInk,
  moneySignMismatch,
} from "./money.svelte";
import {
  moneyParts,
  joinMoneyParts,
  minorDigits,
  MINUS_SIGN,
  HAIRLINE,
  NBSP,
  NNBSP,
  CHANNEL_GAP,
  toTextChannel,
  type MoneyChannel,
  type MoneyParts,
  type MoneyPartsOptions,
  type MoneySign,
  type MoneyGap,
} from "../../../engines/money/format.js";

export {
  Root,
  type MoneyProps as Props,
  //
  Root as Money,
  formatMoney,
  moneyBooked,
  moneyInk,
  moneySignMismatch,
  type MoneyProps,
  type MoneyForceSign,
  type MoneyKind,
  // Parts, for figures set in more than one run (MoneyField's hairline €).
  moneyParts,
  joinMoneyParts,
  minorDigits,
  MINUS_SIGN,
  HAIRLINE,
  NBSP,
  NNBSP,
  CHANNEL_GAP,
  toTextChannel,
  type MoneyChannel,
  type MoneyParts,
  type MoneyPartsOptions,
  type MoneySign,
  type MoneyGap,
};
// The three money types' glyph, tile and amount classes (Ausgabe, Einnahme,
// Spende).
export {
  MONEY_TYPE_AMOUNT,
  MONEY_TYPE_GLYPH,
  MONEY_TYPE_TILE,
  type MoneyType,
} from "../money-type.js";
