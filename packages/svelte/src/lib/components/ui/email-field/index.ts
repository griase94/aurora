import EmailField, {
  emailActionCharge,
  EMAIL_REMEMBERED_LOOK,
  EMAIL_TYPO_FRAME,
  EMAIL_DELETE_MARK,
  EMAIL_TLD_ANSWER,
  EMAIL_ASCII_TONE,
  type EmailFieldProps,
  type EmailAsciiTone,
  type EmailTldAnswer,
  type EmailRememberedLook,
  type EmailTypoFrame,
  type EmailDeleteMark,
} from "./EmailField.svelte";
import { emailToUnicode } from "./email-idn.js";

export {
  EmailField,
  emailToUnicode,
  emailActionCharge,
  EMAIL_REMEMBERED_LOOK,
  EMAIL_TYPO_FRAME,
  EMAIL_DELETE_MARK,
  EMAIL_TLD_ANSWER,
  EMAIL_ASCII_TONE,
  type EmailFieldProps,
  type EmailAsciiTone,
  type EmailTldAnswer,
  type EmailRememberedLook,
  type EmailTypoFrame,
  type EmailDeleteMark,
};
export {
  emailMessages,
  emailMessagesEn,
  type EmailMessages,
} from "./email-messages.js";
export {
  analyzeEmail,
  createEmailMask,
  domainToAscii,
  emailValidation,
  normalizeEmail,
  settleEmail,
  splitEmail,
  MAX_EMAIL_LENGTH,
  type EmailAnalysis,
  type EmailParts,
  type EmailSuggestion,
  type EmailValidation,
} from "./email.js";
export {
  isKnownMailDomain,
  suggestDomain,
  type ExtraDomain,
} from "./email-suggest.js";
export { REAL_MAIL_DOMAINS } from "./email-domains.js";
// Where a long address may break: after the @ and before each dot.
export { emailBreakParts } from "../_shared/email-breaks.js";

export default EmailField;
/** @deprecated since 0.1, remove in 0.2: use the same name from `@aurora/svelte/locales/de`. */
export { emailMessagesDe } from "../../../locales/de/email.js";
