import type { ComponentProps } from "svelte";
import IbanField, {
  IBAN_HERO_REST_FIT,
  IBAN_REST_FIT,
  type IbanFieldProps,
  type IbanRestFit,
  type PayeeCheck,
  type VerifyPayee,
} from "./IbanField.svelte";
import IbanText from "./IbanText.svelte";

export {
  IbanField,
  IbanText,
  IBAN_HERO_REST_FIT,
  IBAN_REST_FIT,
  type IbanFieldProps,
  type IbanRestFit,
  type PayeeCheck,
  type VerifyPayee,
};
export * from "./iban.js";
export {
  ibanMessages,
  ibanMessagesEn,
  type IbanMessages,
} from "./iban-messages.js";
/** @deprecated since 0.1, remove in 0.2: use the same name from `@aurora/svelte/locales/de`. */
export { ibanMessagesDe } from "../../../locales/de/iban.js";
export {
  createBankLookup,
  type BankLookupController,
  type ResolveBank,
} from "./bank-lookup.js";
export type IbanTextProps = ComponentProps<typeof IbanText>;
